import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { query, withTransaction } from '@/lib/db/db';
import { bolnaService } from '@/lib/services/bolnaService';
import { logAudit } from '@/lib/services/auditService';
import { invalidateTenantCache } from '@/lib/redis/cache';

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_VIEW);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const res = await query(
      `
      SELECT 
        id,
        organization_id,
        bolna_agent_id,
        name,
        description,
        objective,
        agent_type,
        agent_mode,
        is_active,
        sync_status,
        primary_language,
        supported_languages,
        voice_provider,
        voice_id,
        voice_gender,
        llm_provider,
        llm_model,
        canonical_config,
        prompt_canvas,
        raw_prompt,
        last_synced_at,
        sync_error,
        created_at,
        updated_at
      FROM public.agents
      WHERE organization_id = $1
      ORDER BY created_at DESC;
      `,
      [auth.organization.id]
    );

    return NextResponse.json({
      success: true,
      agents: res.rows,
    });
  } catch (err: any) {
    console.error('List agents error:', err);
    return NextResponse.json({ error: 'Failed to fetch agents', message: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_CREATE);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const body = await req.json();
    const incomingCanonical = body.canonicalConfig || {};

    const name = (body.name || incomingCanonical.name || '').trim();
    const description = body.description || incomingCanonical.description || '';
    const objective = body.objective || incomingCanonical.objective || '';
    const agentMode = body.agentMode || incomingCanonical.agentMode || 'OUTBOUND';
    const primaryLanguage = body.primaryLanguage || incomingCanonical.primaryLanguage || 'hi-IN';
    const voiceProvider = body.voiceProvider || incomingCanonical.voiceProvider || 'elevenlabs';
    const voiceId = body.voiceId || incomingCanonical.voiceId || 'swara';
    const voiceGender = body.voiceGender || incomingCanonical.voiceGender || 'Female';
    const llmProvider = body.llmProvider || incomingCanonical.llmProvider || 'openai';
    const llmModel = body.llmModel || incomingCanonical.llmModel || 'gpt-4.1-mini';

    const canvasSections =
      incomingCanonical.canvasSections ||
      body.canvasSections ||
      incomingCanonical.sectionA_conversation?.canvasSections ||
      {};

    const welcomeMessage =
      body.welcomeMessage ||
      incomingCanonical.welcomeMessage ||
      canvasSections.introduction ||
      incomingCanonical.sectionA_conversation?.welcomeMessage ||
      '';

    const systemPrompt = body.systemPrompt || incomingCanonical.systemPrompt || '';
    const temperature = incomingCanonical.temperature ?? body.temperature ?? 0.2;
    const maxTokens = incomingCanonical.maxTokens ?? body.maxTokens ?? 150;
    const speakingRate = incomingCanonical.speakingRate ?? body.speakingRate ?? 1.0;
    const maxDuration = incomingCanonical.maxDuration ?? body.maxCallDuration ?? body.maxDuration ?? 600;
    const silenceTimeout = incomingCanonical.silenceTimeout ?? body.silenceTimeout ?? 10;
    const transcriberKeywords = incomingCanonical.transcriberKeywords || body.transcriberKeywords || '';
    const interruptionSensitivity = incomingCanonical.interruptionSensitivity ?? body.interruptionSensitivity ?? 0.5;
    const tools = incomingCanonical.tools || body.toolsConfig || [];
    const extractions = incomingCanonical.extractions || body.extractionsConfig || [];

    if (!name) {
      return NextResponse.json({ error: 'Agent name is required' }, { status: 400 });
    }

    const agentId = `agent_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const isOutbound = agentMode === 'OUTBOUND';

    const inboundWelcomeMessage =
      body.inboundWelcomeMessage ||
      incomingCanonical.inboundWelcomeMessage ||
      '';

    const outboundWelcomeMessage =
      body.outboundWelcomeMessage ||
      incomingCanonical.outboundWelcomeMessage ||
      welcomeMessage;

    const pronunciationDict = body.pronunciationDict || incomingCanonical.pronunciationDict || {};
    const calendarSettings = body.calendarSettings || incomingCanonical.calendarSettings || {};
    const extractionSchema = body.extractionSchema || incomingCanonical.extractionSchema || extractions;
    const parentAgentId = body.parentAgentId || incomingCanonical.parentAgentId || null;
    const isSubagent = Boolean(body.isSubagent || incomingCanonical.isSubagent || parentAgentId);
    const agentRole = body.agentRole || incomingCanonical.agentRole || 'PRIMARY';
    const rawPrompt =
      body.rawPrompt ||
      body.raw_prompt ||
      incomingCanonical.rawPrompt ||
      incomingCanonical.originalPrompt ||
      null;

    // Prepare full canonical configuration encompassing all 7 sections
    const canonicalConfig = {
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
      parentAgentId,
      isSubagent,
      agentRole,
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

    // Synchronize with Bolna Voice AI Cloud API with full configuration fidelity
    const syncRes = await bolnaService.syncAgent(
      {
        name,
        description,
        objective,
        agentMode,
        welcomeMessage: isOutbound ? outboundWelcomeMessage : inboundWelcomeMessage,
        inboundWelcomeMessage,
        outboundWelcomeMessage,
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

    const bolnaAgentId = syncRes.bolnaAgentId || null;
    const syncStatus = syncRes.synced ? 'SYNCED' : 'FAILED';
    const syncError = syncRes.error || null;

    // Persist in PostgreSQL
    const savedAgent = await withTransaction(async (client) => {
      const insRes = await client.query(
        `
        INSERT INTO public.agents (
          id,
          organization_id,
          parent_agent_id,
          is_subagent,
          agent_role,
          bolna_agent_id,
          name,
          description,
          objective,
          agent_mode,
          is_active,
          sync_status,
          canonical_config,
          prompt_canvas,
          raw_prompt,
          inbound_welcome_message,
          outbound_welcome_message,
          pronunciation_dict,
          calendar_settings,
          extraction_schema,
          primary_language,
          voice_id,
          voice_gender,
          llm_provider,
          llm_model,
          last_synced_at,
          sync_error
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26)
        RETURNING *;
        `,
        [
          agentId,
          auth.organization.id,
          parentAgentId,
          isSubagent,
          agentRole,
          bolnaAgentId,
          name.trim(),
          description || '',
          objective || '',
          agentMode,
          syncStatus,
          JSON.stringify(canonicalConfig),
          JSON.stringify(canvasSections),
          rawPrompt,
          inboundWelcomeMessage || null,
          outboundWelcomeMessage || null,
          JSON.stringify(pronunciationDict),
          JSON.stringify(calendarSettings),
          JSON.stringify(extractionSchema),
          primaryLanguage,
          voiceId,
          voiceGender,
          llmProvider,
          llmModel,
          syncRes.synced ? new Date().toISOString() : null,
          syncError,
        ]
      );

      // Save Initial Version snapshot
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
        ) VALUES ($1, $2, 1, $3, $4, 'Initial Agent Creation', TRUE);
        `,
        [agentId, auth.organization.id, bolnaAgentId, JSON.stringify(canonicalConfig)]
      );

      return insRes.rows[0];
    });

    await logAudit({
      organizationId: auth.organization.id,
      userId: auth.user.id,
      action: 'AGENT_CREATED',
      resourceType: 'AGENT',
      resourceId: agentId,
      details: { name, bolnaAgentId, syncStatus },
    });

    await invalidateTenantCache(auth.organization.id, 'dashboard');

    return NextResponse.json({
      success: true,
      message: syncRes.synced
        ? 'Agent created and synchronized with Bolna Cloud.'
        : `Agent saved locally (Bolna sync note: ${syncError || 'Local Draft'}).`,
      agent: savedAgent,
    });
  } catch (err: any) {
    console.error('Create agent error:', err);
    return NextResponse.json({ error: 'Failed to create agent', message: err.message }, { status: 500 });
  }
}
