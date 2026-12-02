import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { db } from '@/lib/db/db';
import { bolnaService, compareConfiguration } from '@/lib/services/bolnaService';
import { structuredLogger } from '@/lib/utils/structuredLogger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const correlationId = request.headers.get('x-correlation-id') || structuredLogger.generateCorrelationId('sync_check');

  try {
    const session = await requireSession(request, PERMISSIONS.AGENT_VIEW);
    const { id: agentId } = await params;

    const agentRes = await db.query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, session.organizationId]
    );

    if (agentRes.rowCount === 0) {
      return NextResponse.json({ error: 'Agent not found', correlationId }, { status: 404 });
    }

    const agent = agentRes.rows[0];
    const bolnaAgentId = agent.bolna_agent_id;

    if (!bolnaAgentId || bolnaAgentId.startsWith('agent_') || bolnaAgentId.startsWith('local-') || bolnaAgentId.startsWith('mock-')) {
      return NextResponse.json({
        success: false,
        synced: false,
        syncStatus: agent.sync_status || 'DRAFT',
        message: 'Agent has not been synchronized with the voice telephony gateway.',
        parity: null,
        correlationId,
      });
    }

    // Fetch live configuration from voice gateway
    const bolnaLookup = await bolnaService.getAgentFromBolna(bolnaAgentId);
    if (!bolnaLookup.success || !bolnaLookup.agent) {
      return NextResponse.json({
        success: false,
        synced: false,
        statusCode: bolnaLookup.statusCode,
        error: bolnaLookup.error || 'Failed to fetch agent from voice gateway',
        parity: null,
        correlationId,
      }, { status: bolnaLookup.statusCode || 502 });
    }

    // Run field-level parity comparison
    const parity = compareConfiguration(agent.canonical_config || {}, bolnaLookup.agent);

    return NextResponse.json({
      success: true,
      synced: true,
      agentId,
      bolnaAgentId,
      syncStatus: agent.sync_status,
      lastSyncedAt: agent.last_synced_at,
      parity,
      correlationId,
    });
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to check synchronization status', correlationId },
      { status: statusCode }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const correlationId = request.headers.get('x-correlation-id') || structuredLogger.generateCorrelationId('sync');

  try {
    const session = await requireSession(request, PERMISSIONS.AGENT_SYNC);
    const { id: agentId } = await params;

    const agentRes = await db.query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, session.organizationId]
    );

    if (agentRes.rowCount === 0) {
      return NextResponse.json({ error: 'Agent not found', correlationId }, { status: 404 });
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

    // Handle Reverse Synchronization from voice gateway back to India Calling
    if (isReverseSync) {
      if (!agent.bolna_agent_id || agent.bolna_agent_id.startsWith('local-')) {
        return NextResponse.json(
          { error: 'Cannot reverse-sync an agent without an external Gateway Agent ID.', correlationId },
          { status: 400 }
        );
      }

      const reverseRes = await bolnaService.reverseSyncAgent(agent.bolna_agent_id);
      if (!reverseRes.success || !reverseRes.extractedConfig) {
        return NextResponse.json(
          { error: reverseRes.error || 'Failed to reverse sync agent from voice gateway.', correlationId },
          { status: 502 }
        );
      }

      const ext = reverseRes.extractedConfig;
      const updatedCanonical = {
        ...(agent.canonical_config || {}),
        name: ext.name || agent.name,
        welcomeMessage: ext.welcomeMessage,
        outboundWelcomeMessage: ext.welcomeMessage,
        inboundWelcomeMessage: ext.welcomeMessage,
        llmProvider: ext.llmProvider,
        llmModel: ext.llmModel,
        temperature: ext.temperature,
        maxTokens: ext.maxTokens,
        voiceProvider: ext.voiceProvider,
        voiceModel: ext.voiceModel,
        voiceId: ext.voiceId,
        speakingRate: ext.speakingRate,
        sttProvider: ext.sttProvider,
        sttModel: ext.sttModel,
        telephonyProvider: ext.telephonyProvider,
        primaryLanguage: ext.primaryLanguage,
        maxDuration: ext.maxDuration,
        silenceTimeout: ext.silenceTimeout,
        rawPrompt: ext.systemPrompt || agent.raw_prompt,
      };

      await db.query(
        `UPDATE public.agents
         SET name = $1,
             llm_provider = $2,
             llm_model = $3,
             voice_provider = $4,
             voice_id = $5,
             primary_language = $6,
             raw_prompt = COALESCE($7, raw_prompt),
             outbound_welcome_message = COALESCE($8, outbound_welcome_message),
             inbound_welcome_message = COALESCE($8, inbound_welcome_message),
             canonical_config = $9,
             sync_status = 'SYNCED',
             last_synced_at = NOW(),
             updated_at = NOW()
         WHERE id = $10 AND organization_id = $11`,
        [
          ext.name || agent.name,
          ext.llmProvider,
          ext.llmModel,
          ext.voiceProvider,
          ext.voiceId,
          ext.primaryLanguage || agent.primary_language,
          ext.systemPrompt || null,
          ext.welcomeMessage || null,
          JSON.stringify(updatedCanonical),
          agentId,
          session.organizationId,
        ]
      );

      return NextResponse.json({
        success: true,
        synced: true,
        message: 'Agent successfully reverse-synchronized from voice gateway into India Calling.',
        extractedConfig: ext,
        unsupportedFields: reverseRes.unsupportedFields,
        syncStatus: 'SYNCED',
        correlationId,
      });
    }

    const canonicalConfig = agent.canonical_config || {};

    const syncResult = await bolnaService.syncAgent(
      {
        ...agent,
        bolnaAgentId: agent.bolna_agent_id,
        name: agent.name,
        agentMode: agent.agent_mode,
        objective: agent.objective,
        promptCanvas: agent.prompt_canvas,
        welcomeMessage: agent.agent_mode === 'INBOUND' ? agent.inbound_welcome_message : agent.outbound_welcome_message,
        inboundWelcomeMessage: agent.inbound_welcome_message,
        outboundWelcomeMessage: agent.outbound_welcome_message,
        hangupMessage: agent.hangup_message,
        hangup_message: agent.hangup_message,
        raw_prompt: agent.raw_prompt,
        transfer_enabled: agent.transfer_enabled,
        transfer_destination_type: agent.transfer_destination_type,
        transfer_destination: agent.transfer_destination || agent.transfer_number,
        transfer_prompt: agent.transfer_prompt,
        transfer_number: agent.transfer_destination || agent.transfer_number,
        transfer_pre_tool_message: agent.transfer_pre_tool_message,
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
    const isLiveSync = Boolean(
      syncResult.success &&
      syncResult.synced &&
      syncResult.bolnaAgentId &&
      !syncResult.bolnaAgentId.startsWith('local-') &&
      !syncResult.bolnaAgentId.startsWith('mock-') &&
      !syncResult.bolnaAgentId.startsWith('agent_')
    );

    if (isLiveSync) {
      await db.query(
        `UPDATE public.agents
         SET bolna_agent_id = $1,
             sync_status = 'SYNCED',
             sync_error = NULL,
             transfer_sync_status = $4,
             last_synced_at = NOW(),
             updated_at = NOW()
         WHERE id = $2 AND organization_id = $3`,
        [syncResult.bolnaAgentId, agentId, session.organizationId, agent.transfer_enabled ? 'SYNCED' : 'DISABLED']
      );

      // Verify and compute parity report
      const verifyRes = await bolnaService.getAgentFromBolna(syncResult.bolnaAgentId);
      if (verifyRes.success && verifyRes.agent) {
        parity = compareConfiguration(canonicalConfig, verifyRes.agent);
      }

      structuredLogger.logServerInfo({
        correlationId,
        route: `/api/agents/${agentId}/sync`,
        method: 'POST',
        category: 'BOLNA_API',
        infoCode: 'AGENT_SYNCED_LIVE',
        message: 'Agent synchronized and verified with voice gateway.',
        organizationId: session.organizationId,
        userId: session.userId,
        details: { agentId, bolnaAgentId: syncResult.bolnaAgentId, parityScore: parity?.parityPercentage },
      });

      return NextResponse.json({
        success: true,
        synced: true,
        syncStatus: 'SYNCED',
        bolnaAgentId: syncResult.bolnaAgentId,
        message: 'Agent successfully synchronized with Voice Telephony Network.',
        parity,
        correlationId,
      });
    }

    // Handle Local Draft or Failed Sync
    const isDraftLocal = syncResult.bolnaAgentId?.startsWith('local-') || !bolnaService.isLive;
    const effectiveStatus = isDraftLocal ? 'DRAFT' : 'FAILED';
    const effectiveError = syncResult.error || (
      isDraftLocal
        ? 'Telephony gateway API key is not configured with live credentials. Agent remains in local DRAFT mode.'
        : 'Synchronization with voice gateway failed.'
    );

    await db.query(
      `UPDATE public.agents
       SET sync_status = $1,
           sync_error = $2,
           bolna_agent_id = COALESCE($3, bolna_agent_id),
           updated_at = NOW()
       WHERE id = $4 AND organization_id = $5`,
      [effectiveStatus, effectiveError, syncResult.bolnaAgentId || null, agentId, session.organizationId]
    );

    structuredLogger.logServerError({
      correlationId,
      route: `/api/agents/${agentId}/sync`,
      method: 'POST',
      category: 'BOLNA_API',
      errorCode: isDraftLocal ? 'BOLNA_CREDENTIALS_INACTIVE' : 'BOLNA_SYNC_FAILED',
      message: effectiveError,
      organizationId: session.organizationId,
      userId: session.userId,
      details: { agentId, bolnaAgentId: syncResult.bolnaAgentId, isDraftLocal },
    });

    return NextResponse.json(
      {
        success: false,
        synced: false,
        syncStatus: effectiveStatus,
        bolnaAgentId: syncResult.bolnaAgentId || agent.bolna_agent_id,
        error: effectiveError,
        message: effectiveError,
        parity: null,
        correlationId,
      },
      { status: isDraftLocal ? 400 : 502 }
    );
  } catch (error: any) {
    if (error?.name === 'AuthenticationError') return NextResponse.json({ error: error.message }, { status: error.statusCode || 401 });
    const statusCode = error.statusCode || (error.name === 'AuthenticationError' ? 401 : 500);
    return NextResponse.json(
      { error: error.message || 'Failed to sync agent', correlationId },
      { status: statusCode }
    );
  }
}
