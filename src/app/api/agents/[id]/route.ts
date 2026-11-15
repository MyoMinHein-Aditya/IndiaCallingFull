import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { query, withTransaction } from '@/lib/db/db';
import { bolnaService } from '@/lib/services/bolnaService';
import { logAudit } from '@/lib/services/auditService';
import { invalidateTenantCache } from '@/lib/redis/cache';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_VIEW);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const res = await query(
      `
      SELECT * FROM public.agents
      WHERE id = $1 AND organization_id = $2;
      `,
      [id, auth.organization.id]
    );

    if (res.rowCount === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      agent: res.rows[0],
    });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch agent', message: err.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_UPDATE);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const body = await req.json();
    const existing = await query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`,
      [id, auth.organization.id]
    );

    if (existing.rowCount === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const currentAgent = existing.rows[0];
    const incomingCanonical = body.canonicalConfig || {};
    const existingCanonical = currentAgent.canonical_config || {};

    const name = (body.name !== undefined ? body.name : (incomingCanonical.name || currentAgent.name)).trim();
    const description = body.description !== undefined ? body.description : (incomingCanonical.description ?? currentAgent.description);
    const objective = body.objective !== undefined ? body.objective : (incomingCanonical.objective ?? currentAgent.objective);
    const agentMode = body.agentMode !== undefined ? body.agentMode : (incomingCanonical.agentMode ?? currentAgent.agent_mode);
    const primaryLanguage = body.primaryLanguage !== undefined ? body.primaryLanguage : (incomingCanonical.primaryLanguage ?? currentAgent.primary_language);
    const voiceProvider = body.voiceProvider || incomingCanonical.voiceProvider || currentAgent.voice_provider || 'elevenlabs';
    const voiceId = body.voiceId !== undefined ? body.voiceId : (incomingCanonical.voiceId ?? currentAgent.voice_id);
    const voiceGender = body.voiceGender !== undefined ? body.voiceGender : (incomingCanonical.voiceGender ?? currentAgent.voice_gender);
    const llmProvider = body.llmProvider !== undefined ? body.llmProvider : (incomingCanonical.llmProvider ?? currentAgent.llm_provider);
    const llmModel = body.llmModel !== undefined ? body.llmModel : (incomingCanonical.llmModel ?? currentAgent.llm_model);

    const canvasSections =
      incomingCanonical.canvasSections ||
      body.canvasSections ||
      existingCanonical.canvasSections ||
      currentAgent.prompt_canvas ||
      {};

    const welcomeMessage =
      body.welcomeMessage ||
      incomingCanonical.welcomeMessage ||
      canvasSections.introduction ||
      existingCanonical.sectionA_conversation?.welcomeMessage ||
      existingCanonical.welcomeMessage ||
      '';

    const systemPrompt = body.systemPrompt || incomingCanonical.systemPrompt || existingCanonical.sectionA_conversation?.systemPrompt || '';
    const temperature = incomingCanonical.temperature ?? body.temperature ?? existingCanonical.temperature ?? 0.2;
    const maxTokens = incomingCanonical.maxTokens ?? body.maxTokens ?? existingCanonical.maxTokens ?? 150;
    const speakingRate = incomingCanonical.speakingRate ?? body.speakingRate ?? existingCanonical.speakingRate ?? 1.0;
    const maxDuration = incomingCanonical.maxDuration ?? body.maxCallDuration ?? body.maxDuration ?? existingCanonical.maxDuration ?? 600;
    const silenceTimeout = incomingCanonical.silenceTimeout ?? body.silenceTimeout ?? existingCanonical.silenceTimeout ?? 10;
    const transcriberKeywords = incomingCanonical.transcriberKeywords || body.transcriberKeywords || existingCanonical.transcriberKeywords || '';
    const interruptionSensitivity = incomingCanonical.interruptionSensitivity ?? body.interruptionSensitivity ?? existingCanonical.interruptionSensitivity ?? 0.5;
    const tools = incomingCanonical.tools || body.toolsConfig || existingCanonical.tools || [];
    const extractions = incomingCanonical.extractions || body.extractionsConfig || existingCanonical.extractions || [];

    const isOutbound = agentMode === 'OUTBOUND';
    const inboundWelcomeMessage =
      body.inboundWelcomeMessage !== undefined
        ? body.inboundWelcomeMessage
        : (incomingCanonical.inboundWelcomeMessage ?? currentAgent.inbound_welcome_message ?? '');

    const outboundWelcomeMessage =
      body.outboundWelcomeMessage !== undefined
        ? body.outboundWelcomeMessage
        : (incomingCanonical.outboundWelcomeMessage ?? currentAgent.outbound_welcome_message ?? welcomeMessage);

    const pronunciationDict =
      body.pronunciationDict || incomingCanonical.pronunciationDict || currentAgent.pronunciation_dict || {};
    const calendarSettings =
      body.calendarSettings || incomingCanonical.calendarSettings || currentAgent.calendar_settings || {};
    const extractionSchema =
      body.extractionSchema || incomingCanonical.extractionSchema || currentAgent.extraction_schema || extractions;
    const rawPrompt =
      body.rawPrompt !== undefined
        ? body.rawPrompt
        : (body.raw_prompt !== undefined
            ? body.raw_prompt
            : (incomingCanonical.rawPrompt || incomingCanonical.originalPrompt || currentAgent.raw_prompt || null));

    const canonicalConfig = {
      ...existingCanonical,
      ...incomingCanonical,
      name,
      description,
      objective,
      agentMode,
      rawPrompt,
      originalPrompt: rawPrompt,
      primaryLanguage,
      voiceProvider,
      voiceId,
      voiceGender,
      llmProvider,
      llmModel,
      speakingRate,
      temperature,
      maxTokens,
      maxDuration,
      silenceTimeout,
      transcriberKeywords,
      interruptionSensitivity,
      canvasSections,
      welcomeMessage: isOutbound ? outboundWelcomeMessage : inboundWelcomeMessage,
      inboundWelcomeMessage,
      outboundWelcomeMessage,
      pronunciationDict,
      calendarSettings,
      extractionSchema,
      tools,
      extractions,
      sectionA_conversation: {
        welcomeMessage: isOutbound ? outboundWelcomeMessage : inboundWelcomeMessage,
        inboundWelcomeMessage,
        outboundWelcomeMessage,
        canvasSections,
        systemPrompt,
      },
      sectionB_intelligence: {
        llmProvider,
        llmModel,
        maxTokens,
        temperature,
      },
      sectionC_languages: {
        primaryLanguage,
        voiceProvider,
        voiceId,
        voiceGender,
        speakingRate,
        sttProvider: 'deepgram',
        sttModel: 'nova-3',
        pronunciationDict,
      },
      sectionD_calling: {
        telephonyProvider: 'plivo',
        maxDuration,
        silenceTimeout,
      },
      sectionE_engine: {
        endpointingDelay: 250,
        interruptionSensitivity,
        callTerminate: maxDuration,
        hangupSilence: silenceTimeout,
      },
      sectionF_tools: tools,
      sectionG_extractions: extractions,
    };

    // Re-sync with Bolna Cloud with full configuration parity
    const syncRes = await bolnaService.syncAgent(
      {
        bolnaAgentId: currentAgent.bolna_agent_id,
        name,
        description,
        objective,
        agentMode,
        welcomeMessage,
        canvasSections,
        systemPrompt,
        llmProvider,
        llmModel,
        maxTokens,
        temperature,
        voiceProvider,
        voiceId,
        voiceGender,
        speakingRate,
        primaryLanguage,
        sttLanguage: primaryLanguage.split('-')[0],
        maxDuration,
        silenceTimeout,
        transcriberKeywords,
        interruptionSensitivity,
        toolsConfig: tools,
        canonicalConfig,
      },
      auth.organization
    );

    const bolnaAgentId = syncRes.bolnaAgentId || currentAgent.bolna_agent_id;
    const syncStatus = syncRes.synced ? 'SYNCED' : 'FAILED';
    const syncError = syncRes.error || null;

    const updated = await withTransaction(async (client) => {
      const upRes = await client.query(
        `
        UPDATE public.agents
        SET 
          name = $3,
          description = $4,
          objective = $5,
          agent_mode = $6,
          primary_language = $7,
          voice_id = $8,
          voice_gender = $9,
          llm_provider = $10,
          llm_model = $11,
          canonical_config = $12,
          prompt_canvas = $13,
          bolna_agent_id = $14,
          sync_status = $15,
          sync_error = $16,
          inbound_welcome_message = $17,
          outbound_welcome_message = $18,
          pronunciation_dict = $19,
          calendar_settings = $20,
          extraction_schema = $21,
          raw_prompt = $23,
          last_synced_at = $22,
          updated_at = timezone('utc', now())
        WHERE id = $1 AND organization_id = $2
        RETURNING *;
        `,
        [
          id,
          auth.organization.id,
          name,
          description,
          objective,
          agentMode,
          primaryLanguage,
          voiceId,
          voiceGender,
          llmProvider,
          llmModel,
          JSON.stringify(canonicalConfig),
          JSON.stringify(canvasSections),
          bolnaAgentId,
          syncStatus,
          syncError,
          inboundWelcomeMessage || null,
          outboundWelcomeMessage || null,
          JSON.stringify(pronunciationDict),
          JSON.stringify(calendarSettings),
          JSON.stringify(extractionSchema),
          syncRes.synced ? new Date().toISOString() : currentAgent.last_synced_at,
          rawPrompt,
        ]
      );

      // Increment version
      const verRes = await client.query(
        `SELECT COALESCE(MAX(version_number), 0) + 1 AS next_ver FROM public.agent_versions WHERE agent_id = $1;`,
        [id]
      );
      const nextVer = verRes.rows[0].next_ver;

      await client.query(
        `
        INSERT INTO public.agent_versions (
          agent_id,
          organization_id,
          version_number,
          bolna_version_id,
          config_snapshot,
          changelog,
          is_published
        ) VALUES ($1, $2, $3, $4, $5, $6, TRUE);
        `,
        [
          id,
          auth.organization.id,
          nextVer,
          bolnaAgentId,
          JSON.stringify(canonicalConfig),
          `Version ${nextVer} update`,
        ]
      );

      return upRes.rows[0];
    });

    await logAudit({
      organizationId: auth.organization.id,
      userId: auth.user.id,
      action: 'AGENT_UPDATED',
      resourceType: 'AGENT',
      resourceId: id,
      details: { name, bolnaAgentId, syncStatus },
    });

    await invalidateTenantCache(auth.organization.id, 'dashboard');

    return NextResponse.json({
      success: true,
      message: syncRes.synced
        ? 'Agent updated and synchronized with Bolna Cloud.'
        : `Agent saved locally (${syncError || 'Local Draft'}).`,
      agent: updated,
    });
  } catch (err: any) {
    console.error('Update agent error:', err);
    return NextResponse.json({ error: 'Failed to update agent', message: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_DELETE);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const existing = await query(
      `SELECT bolna_agent_id FROM public.agents WHERE id = $1 AND organization_id = $2;`,
      [id, auth.organization.id]
    );

    if (existing.rowCount === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const bolnaAgentId = existing.rows[0].bolna_agent_id;

    // Delete in Bolna Cloud
    if (bolnaAgentId) {
      await bolnaService.deleteAgentFromBolna(bolnaAgentId);
    }

    // Delete in DB
    await query(`DELETE FROM public.agents WHERE id = $1 AND organization_id = $2;`, [
      id,
      auth.organization.id,
    ]);

    await logAudit({
      organizationId: auth.organization.id,
      userId: auth.user.id,
      action: 'AGENT_DELETED',
      resourceType: 'AGENT',
      resourceId: id,
      details: { bolnaAgentId },
    });

    await invalidateTenantCache(auth.organization.id, 'dashboard');

    return NextResponse.json({
      success: true,
      message: 'Agent deleted successfully.',
    });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to delete agent', message: err.message }, { status: 500 });
  }
}
