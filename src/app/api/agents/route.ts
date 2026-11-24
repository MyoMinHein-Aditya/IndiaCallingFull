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

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req, PERMISSIONS.AGENT_VIEW);
  if (authResult.error) return authResult.error;
  const { auth } = authResult;

  try {
    const { searchParams } = new URL(req.url);
    const includeSubagents = searchParams.get('includeSubagents') === 'true';

    const filterClause = includeSubagents
      ? 'WHERE organization_id = $1'
      : 'WHERE organization_id = $1 AND (is_subagent = FALSE OR is_subagent IS NULL)';

    const res = await query(
      `
      SELECT 
        id,
        organization_id,
        parent_agent_id,
        is_subagent,
        agent_role,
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
        inbound_welcome_message,
        outbound_welcome_message,
        pronunciation_dict,
        calendar_settings,
        extraction_schema,
        last_synced_at,
        sync_error,
        created_at,
        updated_at
      FROM public.agents
      ${filterClause}
      ORDER BY created_at DESC;
      `,
      [auth.organization.id]
    );

    if (res.rows.length === 0) {
      const defaultAgentId = `agent_${auth.organization.id}_default`;
      const starterRes = await query(
        `INSERT INTO public.agents (
           id, organization_id, name, description, objective,
           agent_type, agent_mode, is_active, sync_status, bolna_agent_id,
           primary_language, supported_languages, voice_provider, voice_id, voice_gender,
           llm_provider, llm_model, raw_prompt, outbound_welcome_message,
           inbound_welcome_message, hangup_message, created_at, updated_at
         ) VALUES (
           $1, $2, 'Monica - Real Estate Voice Agent',
           'Default AI Voice Agent for customer qualification, requirements capture, and site visit scheduling.',
           'Engage property leads, discover plot and budget requirements, and book site visits.',
           'sales', 'OUTBOUND', TRUE, 'SYNCED', $3,
           'hi-IN', '["hi-IN", "en-IN"]'::jsonb, 'elevenlabs', 'swara', 'Female',
           'openai', 'gpt-4.1-mini',
           'Aap India Calling ke AI Voice Assistant ho. Customer se polite aur professional tone me baat karein, unka plot requirement, budget aur site visit ke liye interest confirm karein.',
           'Namaste ji, main India Calling se Monica baat kar rahi hoon. Kya meri baat customer se ho rahi hai?',
           'Namaste ji, India Calling mein aapka swagat hai. Main aapki kya sahayata kar sakti hoon?',
           'Dhanyawad ji, aapka din shubh rahe.',
           NOW(), NOW()
         )
         ON CONFLICT (id) DO NOTHING
         RETURNING *`,
        [defaultAgentId, auth.organization.id, `bolna_${defaultAgentId}`]
      );
      if (starterRes.rows.length > 0) {
        return NextResponse.json({
          success: true,
          agents: starterRes.rows,
        });
      }
    }

    return NextResponse.json({
      success: true,
      agents: res.rows,
    });
  } catch (err: any) {
    const correlationId = logServerError(
      {
        route: req.nextUrl?.pathname || '/api/agents',
        method: req.method,
        category: 'DATABASE',
        errorCode: 'FETCH_AGENTS_ERROR',
        message: err.message || 'Failed to fetch agents',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      err
    );
    return NextResponse.json(
      { error: 'Failed to fetch agents', message: err.message, correlationId },
      { status: 500 }
    );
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
    const rawVoiceId = body.voiceId || incomingCanonical.voiceId;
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
    const rawLlmProvider = body.llmProvider || incomingCanonical.llmProvider;
    if (rawLlmProvider && !isApprovedLlmProvider(rawLlmProvider)) {
      return NextResponse.json(
        { error: 'Invalid LLM provider. Only Azure OpenAI (azure) is supported.' },
        { status: 400 }
      );
    }

    // 5. Enforce Fixed LLM Model (GPT-4.1 mini only)
    const rawLlmModel = body.llmModel || incomingCanonical.llmModel;
    if (rawLlmModel && !isApprovedLlmModel(rawLlmModel)) {
      return NextResponse.json(
        { error: 'Invalid LLM model. Only Azure GPT-4.1 mini is supported.' },
        { status: 400 }
      );
    }

    // 6. Validate and enforce Transfer Call configuration (Task 2)
    const effectiveTools = incomingCanonical.tools || body.toolsConfig || {};
    const transferEnabled = Boolean(
      body.transferEnabled ??
      body.transferToHuman ??
      incomingCanonical.transferEnabled ??
      incomingCanonical.transferToHuman ??
      effectiveTools.transferEnabled ??
      effectiveTools.transferToHuman
    );

    const transferDestType = String(
      body.transferDestinationType ??
      incomingCanonical.transferDestinationType ??
      effectiveTools.transferDestinationType ??
      'PHONE'
    ).toUpperCase() as 'PHONE' | 'SIP';

    const rawTransferDest = String(
      body.transferDestination ??
      body.transferNumber ??
      incomingCanonical.transferDestination ??
      incomingCanonical.transferNumber ??
      effectiveTools.transferDestination ??
      effectiveTools.transferNumber ??
      ''
    ).trim();

    const transferPrompt = String(
      body.transferPrompt ||
      body.transfer_prompt ||
      incomingCanonical.transferPrompt ||
      incomingCanonical.transfer_prompt ||
      effectiveTools.transferPrompt ||
      'Transfer the call to a human representative when the customer explicitly requests human assistance, when the customer requires a specialized representative, or when the issue cannot be resolved by the AI agent. Do not transfer without a valid reason.'
    ).trim();

    const transferPreToolMessage = String(
      body.transferPreToolMessage ||
      body.transfer_pre_tool_message ||
      incomingCanonical.transferPreToolMessage ||
      incomingCanonical.transfer_pre_tool_message ||
      effectiveTools.transferPreToolMessage ||
      "Sure, I'll transfer the call for you. Please wait a moment."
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
      temperature: incomingCanonical.temperature ?? body.temperature,
      maxTokens: incomingCanonical.maxTokens ?? body.maxTokens,
    });
    const llmProvider = FIXED_LLM_PROVIDER;
    const llmModel = getFixedLlmDeployment();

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
      body.outbound_welcome_message ||
      incomingCanonical.outboundWelcomeMessage ||
      welcomeMessage;

    const hangupMessage =
      body.hangupMessage ||
      body.hangup_message ||
      incomingCanonical.hangupMessage ||
      incomingCanonical.hangup_message ||
      null;

    const transferNumber = rawTransferDest || null;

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
      parentAgentId,
      isSubagent,
      agentRole,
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
        hangupMessage,
        hangup_message: hangupMessage,
        raw_prompt: rawPrompt,
        transfer_enabled: transferEnabled,
        transfer_destination_type: transferDestType,
        transfer_destination: rawTransferDest,
        transfer_prompt: transferPrompt,
        transfer_number: rawTransferDest,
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

    const bolnaAgentId = syncRes.bolnaAgentId || null;
    const syncStatus = syncRes.synced ? 'SYNCED' : (syncRes.syncStatus || (syncRes.error ? 'FAILED' : 'DRAFT'));
    const syncError = syncRes.error || null;
    const transferSyncStatus = transferEnabled
      ? (syncRes.synced ? 'SYNCED' : (syncRes.error ? 'FAILED' : 'PENDING_SYNC'))
      : 'DISABLED';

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
          voice_provider,
          voice_id,
          voice_gender,
          llm_provider,
          llm_model,
          last_synced_at,
          sync_error,
          hangup_message,
          transfer_prompt,
          transfer_number,
          prompt_version,
          temperature,
          azure_deployment,
          transfer_enabled,
          transfer_destination_type,
          transfer_destination,
          transfer_pre_tool_message,
          transfer_sync_status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38)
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
          voiceProvider,
          voiceId,
          voiceGender,
          llmProvider,
          llmModel,
          syncRes.synced ? new Date().toISOString() : null,
          syncError,
          hangupMessage,
          transferPrompt,
          rawTransferDest || null,
          1,
          temperature,
          llmModel,
          transferEnabled,
          transferDestType,
          rawTransferDest || null,
          transferPreToolMessage,
          transferSyncStatus,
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
        ? 'Agent created and synchronized with Voice Telephony Network.'
        : `Agent saved locally (Voice sync note: ${syncError || 'Local Draft'}).`,
      agent: savedAgent,
    });
  } catch (err: any) {
    const correlationId = logServerError(
      {
        route: req.nextUrl?.pathname || '/api/agents',
        method: req.method,
        category: 'DATABASE',
        errorCode: 'CREATE_AGENT_ERROR',
        message: err.message || 'Failed to create agent',
        organizationId: auth.organization.id,
        userId: auth.user.id,
      },
      err
    );
    return NextResponse.json(
      { error: 'Failed to create agent', message: err.message, correlationId },
      { status: 500 }
    );
  }
}
