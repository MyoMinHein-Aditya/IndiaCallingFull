import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { db } from '@/lib/db/db';
import { bolnaService, compareConfiguration } from '@/lib/services/bolnaService';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: agentId } = await params;

    const agentRes = await db.query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, session.organizationId]
    );

    if (agentRes.rowCount === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const agent = agentRes.rows[0];
    const bolnaAgentId = agent.bolna_agent_id;

    if (!bolnaAgentId || bolnaAgentId.startsWith('agent_') || bolnaAgentId.startsWith('local-')) {
      return NextResponse.json({
        synced: false,
        message: 'Agent has not been synchronized with Bolna Voice AI Cloud.',
        parity: null,
      });
    }

    // Fetch live configuration from Bolna Cloud
    const bolnaLookup = await bolnaService.getAgentFromBolna(bolnaAgentId);
    if (!bolnaLookup.success || !bolnaLookup.agent) {
      return NextResponse.json({
        synced: false,
        statusCode: bolnaLookup.statusCode,
        error: bolnaLookup.error || 'Failed to fetch agent from Bolna Cloud',
        parity: null,
      });
    }

    // Run field-level parity comparison
    const parity = compareConfiguration(agent.canonical_config || {}, bolnaLookup.agent);

    return NextResponse.json({
      success: true,
      agentId,
      bolnaAgentId,
      syncStatus: agent.sync_status,
      lastSyncedAt: agent.last_synced_at,
      parity,
    });
  } catch (error: any) {
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to check synchronization status' },
      { status: statusCode }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession(request);
    const { id: agentId } = await params;

    const agentRes = await db.query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, session.organizationId]
    );

    if (agentRes.rowCount === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const agent = agentRes.rows[0];
    const orgRes = await db.query(
      `SELECT name, display_name, industry FROM public.organizations WHERE id = $1`,
      [session.organizationId]
    );
    const org = orgRes.rows[0];

    const body = await request.json().catch(() => ({}));
    const { searchParams } = new URL(request.url);
    const isReverseSync = searchParams.get('direction') === 'reverse' || body.reverseSync === true;

    // Handle Reverse Synchronization from Bolna Cloud back to India Calling
    if (isReverseSync) {
      if (!agent.bolna_agent_id) {
        return NextResponse.json(
          { error: 'Cannot reverse-sync an agent without an external Bolna Agent ID.' },
          { status: 400 }
        );
      }

      const reverseRes = await bolnaService.reverseSyncAgent(agent.bolna_agent_id);
      if (!reverseRes.success || !reverseRes.extractedConfig) {
        return NextResponse.json(
          { error: reverseRes.error || 'Failed to reverse sync agent from Bolna.' },
          { status: 502 }
        );
      }

      const ext = reverseRes.extractedConfig;
      const updatedCanonical = {
        ...(agent.canonical_config || {}),
        name: ext.name || agent.name,
        welcomeMessage: ext.welcomeMessage,
        llmProvider: ext.llmProvider,
        llmModel: ext.llmModel,
        temperature: ext.temperature,
        maxTokens: ext.maxTokens,
        voiceProvider: ext.voiceProvider,
        voiceId: ext.voiceId,
        primaryLanguage: ext.primaryLanguage,
        maxDuration: ext.maxDuration,
        silenceTimeout: ext.silenceTimeout,
      };

      await db.query(
        `UPDATE public.agents
         SET name = $1,
             llm_provider = $2,
             llm_model = $3,
             voice_provider = $4,
             voice_id = $5,
             canonical_config = $6,
             sync_status = 'SYNCED',
             last_synced_at = NOW(),
             updated_at = NOW()
         WHERE id = $7 AND organization_id = $8`,
        [
          ext.name || agent.name,
          ext.llmProvider,
          ext.llmModel,
          ext.voiceProvider,
          ext.voiceId,
          JSON.stringify(updatedCanonical),
          agentId,
          session.organizationId,
        ]
      );

      return NextResponse.json({
        success: true,
        message: 'Agent successfully reverse-synchronized from Bolna Cloud into India Calling.',
        extractedConfig: ext,
        unsupportedFields: reverseRes.unsupportedFields,
        syncStatus: 'SYNCED',
      });
    }

    const canonicalConfig = agent.canonical_config || {};

    const syncResult = await bolnaService.syncAgent(
      {
        bolnaAgentId: agent.bolna_agent_id,
        name: agent.name,
        agentMode: agent.agent_mode,
        objective: agent.objective,
        promptCanvas: agent.prompt_canvas,
        primaryLanguage: agent.primary_language,
        voiceProvider: agent.voice_provider,
        voiceId: agent.voice_id,
        llmProvider: agent.llm_provider,
        llmModel: agent.llm_model,
        canonicalConfig,
      },
      {
        id: session.organizationId,
        name: org.name,
        displayName: org.display_name,
        industry: org.industry,
      }
    );

    let parity = null;
    if (syncResult.success && syncResult.bolnaAgentId) {
      await db.query(
        `UPDATE public.agents
         SET bolna_agent_id = $1,
             sync_status = 'SYNCED',
             sync_error = NULL,
             last_synced_at = NOW(),
             updated_at = NOW()
         WHERE id = $2 AND organization_id = $3`,
        [syncResult.bolnaAgentId, agentId, session.organizationId]
      );

      // Verify and compute parity report
      const verifyRes = await bolnaService.getAgentFromBolna(syncResult.bolnaAgentId);
      if (verifyRes.success && verifyRes.agent) {
        parity = compareConfiguration(canonicalConfig, verifyRes.agent);
      }
    } else {
      await db.query(
        `UPDATE public.agents
         SET sync_status = 'FAILED',
             sync_error = $1,
             updated_at = NOW()
         WHERE id = $2 AND organization_id = $3`,
        [syncResult.error || 'Synchronization failed', agentId, session.organizationId]
      );
    }

    return NextResponse.json({
      success: syncResult.success,
      syncStatus: syncResult.syncStatus,
      bolnaAgentId: syncResult.bolnaAgentId || agent.bolna_agent_id,
      message: syncResult.message || (syncResult.success ? 'Synchronized with Bolna Cloud' : syncResult.error),
      parity,
    });
  } catch (error: any) {
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to sync agent' },
      { status: statusCode }
    );
  }
}
