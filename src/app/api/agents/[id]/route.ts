import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { PERMISSIONS } from '@/lib/auth/rbac';
import { query, withTransaction } from '@/lib/db/db';
import { bolnaService } from '@/lib/services/bolnaService';
import { logAudit } from '@/lib/services/auditService';
import { invalidateTenantCache } from '@/lib/redis/cache';
import { logServerError } from '@/lib/utils/structuredLogger';
import {
  FIXED_TTS_PROVIDER,
  FIXED_TTS_MODEL,
  resolveApprovedVoice,
  isApprovedVoice,
  isApprovedTtsProvider,
  isApprovedTtsModel,
} from '@/lib/services/voiceRegistry';
import {
  FIXED_LLM_PROVIDER,
  FIXED_LLM_FAMILY,
  FIXED_LLM_MODEL_FAMILY_NAME,
  getFixedLlmDeployment,
  isApprovedLlmProvider,
  isApprovedLlmModel,
  validateLlmParameters,
} from '@/lib/services/llmRegistry';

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
    const correlationId = logServerError(
      {
        route: req.nextUrl?.pathname || `/api/agents/${id}`,
        method: req.method,
        category: 'DATABASE',
        errorCode: 'FETCH_AGENT_BY_ID_ERROR',
        message: err.message || 'Failed to fetch agent',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      err
    );
    return NextResponse.json({ error: 'Failed to fetch agent', message: err.message, correlationId }, { status: 500 });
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
    // 1. Enforce Fixed TTS Provider (ElevenLabs only)
    const rawVoiceProvider = body.voiceProvider || incomingCanonical.voiceProvider || body.ttsProvider || incomingCanonical.ttsProvider;
    if (rawVoiceProvider && !isApprovedTtsProvider(rawVoiceProvider)) {
      return NextResponse.json(
        { error: 'Invalid TTS provider. Only ElevenLabs is supported.' },
        { status: 400 }
      );
    }

    // 2. Enforce Fixed TTS Model (Eleven Multilingual v2 only)
    const rawVoiceModel = body.ttsModel || body.voiceModel || incomingCanonical.ttsModel || incomingCanonical.voiceModel;
    if (rawVoiceModel && !isApprovedTtsModel(rawVoiceModel)) {
      return NextResponse.json(
        { error: 'Invalid TTS model. Only Eleven Multilingual v2 (eleven_multilingual_v2) is supported.' },
        { status: 400 }
      );
    }

    // 3. Enforce Approved Voices (Zara, Tia Mirza, Hemang, Vivek)
    const rawVoiceId = body.voiceId !== undefined ? body.voiceId : (incomingCanonical.voiceId ?? currentAgent.voice_id);
    if (rawVoiceId && !isApprovedVoice(rawVoiceId)) {
      return NextResponse.json(
        { error: 'Invalid voice. Allowed voices are Zara, Tia Mirza, Hemang, and Vivek.' },
        { status: 400 }
      );
    }

    const approvedVoice = resolveApprovedVoice(rawVoiceId);
    const voiceProvider = FIXED_TTS_PROVIDER;
    const voiceModel = FIXED_TTS_MODEL;
    const voiceId = approvedVoice.id;
    const voiceDisplayName = approvedVoice.displayName;
    const voiceGender = approvedVoice.gender === 'female' ? 'Female' : 'Male';

    // 4. Enforce Fixed LLM Provider (Azure OpenAI only)
    const rawLlmProvider = body.llmProvider ?? incomingCanonical.llmProvider;
    if (rawLlmProvider && !isApprovedLlmProvider(rawLlmProvider)) {
      return NextResponse.json(
        { error: 'Invalid LLM provider. Only Azure OpenAI (azure) is supported.' },
        { status: 400 }
      );
    }

    // 5. Enforce Fixed LLM Model (GPT-4.1 mini only)
    const rawLlmModel = body.llmModel ?? incomingCanonical.llmModel;
    if (rawLlmModel && !isApprovedLlmModel(rawLlmModel)) {
      return NextResponse.json(
        { error: 'Invalid LLM model. Only Azure GPT-4.1 mini is supported.' },
        { status: 400 }
      );
    }

    // 6. Validate and enforce Transfer Call configuration (Task 2)
    const effectiveTools = incomingCanonical.tools || body.toolsConfig || existingCanonical.tools || {};
    const transferEnabled = Boolean(
      body.transferEnabled ??
      body.transferToHuman ??
      incomingCanonical.transferEnabled ??
      incomingCanonical.transferToHuman ??
      effectiveTools.transferEnabled ??
      effectiveTools.transferToHuman ??
      currentAgent.transfer_enabled
    );

    const transferDestType = String(
      body.transferDestinationType ??
      incomingCanonical.transferDestinationType ??
      effectiveTools.transferDestinationType ??
      currentAgent.transfer_destination_type ??
      'PHONE'
    ).toUpperCase() as 'PHONE' | 'SIP';

    const rawTransferDest = String(
      body.transferDestination ??
      body.transferNumber ??
      incomingCanonical.transferDestination ??
      incomingCanonical.transferNumber ??
      effectiveTools.transferDestination ??
      effectiveTools.transferNumber ??
      currentAgent.transfer_destination ??
      currentAgent.transfer_number ??
      ''
    ).trim();

    const transferPrompt = String(
      body.transferPrompt !== undefined
        ? body.transferPrompt
        : (body.transfer_prompt !== undefined
            ? body.transfer_prompt
            : (incomingCanonical.transferPrompt ?? incomingCanonical.transfer_prompt ?? effectiveTools.transferPrompt ?? currentAgent.transfer_prompt ?? 'Transfer the call to a human representative when the customer explicitly requests human assistance, when the customer requires a specialized representative, or when the issue cannot be resolved by the AI agent. Do not transfer without a valid reason.'))
    ).trim();

    const transferPreToolMessage = String(
      body.transferPreToolMessage !== undefined
        ? body.transferPreToolMessage
        : (body.transfer_pre_tool_message !== undefined
            ? body.transfer_pre_tool_message
            : (incomingCanonical.transferPreToolMessage ?? incomingCanonical.transfer_pre_tool_message ?? effectiveTools.transferPreToolMessage ?? currentAgent.transfer_pre_tool_message ?? "Sure, I'll transfer the call for you. Please wait a moment."))
    ).trim();

    if (transferEnabled) {
      if (!rawTransferDest) {
        return NextResponse.json(
          { error: 'Transfer destination is required when Call Transfer is enabled.' },
          { status: 400 }
        );
      }
      if (transferDestType === 'PHONE') {
        const isE164 = /^\+[1-9]\d{6,14}$/.test(rawTransferDest);
        if (!isE164) {
          return NextResponse.json(
            { error: 'Destination phone number must be in valid international E.164 format (e.g. +91XXXXXXXXXX).' },
            { status: 400 }
          );
        }
      } else if (transferDestType === 'SIP') {
        const isSip = /^sips?:[a-zA-Z0-9_.!~*'();&=+$,%#-]+@[a-zA-Z0-9_.-]+/.test(rawTransferDest) || /^sips?:.+/.test(rawTransferDest);
        if (!isSip) {
          return NextResponse.json(
            { error: 'Invalid SIP trunk URI. Destination must be a valid SIP URI (e.g. sip:agent@pbx.example.com).' },
            { status: 400 }
          );
        }
      }
    }

    const { temperature, maxTokens } = validateLlmParameters({
      temperature: incomingCanonical.temperature ?? body.temperature ?? existingCanonical.temperature,
      maxTokens: incomingCanonical.maxTokens ?? body.maxTokens ?? existingCanonical.maxTokens,
    });
    const llmProvider = FIXED_LLM_PROVIDER;
    const llmModel = getFixedLlmDeployment();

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
        : (body.outbound_welcome_message !== undefined
            ? body.outbound_welcome_message
            : (incomingCanonical.outboundWelcomeMessage ?? currentAgent.outbound_welcome_message ?? welcomeMessage));

    const hangupMessage =
      body.hangupMessage !== undefined
        ? body.hangupMessage
        : (body.hangup_message !== undefined
            ? body.hangup_message
            : (incomingCanonical.hangupMessage ?? incomingCanonical.hangup_message ?? currentAgent.hangup_message ?? null));

    const transferNumber = rawTransferDest || null;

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
      ttsProvider: voiceProvider,
      voiceModel,
      ttsModel: voiceModel,
      voiceId,
      voiceDisplayName,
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
      tools: {
        ...(typeof tools === 'object' && !Array.isArray(tools) ? tools : {}),
        transferToHuman: transferEnabled,
        transferEnabled,
        transferDestinationType: transferDestType,
        transferDestination: rawTransferDest,
        transferNumber: transferDestType === 'PHONE' ? rawTransferDest : undefined,
        transferPrompt,
        transferPreToolMessage,
      },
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
        llmFamily: FIXED_LLM_FAMILY,
        maxTokens,
        temperature,
      },
      sectionC_languages: {
        primaryLanguage,
        voiceProvider,
        ttsProvider: voiceProvider,
        voiceModel,
        ttsModel: voiceModel,
        voiceId,
        voiceDisplayName,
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
        welcomeMessage: isOutbound ? outboundWelcomeMessage : inboundWelcomeMessage,
        inboundWelcomeMessage,
        outboundWelcomeMessage,
        hangupMessage,
        hangup_message: hangupMessage,
        raw_prompt: rawPrompt,
        transfer_enabled: transferEnabled,
        transfer_destination_type: transferDestType,
        transfer_destination: rawTransferDest,
        transfer_prompt: transferPrompt,
        transfer_number: transferDestType === 'PHONE' ? rawTransferDest : rawTransferDest,
        transfer_pre_tool_message: transferPreToolMessage,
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
    const syncStatus = syncRes.synced ? 'SYNCED' : (syncRes.syncStatus || (syncRes.error ? 'FAILED' : 'DRAFT'));
    const syncError = syncRes.error || null;
    const transferSyncStatus = transferEnabled
      ? (syncRes.synced ? 'SYNCED' : (syncRes.error ? 'FAILED' : 'PENDING_SYNC'))
      : 'DISABLED';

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
          voice_provider = $24,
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
          hangup_message = $25,
          transfer_prompt = $26,
          transfer_number = $27,
          prompt_version = COALESCE(prompt_version, 1) + 1,
          temperature = $28,
          azure_deployment = $29,
          transfer_enabled = $30,
          transfer_destination_type = $31,
          transfer_destination = $32,
          transfer_pre_tool_message = $33,
          transfer_sync_status = $34,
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
          voiceProvider,
          hangupMessage,
          transferPrompt,
          rawTransferDest || null,
          temperature,
          llmModel,
          transferEnabled,
          transferDestType,
          rawTransferDest || null,
          transferPreToolMessage,
          transferSyncStatus,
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
        ? 'Agent updated and synchronized with Voice Telephony Network.'
        : `Agent saved locally (${syncError || 'Local Draft'}).`,
      agent: updated,
    });
  } catch (err: any) {
    const correlationId = logServerError(
      {
        route: req.nextUrl?.pathname || `/api/agents/${id}`,
        method: req.method,
        category: 'DATABASE',
        errorCode: 'UPDATE_AGENT_ERROR',
        message: err.message || 'Failed to update agent',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      err
    );
    return NextResponse.json({ error: 'Failed to update agent', message: err.message, correlationId }, { status: 500 });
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

    // Check for active campaigns
    const activeCampaigns = await query(
      `SELECT id, name, status FROM public.campaigns 
       WHERE agent_id = $1 AND organization_id = $2 AND status IN ('RUNNING', 'SCHEDULED');`,
      [id, auth.organization.id]
    );

    if ((activeCampaigns.rowCount ?? 0) > 0) {
      const names = activeCampaigns.rows.map((c: any) => `"${c.name}"`).join(', ');
      return NextResponse.json(
        {
          error: `Cannot delete agent because it is currently assigned to active campaign(s): ${names}. Please pause or complete the campaigns first.`,
        },
        { status: 400 }
      );
    }

    // Delete in Bolna Cloud
    if (bolnaAgentId) {
      try {
        await bolnaService.deleteAgentFromBolna(bolnaAgentId);
      } catch (bolnaErr: any) {
        console.warn('Bolna agent delete warning:', bolnaErr.message);
      }
    }

    // Clean up dependent inactive campaigns
    await query(
      `DELETE FROM public.campaigns WHERE agent_id = $1 AND organization_id = $2;`,
      [id, auth.organization.id]
    );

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
    const correlationId = logServerError(
      {
        route: req.nextUrl?.pathname || `/api/agents/${id}`,
        method: req.method,
        category: 'DATABASE',
        errorCode: 'DELETE_AGENT_ERROR',
        message: err.message || 'Failed to delete agent',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      err
    );
    return NextResponse.json({ error: 'Failed to delete agent', message: err.message, correlationId }, { status: 500 });
  }
}
