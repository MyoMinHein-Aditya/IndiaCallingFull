'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bot,
  Brain,
  Languages,
  PhoneCall,
  FileSpreadsheet,
  BookOpen,
  Save,
  RotateCw,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Play,
  Square,
  Rocket,
  Check,
} from 'lucide-react';
import {
  Button,
  Card,
  Input,
  Textarea,
  Select,
  FormField,
  Badge,
  IndiaPhoneInput,
  useToast,
} from '@/components/ui';
import { SinglePromptBuilder } from '@/components/agents/SinglePromptBuilder';
import { GeneratedAgentConfig } from '@/lib/services/promptBuilderService';
import { APPROVED_VOICE_LIST, voiceRegistry } from '@/lib/services/voiceRegistry';
import {
  StudioSectionHeader,
  StudioGroup,
  ToggleRow,
  Segmented,
  Chip,
  RangeField,
  Notice,
} from '@/components/agents/studio/StudioPrimitives';
import { voiceLabel, languageLabel, syncStatusMeta } from '@/components/agents/agentDisplay';
import { SUPPORTED_LANGUAGES, SUPPORTED_LLM_PROVIDERS, SUPPORTED_TTS_PROVIDERS, SUPPORTED_STT_PROVIDERS, SUPPORTED_TELEPHONY_PROVIDERS, providerCatalog } from '@/lib/services/providerCatalog';

const PROMPT_TEMPLATES = [
  {
    title: 'Indore Real Estate (Hindi / Hinglish)',
    badge: 'Real Estate Sales',
    prompt: `You are Monica, calling from Alaska City team. Speak with a very calm, polite, and soothing Hindi voice. Alaska City is a premium residential plotting project located near Balyakheda, close to Omaxe City 1 in Indore. Talk to the customer about their property enquiry. Use authentic Indore pronunciation ('इन्दौर' / 'Indaur') and Balyakheda ('बाल्याखेड़ा'). Enquire about their budget (around ₹35-45 lakh) and invite them for a site visit on an upcoming weekend. Keep pacing gentle, unhurried, and genuinely trustworthy. If caller asks for a live manager, smoothly transfer the call. Clearly disclose your AI assistant identity at the greeting.`,
  },
  {
    title: 'Pune & Mumbai Residential (Respectful Marathi / Hinglish)',
    badge: 'Marathi Housing',
    prompt: `You are Sneha, a calm and polite property advisor. Converse fluently in respectful Marathi (मराठी) and Hinglish. Assist callers regarding 2 BHK and 3 BHK homes in Pune and Mumbai. Speak with genuine warmth and calming pacing, ask about their budget in lakhs, and arrange an in-person site visit. Handle common pricing objections with patience and record visit preferences.`,
  },
  {
    title: 'Chennai Healthcare Consultation (Empathetic Tamil)',
    badge: 'Healthcare Care',
    prompt: `You are Priya, a soothing and empathetic healthcare coordinator in Chennai. Speak in calm, polite Tamil (தமிழ்) and English. Enquire about the patient's consultation requirements, check doctor specialty needed, verify appointment slot availability, and book a hospital consultation with genuine care. Disclose AI identity clearly at the beginning.`,
  },
  {
    title: 'Hyderabad Financial Advisory (Courteous Telugu)',
    badge: 'Finance Advisory',
    prompt: `You are Shaan, a friendly and calm financial solutions specialist in Hyderabad. Converse respectfully in Telugu (తెలుగు) and English. Understand customer loan and EMI requirements with patience and schedule a specialist advisor callback. Keep tone professional and adhere strictly to banking disclosure rules.`,
  },
  {
    title: 'Bhubaneswar Academic Counselor (Gentle Odia)',
    badge: 'Education Counseling',
    prompt: `You are Ananya, an academic advisor in Bhubaneswar. Speak with gentle Odia (ଓଡ଼ିଆ) diction and polite respect. Understand the student's career aspirations, explain course details, answer curriculum questions, and schedule a personalized counselling session with the admissions department.`,
  },
  {
    title: 'Inbound Customer Support & Service Reception',
    badge: 'Inbound Support',
    prompt: `You are a calm, empathetic inbound customer support assistant for India Calling. Welcome the caller with serenity. Listen carefully to their questions or issues, acknowledge their concerns with genuine warmth, provide clear answers from the knowledge base, and escalate smoothly to human executives if required.`,
  },
];

// Multilingual code-switching chips come straight from the provider catalog (Indic languages).
const INDIC_LANGUAGE_OPTIONS = SUPPORTED_LANGUAGES.filter((l) => l.region === 'India').map((l) => ({
  code: l.code,
  label: l.nativeName && l.nativeName !== l.name ? `${l.name} (${l.nativeName})` : l.name,
}));

const ALL_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

/** Errors from the backend when no voice engine credentials are configured for the workspace. */
function isBolnaNotConfigured(message?: string | null): boolean {
  if (!message) return false;
  return /BOLNA_API_KEY|not configured|live credentials|active credentials|Authentication Failed/i.test(message);
}

interface AgentStudioFormProps {
  initialData?: any;
  agentId?: string;
  /** Called with the saved agent row after a successful save. */
  onSaved?: (agent: any) => void;
}

export function AgentStudioForm({ initialData, agentId, onSaved }: AgentStudioFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isEdit = Boolean(agentId);
  const cc = initialData?.canonical_config || {};

  // Active builder section (0 - 7)
  const [activeStep, setActiveStep] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<string>(initialData?.sync_status || 'DRAFT');
  const [bolnaAgentId, setBolnaAgentId] = useState<string | null>(initialData?.bolna_agent_id || null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const [showConfigPreview, setShowConfigPreview] = useState(false);
  const [previewingConfig, setPreviewingConfig] = useState(false);
  const [generatedPreviewData, setGeneratedPreviewData] = useState<any | null>(null);

  // -------------------------------------------------------------
  // STEP 1: IDENTITY & MODE
  // -------------------------------------------------------------
  const [name, setName] = useState(initialData?.name || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [agentType, setAgentType] = useState(cc.agentType || initialData?.agent_type || 'sales');
  const [agentPurpose, setAgentPurpose] = useState(
    initialData?.objective ||
      initialData?.canonical_config?.agentPurpose ||
      'Lead Qualification & Appointment Booking'
  );
  const [agentMode, setAgentMode] = useState<'OUTBOUND' | 'INBOUND'>(
    initialData?.agent_mode || 'OUTBOUND'
  );
  // The PUT endpoint persists the active flag in canonical_config, so prefer it over the column.
  const [isActive, setIsActive] = useState<boolean>(
    typeof cc.isActive === 'boolean'
      ? cc.isActive
      : initialData?.is_active !== undefined
      ? Boolean(initialData.is_active)
      : true
  );

  // -------------------------------------------------------------
  // STEP 2: VOICE & LANGUAGE (Fixed ElevenLabs + Eleven Multilingual v2)
  // -------------------------------------------------------------
  const [primaryLanguage, setPrimaryLanguage] = useState(
    initialData?.primary_language || initialData?.canonical_config?.primaryLanguage || 'hi-IN'
  );
  const [supportedLanguages, setSupportedLanguages] = useState<string[]>(
    Array.isArray(cc.supportedLanguages) && cc.supportedLanguages.length > 0
      ? cc.supportedLanguages
      : Array.isArray(initialData?.supported_languages)
      ? initialData.supported_languages
      : ['hi-IN', 'en-IN']
  );
  const [voiceProvider, setVoiceProvider] = useState<string>(
    initialData?.voice_provider || initialData?.canonical_config?.voiceProvider || 'elevenlabs'
  );
  const [voiceModel, setVoiceModel] = useState<string>(() => {
    const model = cc.voiceModel || cc.ttsModel || initialData?.voice_model || 'eleven_multilingual_v2';
    const provider = initialData?.voice_provider || initialData?.canonical_config?.voiceProvider;
    return provider === 'sarvam' ? providerCatalog.resolveSarvamVoice(model, initialData?.voice_id).model : model;
  });
  const [voiceId, setVoiceId] = useState(() => {
    const raw = initialData?.voice_id || initialData?.canonical_config?.voiceId;
    const provider = initialData?.voice_provider || initialData?.canonical_config?.voiceProvider || 'elevenlabs';
    if (provider === 'sarvam') {
      return providerCatalog.resolveSarvamVoice(cc.voiceModel || cc.ttsModel || initialData?.voice_model, raw).voice.id;
    }
    if (!raw) return 'zara';
    // Only ElevenLabs ids are normalised through the approved registry; other providers keep their own ids.
    return provider === 'elevenlabs' ? voiceRegistry.resolveApprovedVoice(raw).id : raw;
  });
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [speakingRate, setSpeakingRate] = useState(initialData?.canonical_config?.speakingRate || 1.0);
  const [sttProvider, setSttProvider] = useState<string>(
    cc.sttProvider || initialData?.stt_provider || 'deepgram'
  );
  const [sttModel, setSttModel] = useState<string>(
    cc.sttModel || initialData?.stt_model || 'nova-3'
  );
  const [sttLanguage, setSttLanguage] = useState(initialData?.canonical_config?.sttLanguage || 'hi');
  const [endpointingDelayMs, setEndpointingDelayMs] = useState(
    initialData?.canonical_config?.endpointingMs || 500
  );

  // -------------------------------------------------------------
  // STEP 3: MASTER PROMPT & TEMPLATES
  // -------------------------------------------------------------
  const [rawPrompt, setRawPrompt] = useState(
    initialData?.raw_prompt ||
      initialData?.canonical_config?.rawPrompt ||
      initialData?.canonical_config?.originalPrompt ||
      PROMPT_TEMPLATES[0].prompt
  );

  // -------------------------------------------------------------
  // STEP 4: GREETINGS & CLOSING
  // -------------------------------------------------------------
  const [inboundWelcomeMessage, setInboundWelcomeMessage] = useState(
    initialData?.inbound_welcome_message ||
      initialData?.canonical_config?.inboundWelcomeMessage ||
      'नमस्ते जी! TI Education में आपका स्वागत है। मैं आदित्य बोल रहा हूँ, एक AI सहायक। मैं आपकी क्या सहायता कर सकता हूँ?'
  );
  const [welcomeMessage, setWelcomeMessage] = useState(
    initialData?.outbound_welcome_message ||
      initialData?.welcome_message ||
      initialData?.canonical_config?.outboundWelcomeMessage ||
      initialData?.canonical_config?.welcomeMessage ||
      'नमस्ते जी! मैं आदित्य, TI Education, भुवनेश्वर से बोल रहा हूँ। मैं एक AI सहायक हूँ और यह कॉल गुणवत्ता के लिए रिकॉर्ड हो रही है।'
  );
  const [hangupMessage, setHangupMessage] = useState(
    initialData?.hangup_message ||
      initialData?.canonical_config?.hangupMessage ||
      initialData?.canonical_config?.hangup_message ||
      'धन्यवाद जी, आपका दिन शुभ रहे।'
  );
  const [unresponsiveCheckMessage, setUnresponsiveCheckMessage] = useState(
    initialData?.canonical_config?.unresponsiveCheckMessage ||
      'जी, क्या आप मुझे सुन पा रहे हैं?'
  );

  // -------------------------------------------------------------
  // STEP 5: KNOWLEDGE & PRONUNCIATION
  // -------------------------------------------------------------
  const [knowledgeSources, setKnowledgeSources] = useState<any[]>([]);
  const [loadingKnowledge, setLoadingKnowledge] = useState(false);
  const [associatedKnowledgeIds, setAssociatedKnowledgeIds] = useState<string[]>(
    initialData?.canonical_config?.knowledgeDocIds || []
  );
  const [newUrlInput, setNewUrlInput] = useState('');
  const [addingSource, setAddingSource] = useState(false);

  const [pronunciationList, setPronunciationList] = useState<Array<{ term: string; phonetic: string }>>(
    initialData?.pronunciation_dict && Object.keys(initialData.pronunciation_dict).length > 0
      ? Object.entries(initialData.pronunciation_dict).map(([term, phonetic]) => ({
          term,
          phonetic: String(phonetic),
        }))
      : initialData?.canonical_config?.pronunciationDict
      ? Object.entries(initialData.canonical_config.pronunciationDict).map(([term, phonetic]) => ({
          term,
          phonetic: String(phonetic),
        }))
      : [
          { term: 'Indore', phonetic: 'इन्दौर' },
          { term: 'Balyakheda', phonetic: 'बाल्याखेड़ा' },
          { term: '₹45 Lakh', phonetic: '45 lakh rupees' },
          { term: 'Omaxe City', phonetic: 'Omaxe City 1' },
        ]
  );

  // -------------------------------------------------------------
  // STEP 6: CONVERSATION & CALLING RULES
  // -------------------------------------------------------------
  const [llmProvider, setLlmProvider] = useState<string>(
    initialData?.llm_provider || initialData?.canonical_config?.llmProvider || 'openai'
  );
  const [llmModel, setLlmModel] = useState<string>(
    initialData?.llm_model === 'gpt-4.1-mini cluster'
      ? 'gpt-4o-mini'
      : (initialData?.llm_model || initialData?.canonical_config?.llmModel || 'gpt-4o-mini')
  );
  const [temperature, setTemperature] = useState(
    Number(initialData?.temperature ?? initialData?.canonical_config?.temperature ?? 0.15)
  );
  const [maxTokens, setMaxTokens] = useState(
    initialData?.maxTokens ?? initialData?.canonical_config?.maxTokens ?? 300
  );
  const [strictGuardrails, setStrictGuardrails] = useState<boolean>(cc.strictGuardrails ?? true);

  const [callingTimezone] = useState(initialData?.canonical_config?.callingTimezone || 'Asia/Kolkata');
  const [callingHoursStart, setCallingHoursStart] = useState(
    initialData?.canonical_config?.callingHoursStart || '09:00'
  );
  const [callingHoursEnd, setCallingHoursEnd] = useState(
    initialData?.canonical_config?.callingHoursEnd || '19:00'
  );
  const [allowedDays, setAllowedDays] = useState<string[]>(
    initialData?.canonical_config?.allowedDays || [
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
    ]
  );
  const [telephonyProvider, setTelephonyProvider] = useState(
    initialData?.canonical_config?.telephonyProvider || 'bolna_sip'
  );
  const [voicemailDetection, setVoicemailDetection] = useState(
    initialData?.canonical_config?.voicemailDetection ?? true
  );
  const [enforceTraiHours, setEnforceTraiHours] = useState(
    initialData?.canonical_config?.enforceTraiHours ?? true
  );

  const [interruptionSensitivity, setInterruptionSensitivity] = useState(
    initialData?.canonical_config?.interruptionSensitivity || 'medium'
  );
  const [silenceTimeout, setSilenceTimeout] = useState(
    initialData?.canonical_config?.silenceTimeout || 3000
  );
  const [maxCallDuration, setMaxCallDuration] = useState(
    initialData?.canonical_config?.maxDuration || 600
  );
  const [noiseCancellation, setNoiseCancellation] = useState(
    initialData?.canonical_config?.noiseCancellation ?? true
  );
  const [callRecordingEnabled, setCallRecordingEnabled] = useState(
    initialData?.canonical_config?.callRecordingEnabled ?? true
  );
  const [transcriptEnabled, setTranscriptEnabled] = useState(
    initialData?.canonical_config?.transcriptEnabled ?? true
  );

  // Tools & Transfer
  const [enableTransferTool, setEnableTransferTool] = useState(
    Boolean(
      initialData?.transfer_enabled ??
        initialData?.canonical_config?.tools?.transferToHuman ??
        initialData?.canonical_config?.tools?.transferEnabled
    )
  );
  const [transferDestType, setTransferDestType] = useState<'PHONE' | 'SIP'>(
    (initialData?.transfer_destination_type ||
      initialData?.canonical_config?.tools?.transferDestinationType ||
      'PHONE') as 'PHONE' | 'SIP'
  );
  const [transferDestination, setTransferDestination] = useState(
    initialData?.transfer_destination ||
      initialData?.transfer_number ||
      initialData?.canonical_config?.tools?.transferDestination ||
      initialData?.canonical_config?.tools?.transferNumber ||
      '+919876543210'
  );
  const [transferPrompt, setTransferPrompt] = useState(
    initialData?.transfer_prompt ||
      initialData?.canonical_config?.tools?.transferPrompt ||
      'Transfer the call to a human representative when the customer explicitly requests human assistance, when the customer requires a specialized representative, or when the issue cannot be resolved by the AI agent. Do not transfer without a valid reason.'
  );
  const [transferPreToolMessage, setTransferPreToolMessage] = useState(
    initialData?.transfer_pre_tool_message ||
      initialData?.canonical_config?.tools?.transferPreToolMessage ||
      "Sure, I'll transfer the call for you. Please wait a moment."
  );
  const [transferSyncStatus] = useState<string>(
    initialData?.transfer_sync_status || (initialData?.sync_status === 'SYNCED' ? 'SYNCED' : 'DRAFT')
  );

  const [enableAppointmentTool, setEnableAppointmentTool] = useState(
    Boolean(initialData?.canonical_config?.tools?.appointmentBooking)
  );
  const [calendarWorkingHoursStart, setCalendarWorkingHoursStart] = useState(
    initialData?.calendar_settings?.workingHoursStart ||
      initialData?.canonical_config?.calendarSettings?.workingHoursStart ||
      '10:00'
  );
  const [calendarWorkingHoursEnd, setCalendarWorkingHoursEnd] = useState(
    initialData?.calendar_settings?.workingHoursEnd ||
      initialData?.canonical_config?.calendarSettings?.workingHoursEnd ||
      '18:00'
  );

  // Extractions & Webhooks
  const [extractions, setExtractions] = useState<
    Array<{ key: string; description: string; type: string; required: boolean }>
  >(
    (Array.isArray(initialData?.extraction_schema) && initialData.extraction_schema) ||
      (Array.isArray(cc.extractions) && cc.extractions) || [
        { key: 'customer_name', description: 'Full name of customer', type: 'string', required: true },
        { key: 'budget_range', description: 'Customer property budget in Lakhs/Crores', type: 'string', required: true },
        { key: 'site_visit_interest', description: 'Whether customer agreed to site visit', type: 'boolean', required: true },
        { key: 'preferred_visit_date', description: 'Requested weekend date for property tour', type: 'string', required: false },
        { key: 'lead_qualification', description: 'Qualification rating: HIGH, MEDIUM, LOW', type: 'string', required: true },
      ]
  );
  const [webhookUrl, setWebhookUrl] = useState(initialData?.canonical_config?.webhookUrl || '');
  const [webhookSecret, setWebhookSecret] = useState(initialData?.canonical_config?.webhookSecret || '');

  // -------------------------------------------------------------
  // STEP 7: QUICK TEST CALL STATE (EDIT MODE)
  // -------------------------------------------------------------
  const [quickTestPhone, setQuickTestPhone] = useState('');
  const [quickTestCalling, setQuickTestCalling] = useState(false);
  const [quickTestResult, setQuickTestResult] = useState<any | null>(null);
  const [quickTestError, setQuickTestError] = useState<string | null>(null);

  const toggleAudioPreview = (previewUrl: string, vId: string) => {
    if (playingVoiceId === vId && audioRef.current) {
      audioRef.current.pause();
      setPlayingVoiceId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(previewUrl);
    audioRef.current = audio;
    setPlayingVoiceId(vId);
    audio.play().catch((err) => {
      console.warn('Audio preview play error:', err);
      setPlayingVoiceId(null);
    });
    audio.onended = () => setPlayingVoiceId(null);
    audio.onerror = () => setPlayingVoiceId(null);
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Unsaved-changes awareness: compare a snapshot of every persisted field against the
  // snapshot taken at load (or at the last successful save).
  const formSnapshot = JSON.stringify([
    name, description, agentType, agentPurpose, agentMode, isActive,
    primaryLanguage, supportedLanguages, voiceProvider, voiceModel, voiceId, speakingRate,
    sttProvider, sttModel, sttLanguage, endpointingDelayMs,
    rawPrompt, inboundWelcomeMessage, welcomeMessage, hangupMessage, unresponsiveCheckMessage,
    associatedKnowledgeIds, pronunciationList,
    llmProvider, llmModel, temperature, maxTokens, strictGuardrails,
    callingHoursStart, callingHoursEnd, allowedDays, telephonyProvider, voicemailDetection, enforceTraiHours,
    interruptionSensitivity, silenceTimeout, maxCallDuration, noiseCancellation, callRecordingEnabled, transcriptEnabled,
    enableTransferTool, transferDestType, transferDestination, transferPrompt, transferPreToolMessage,
    enableAppointmentTool, calendarWorkingHoursStart, calendarWorkingHoursEnd,
    extractions, webhookUrl, webhookSecret,
  ]);
  const baselineRef = useRef<string | null>(null);
  if (baselineRef.current === null) baselineRef.current = formSnapshot;
  const hasUnsavedChanges = baselineRef.current !== formSnapshot;
  const markSaved = () => {
    baselineRef.current = formSnapshot;
  };

  // Warn before leaving the page with unsaved edits.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  // Load Knowledge Base documents
  useEffect(() => {
    async function loadKnowledge() {
      try {
        setLoadingKnowledge(true);
        const res = await fetch('/api/knowledge');
        if (res.ok) {
          const data = await res.json();
          setKnowledgeSources(data.documents || data.knowledge || []);
        }
      } catch (err) {
        console.error('Error fetching knowledge', err);
      } finally {
        setLoadingKnowledge(false);
      }
    }
    loadKnowledge();
  }, []);

  // Apply AI-generated configuration from SinglePromptBuilder
  const handleApplyGeneratedConfig = (config: GeneratedAgentConfig) => {
    if (config.name) setName(config.name);
    if (config.description) setDescription(config.description);
    if (config.objective || config.agentPurpose) {
      setAgentPurpose(config.objective || config.agentPurpose);
    }
    if (config.agentType) setAgentType(config.agentType);
    if (config.agentMode) setAgentMode(config.agentMode);
    if (config.compiledSystemPrompt || config.rawPrompt) {
      setRawPrompt(config.compiledSystemPrompt || config.rawPrompt);
    }
    if (config.outboundWelcomeMessage || config.welcomeMessage) {
      setWelcomeMessage(config.outboundWelcomeMessage || config.welcomeMessage);
    }
    if (config.inboundWelcomeMessage) {
      setInboundWelcomeMessage(config.inboundWelcomeMessage);
    }
    if (config.closingMessage) {
      setHangupMessage(config.closingMessage);
    }
    if (config.unresponsiveCheckMessage) {
      setUnresponsiveCheckMessage(config.unresponsiveCheckMessage);
    }
    if (config.primaryLanguage) setPrimaryLanguage(config.primaryLanguage);
    if (Array.isArray(config.supportedLanguages) && config.supportedLanguages.length > 0) {
      setSupportedLanguages(config.supportedLanguages);
    }
    if (config.voiceId) {
      setVoiceId(voiceRegistry.resolveApprovedVoice(config.voiceId).id);
    }
    if (typeof config.speakingRate === 'number') setSpeakingRate(config.speakingRate);
    if (typeof config.temperature === 'number') setTemperature(config.temperature);
    if (typeof config.maxTokens === 'number') setMaxTokens(config.maxTokens);
    if (typeof config.maxCallDuration === 'number') setMaxCallDuration(config.maxCallDuration);
    if (typeof config.silenceTimeout === 'number') setSilenceTimeout(config.silenceTimeout);
    if (typeof config.endpointingMs === 'number') setEndpointingDelayMs(config.endpointingMs);
    if (config.pronunciationDict && typeof config.pronunciationDict === 'object') {
      setPronunciationList(
        Object.entries(config.pronunciationDict).map(([term, phonetic]) => ({
          term,
          phonetic: String(phonetic),
        }))
      );
    }
    if (config.appointmentIntent) {
      setEnableAppointmentTool(Boolean(config.appointmentIntent.enabled));
      if (config.appointmentIntent.calendarSettings) {
        setCalendarWorkingHoursStart(
          config.appointmentIntent.calendarSettings.workingHoursStart || '10:00'
        );
        setCalendarWorkingHoursEnd(
          config.appointmentIntent.calendarSettings.workingHoursEnd || '18:00'
        );
      }
    }
    if (config.humanHandoff) {
      setEnableTransferTool(Boolean(config.humanHandoff.enabled));
      if (config.humanHandoff.transferPrompt) {
        setTransferPrompt(config.humanHandoff.transferPrompt);
      }
      if (config.humanHandoff.transferNumber) {
        setTransferDestination(config.humanHandoff.transferNumber);
      }
    }
    if (Array.isArray(config.extractions) && config.extractions.length > 0) {
      setExtractions(
        config.extractions.map((f) => ({
          key: f.name,
          description: f.description,
          type: f.dataType === 'number' || f.dataType === 'boolean' ? f.dataType : 'string',
          required: Boolean(f.required),
        }))
      );
    }
    toast.success('Generated configuration applied to every section');
  };

  const steps = [
    {
      id: 0,
      title: 'Basics & objective',
      subtitle: 'Name, goal and call direction',
      icon: Bot,
      isComplete: Boolean(name.trim() && agentPurpose.trim()),
    },
    {
      id: 1,
      title: 'Voice & language',
      subtitle: 'How the agent sounds',
      icon: Languages,
      isComplete: Boolean(primaryLanguage && voiceId),
    },
    {
      id: 2,
      title: 'Behaviour & prompt',
      subtitle: 'Prompt, greetings and closing',
      icon: Sparkles,
      isComplete: Boolean(rawPrompt.trim() && welcomeMessage.trim()),
    },
    {
      id: 3,
      title: 'Knowledge',
      subtitle: 'Documents and pronunciation',
      icon: BookOpen,
      isComplete: pronunciationList.length > 0 || associatedKnowledgeIds.length > 0,
    },
    {
      id: 4,
      title: 'Calling & transfer',
      subtitle: 'Hours, call rules and handoff',
      icon: PhoneCall,
      isComplete: allowedDays.length > 0 && (!enableTransferTool || Boolean(transferDestination.trim())),
    },
    {
      id: 5,
      title: 'Data extraction',
      subtitle: 'Fields captured after each call',
      icon: FileSpreadsheet,
      isComplete: extractions.length > 0,
    },
    {
      id: 6,
      title: 'Advanced & providers',
      subtitle: 'LLM, transcriber and tuning',
      icon: Brain,
      isComplete: Boolean(llmProvider && llmModel && sttProvider && sttModel),
    },
    {
      id: 7,
      title: 'Test & deploy',
      subtitle: 'Checklist, sync and test call',
      icon: Rocket,
      isComplete: Boolean(name.trim() && rawPrompt.trim() && syncStatus === 'SYNCED'),
    },
  ];

  const goToStep = (idx: number) => {
    setActiveStep(idx);
    if (typeof window !== 'undefined' && panelRef.current) {
      const top = panelRef.current.getBoundingClientRect().top + window.scrollY - 24;
      if (window.scrollY > top) {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
      }
    }
  };

  // Reverse Sync (Pull from voice engine) Handler
  const [pullingFromBolna, setPullingFromBolna] = useState(false);

  const handlePullFromBolna = async () => {
    if (!agentId) return;
    try {
      setPullingFromBolna(true);
      setSaveError(null);
      setSaveSuccess(null);
      const res = await fetch(`/api/agents/${agentId}/sync?direction=reverse`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to sync from voice engine');
      }

      if (data.extractedConfig) {
        const ext = data.extractedConfig;
        if (ext.name) setName(ext.name);
        if (ext.primaryLanguage) setPrimaryLanguage(ext.primaryLanguage);
        if (ext.voiceProvider) setVoiceProvider(ext.voiceProvider);
        if (ext.voiceModel) setVoiceModel(ext.voiceModel);
        if (ext.voiceId) setVoiceId(ext.voiceId);
        if (ext.llmProvider) setLlmProvider(ext.llmProvider);
        if (ext.llmModel) setLlmModel(ext.llmModel);
        if (ext.sttProvider) setSttProvider(ext.sttProvider);
        if (ext.sttModel) setSttModel(ext.sttModel);
        if (ext.telephonyProvider) setTelephonyProvider(ext.telephonyProvider);
        if (ext.temperature !== undefined) setTemperature(ext.temperature);
        if (ext.maxTokens !== undefined) setMaxTokens(ext.maxTokens);
        if (ext.welcomeMessage) {
          setWelcomeMessage(ext.welcomeMessage);
        }
        if (ext.systemPrompt) setRawPrompt(ext.systemPrompt);
        if (ext.silenceTimeout !== undefined) setSilenceTimeout(ext.silenceTimeout * 1000);
      }

      toast.success('Pulled the latest configuration from voice engine');
      setSaveSuccess('Configuration refreshed from voice engine. Review the changes, then save to keep them.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to sync from voice engine');
      setSaveError(err.message || 'Failed to sync from voice engine');
    } finally {
      setPullingFromBolna(false);
    }
  };

  // Save Agent Handler
  const handleSave = async (shouldSync = false) => {
    if (!name.trim()) {
      setSaveError('Give the agent a name before saving.');
      goToStep(0);
      toast.error('Agent name is required');
      return;
    }
    if (!rawPrompt.trim()) {
      setSaveError('Write the agent prompt before saving.');
      goToStep(2);
      toast.error('Agent prompt is required');
      return;
    }

    try {
      setSaving(true);
      setSaveError(null);
      setSaveSuccess(null);
      setSaveWarning(null);

      if (enableTransferTool) {
        const cleanDest = transferDestination.trim();
        if (!cleanDest) {
          setSaveError('Transfer destination is required when Transfer Call is enabled');
          goToStep(4);
          toast.error('Transfer destination is required');
          setSaving(false);
          return;
        }
        if (transferDestType === 'PHONE') {
          if (!/^\+[1-9]\d{6,14}$/.test(cleanDest)) {
            setSaveError('Destination phone number must be in E.164 format (e.g. +91XXXXXXXXXX)');
            goToStep(4);
            toast.error('Destination phone number must be in E.164 format (e.g. +91XXXXXXXXXX)');
            setSaving(false);
            return;
          }
        } else if (transferDestType === 'SIP') {
          if (
            !/^sips?:[a-zA-Z0-9_.!~*'();&=+$,%#-]+@[a-zA-Z0-9_.-]+/.test(cleanDest) &&
            !/^sips?:.+/.test(cleanDest)
          ) {
            setSaveError('Destination must be a valid SIP URI (e.g. sip:agent@pbx.example.com)');
            goToStep(4);
            toast.error('Destination must be a valid SIP URI (e.g. sip:agent@pbx.example.com)');
            setSaving(false);
            return;
          }
        }
      }

      // Build pronunciation dictionary
      const pronunciationDictObj: Record<string, string> = {};
      pronunciationList.forEach((item) => {
        if (item.term.trim()) pronunciationDictObj[item.term.trim()] = item.phonetic.trim();
      });

      const approvedVoice = voiceRegistry.resolveApprovedVoice(voiceId);
      const voiceGender = approvedVoice?.gender === 'male' ? 'Male' : 'Female';

      const canonicalConfig = {
        name: name.trim(),
        description: description.trim(),
        agentType,
        agentPurpose,
        agentMode,
        isActive,
        rawPrompt: rawPrompt.trim(),
        originalPrompt: rawPrompt.trim(),
        temperature,
        maxTokens,
        speakingRate,
        primaryLanguage,
        supportedLanguages,
        voiceProvider,
        voiceModel,
        ttsProvider: voiceProvider,
        ttsModel: voiceModel,
        voiceId,
        voiceDisplayName: voiceId,
        voiceGender,
        sttProvider,
        sttModel,
        sttLanguage,
        maxDuration: maxCallDuration,
        silenceTimeout,
        endpointingMs: endpointingDelayMs,
        interruptionSensitivity,
        telephonyProvider,
        callingTimezone,
        allowedDays,
        callingHoursStart,
        callingHoursEnd,
        voicemailDetection,
        enforceTraiHours,
        strictGuardrails,
        noiseCancellation,
        callRecordingEnabled,
        transcriptEnabled,
        webhookUrl,
        webhookSecret,
        pronunciationDict: pronunciationDictObj,
        welcomeMessage: welcomeMessage.trim(),
        inboundWelcomeMessage: inboundWelcomeMessage.trim(),
        outboundWelcomeMessage: welcomeMessage.trim(),
        hangupMessage: hangupMessage.trim(),
        hangup_message: hangupMessage.trim(),
        unresponsiveCheckMessage: unresponsiveCheckMessage.trim(),
        calendarSettings: {
          timezone: callingTimezone,
          workingHoursStart: calendarWorkingHoursStart,
          workingHoursEnd: calendarWorkingHoursEnd,
        },
        tools: {
          appointmentBooking: enableAppointmentTool,
          transferToHuman: enableTransferTool,
          transferEnabled: enableTransferTool,
          transferDestinationType: transferDestType,
          transferDestination: enableTransferTool ? transferDestination.trim() : undefined,
          transferNumber:
            enableTransferTool && transferDestType === 'PHONE' ? transferDestination.trim() : undefined,
          transferPrompt: enableTransferTool ? transferPrompt.trim() : undefined,
          transferPreToolMessage: enableTransferTool ? transferPreToolMessage.trim() : undefined,
        },
        extractions,
        knowledgeDocIds: associatedKnowledgeIds,
      };

      const payload = {
        name: name.trim(),
        description: description.trim(),
        objective: agentPurpose,
        agentType,
        agentMode,
        isActive,
        is_active: isActive,
        rawPrompt: rawPrompt.trim(),
        systemPrompt: rawPrompt.trim(),
        primaryLanguage,
        supportedLanguages,
        voiceProvider,
        voice_provider: voiceProvider,
        voiceModel,
        voice_model: voiceModel,
        ttsModel: voiceModel,
        voiceId,
        voice_id: voiceId,
        voiceDisplayName: voiceId,
        voiceGender,
        llmProvider,
        llm_provider: llmProvider,
        llmModel,
        llm_model: llmModel,
        sttProvider,
        stt_provider: sttProvider,
        sttModel,
        stt_model: sttModel,
        telephonyProvider,
        telephony_provider: telephonyProvider,
        temperature,
        maxTokens,
        welcomeMessage: welcomeMessage.trim(),
        inboundWelcomeMessage: inboundWelcomeMessage.trim(),
        outboundWelcomeMessage: welcomeMessage.trim(),
        outbound_welcome_message: welcomeMessage.trim(),
        hangupMessage: hangupMessage.trim(),
        hangup_message: hangupMessage.trim(),
        pronunciationDict: pronunciationDictObj,
        calendarSettings: canonicalConfig.calendarSettings,
        extractionSchema: extractions,
        transferEnabled: enableTransferTool,
        transferToHuman: enableTransferTool,
        transferDestinationType: transferDestType,
        transferDestination: enableTransferTool ? transferDestination.trim() : undefined,
        transferNumber: enableTransferTool ? transferDestination.trim() : undefined,
        transfer_number: enableTransferTool ? transferDestination.trim() : undefined,
        transferPrompt: enableTransferTool ? transferPrompt.trim() : undefined,
        transfer_prompt: enableTransferTool ? transferPrompt.trim() : undefined,
        transferPreToolMessage: enableTransferTool ? transferPreToolMessage.trim() : undefined,
        transfer_pre_tool_message: enableTransferTool ? transferPreToolMessage.trim() : undefined,
        canonicalConfig,
        syncWithBolna: shouldSync,
      };

      const url = isEdit ? `/api/agents/${agentId}` : '/api/agents';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to save agent configuration');
      }

      markSaved();
      const saved = data.agent || null;
      const savedSync: string = saved?.sync_status || syncStatus;
      if (saved) {
        setSyncStatus(savedSync);
        if (saved.bolna_agent_id) setBolnaAgentId(saved.bolna_agent_id);
        onSaved?.(saved);
      }
      if (savedSync === 'SYNCED') {
        setSaveSuccess(shouldSync ? 'Agent saved and synced to voice engine.' : 'Agent saved.');
        toast.success(shouldSync ? 'Agent saved and synced' : 'Agent saved');
      } else {
        // Saved locally, but provisioning on voice engine did not succeed: say so plainly.
        const reason: string = saved?.sync_error || data.message || '';
        setSaveSuccess('Agent saved.');
        setSaveWarning(
          shouldSync || reason
            ? reason || 'The agent was saved but has not been synced to voice engine yet.'
            : null
        );
        toast.success('Agent saved');
        if (shouldSync) toast.error('Saved, but not synced to voice engine');
      }

      if (!isEdit && data.agent?.id) {
        setTimeout(() => {
          router.push(`/dashboard/agents/${data.agent.id}`);
        }, 900);
      }
    } catch (err: any) {
      setSaveError(err.message || 'Error saving agent');
      toast.error(err.message || 'Error saving agent');
    } finally {
      setSaving(false);
    }
  };

  const handlePreviewPromptConfig = async () => {
    if (!rawPrompt.trim()) return;
    try {
      setPreviewingConfig(true);
      const res = await fetch('/api/agents/prompt-builder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: rawPrompt.trim(),
          agentMode,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setGeneratedPreviewData(d.config || null);
        setShowConfigPreview(true);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setPreviewingConfig(false);
    }
  };

  const handleAddKnowledgeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrlInput.trim()) return;
    try {
      setAddingSource(true);
      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newUrlInput.trim(),
          sourceType: 'url',
          sourceUrl: newUrlInput.trim(),
          associatedAgentIds: agentId ? [agentId] : [],
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to ingest URL');
      }
      const created = await res.json();
      if (created.document?.id) {
        setAssociatedKnowledgeIds((prev) =>
          prev.includes(created.document.id) ? prev : [...prev, created.document.id]
        );
      }
      toast.success('Knowledge source URL submitted for ingestion');
      setNewUrlInput('');
      const updated = await fetch('/api/knowledge').then((r) => r.json());
      setKnowledgeSources(updated.documents || updated.knowledge || []);
    } catch (err: any) {
      toast.error(err.message || 'Error adding URL');
    } finally {
      setAddingSource(false);
    }
  };

  const handleQuickTestCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentId || !quickTestPhone.trim()) return;
    try {
      setQuickTestCalling(true);
      setQuickTestError(null);
      setQuickTestResult(null);

      const res = await fetch(`/api/agents/${agentId}/test-call`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: quickTestPhone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error((data.reason ? `${data.reason}${data.nextPermittedWindow ? ` Next window: ${typeof data.nextPermittedWindow === 'string' ? data.nextPermittedWindow : JSON.stringify(data.nextPermittedWindow)}.` : ''}` : '') || data.error || data.message || 'Test call failed to initiate');
      setQuickTestResult(data);
      toast.success('Test call queued');
    } catch (err: any) {
      setQuickTestError(err.message || 'Call dispatch failed');
      toast.error(err.message || 'Call dispatch failed');
    } finally {
      setQuickTestCalling(false);
    }
  };

  const wordCount = rawPrompt.trim().split(/\s+/).filter(Boolean).length;
  const charCount = rawPrompt.length;
  const estimatedTokens = Math.round(wordCount * 1.35);
  const completedCount = steps.filter((s) => s.isComplete).length;
  const selectedVoiceName = voiceLabel(voiceProvider, voiceId);
  const syncMeta = syncStatusMeta(syncStatus);
  const isLastStep = activeStep === steps.length - 1;



  return (
    <div className="space-y-5">
      {/* Status messages */}
      {(saveSuccess || saveError || saveWarning) && (
        <div className="space-y-2.5">
          {saveSuccess && !saveWarning && (
            <Notice tone="success">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                {saveSuccess}
              </span>
            </Notice>
          )}
          {saveWarning && (
            <Notice
              tone="warning"
              action={
                isBolnaNotConfigured(saveWarning) ? (
                  <Link
                    href="/dashboard/settings/integrations"
                    className="text-sm font-medium text-[#E65C00] hover:text-[#C24D00] underline-offset-2 hover:underline"
                  >
                    Open integrations
                  </Link>
                ) : undefined
              }
            >
              <p className="font-medium">Saved, but not synced to voice engine.</p>
              <p className="text-xs mt-0.5 opacity-90">
                {isBolnaNotConfigured(saveWarning)
                  ? 'Voice engine credentials are not configured for this workspace, so the agent could not be provisioned. Your configuration is stored and will sync once a voice engine API key is added.'
                  : saveWarning}
              </p>
            </Notice>
          )}
          {saveError && (
            <Notice tone="error">
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {saveError}
              </span>
            </Notice>
          )}
        </div>
      )}

      {/* Mobile and tablet: horizontal section picker */}
      <nav aria-label="Agent sections" className="lg:hidden -mx-1 overflow-x-auto no-scrollbar">
        <ol className="flex items-center gap-1.5 min-w-max px-1 pb-1">
          {steps.map((step) => {
            const isSelected = activeStep === step.id;
            return (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => goToStep(step.id)}
                  aria-current={isSelected ? 'step' : undefined}
                  className={`flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full text-xs font-medium border transition-colors duration-200 ease-calm whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                    isSelected
                      ? 'bg-[#17150F] text-[#FFFDF8] border-[#17150F]'
                      : 'bg-[#FFFDF8] text-[#6E6556] border-[#E6DFD1] hover:text-[#17150F]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] flex items-center justify-center tabular-nums ${
                      isSelected
                        ? 'bg-[#FFFDF8] text-[#17150F]'
                        : step.isComplete
                        ? 'bg-[#EEF7EF] text-[#138A4B]'
                        : 'bg-[#F1ECE1] text-[#6E6556]'
                    }`}
                  >
                    {step.isComplete && !isSelected ? <Check className="w-3 h-3" aria-hidden="true" /> : step.id + 1}
                  </span>
                  {step.title}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-[232px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
        {/* Desktop section navigation */}
        <aside className="hidden lg:block sticky top-6 space-y-6">
          <nav aria-label="Agent sections">
            <div className="flex items-center justify-between px-3 mb-2">
              <span className="text-xs font-medium text-[#6E6556]">Sections</span>
              <span className="text-xs text-[#A3998A] tabular-nums">
                {completedCount} of {steps.length} ready
              </span>
            </div>
            <ol className="space-y-0.5">
              {steps.map((step) => {
                const isSelected = activeStep === step.id;
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      onClick={() => goToStep(step.id)}
                      aria-current={isSelected ? 'step' : undefined}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start gap-3 transition-colors duration-200 ease-calm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                        isSelected ? 'bg-[#FFFDF8] border border-[#E6DFD1] shadow-[0_1px_2px_rgba(23,21,15,0.05)]' : 'border border-transparent hover:bg-[#EDE6D8]/60'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-full text-[11px] flex items-center justify-center shrink-0 tabular-nums ${
                          isSelected
                            ? 'bg-[#17150F] text-[#FFFDF8]'
                            : step.isComplete
                            ? 'bg-[#EEF7EF] text-[#138A4B] border border-[#C7E8D0]'
                            : 'bg-[#F1ECE1] text-[#6E6556] border border-[#E6DFD1]'
                        }`}
                      >
                        {step.isComplete && !isSelected ? <Check className="w-3 h-3" aria-hidden="true" /> : step.id + 1}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-sm ${isSelected ? 'font-medium text-[#17150F]' : 'text-[#17150F]'}`}>
                          {step.title}
                        </span>
                        <span className="block text-xs text-[#6E6556] mt-0.5 truncate">{step.subtitle}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Quiet summary */}
          <dl className="px-3 pt-5 border-t border-[#E6DFD1] space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6E6556]">Direction</dt>
              <dd className="text-[#17150F]">{agentMode === 'INBOUND' ? 'Inbound' : 'Outbound'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6E6556]">Voice</dt>
              <dd className="text-[#17150F] truncate">{selectedVoiceName}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6E6556]">Language</dt>
              <dd className="text-[#17150F]">{languageLabel(primaryLanguage)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6E6556]">Model</dt>
              <dd className="text-[#17150F] font-mono text-[11px] truncate">{llmModel || 'gpt-4o-mini'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#6E6556]">Extracted fields</dt>
              <dd className="text-[#17150F] tabular-nums">{extractions.length}</dd>
            </div>
            {isEdit && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6E6556]">Voice engine</dt>
                <dd>
                  <Badge variant={syncMeta.variant} size="sm" dot>
                    {syncMeta.label}
                  </Badge>
                </dd>
              </div>
            )}
          </dl>
        </aside>

        {/* Active section panel */}
        <div ref={panelRef} className="min-w-0 space-y-5 scroll-mt-6">
          <Card padding="lg">
            {/* ===================================================== */}
            {/* 1. BASICS & OBJECTIVE                                  */}
            {/* ===================================================== */}
            {activeStep === 0 && (
              <div>
                <StudioSectionHeader
                  step={1}
                  title="Basics and objective"
                  helper="Name the agent, describe what a successful call looks like, and choose whether it places or answers calls."
                />

                <StudioGroup title="Call direction" first>
                  <Segmented
                    label="Call direction"
                    value={agentMode}
                    onChange={(v) => setAgentMode(v)}
                    options={[
                      { value: 'OUTBOUND', label: 'Outbound calling' },
                      { value: 'INBOUND', label: 'Inbound reception' },
                    ]}
                  />
                </StudioGroup>

                <StudioGroup title="Identity">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField label="Agent name" required>
                      <Input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Monica, real estate advisor"
                      />
                    </FormField>

                    <FormField label="Agent type">
                      <Select
                        value={agentType}
                        onChange={(e) => setAgentType(e.target.value)}
                        options={[
                          { value: 'sales', label: 'Sales and lead qualification' },
                          { value: 'support', label: 'Customer support and helpline' },
                          { value: 'appointment', label: 'Appointment and site visit booking' },
                          { value: 'feedback', label: 'Survey and feedback collection' },
                          { value: 'collections', label: 'Payment reminders and follow-up' },
                          { value: 'general', label: 'General voice assistant' },
                        ]}
                      />
                    </FormField>
                  </div>

                  <FormField
                    label="Business objective"
                    required
                    hint="One line describing what success looks like on every call."
                  >
                    <Input
                      type="text"
                      value={agentPurpose}
                      onChange={(e) => setAgentPurpose(e.target.value)}
                      placeholder="e.g. Qualify the lead and book a site visit"
                    />
                  </FormField>

                  <FormField label="Description" hint="For your team. Not spoken to callers.">
                    <Textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Who this agent calls, what it handles, and when it hands off to a person."
                    />
                  </FormField>
                </StudioGroup>

                <StudioGroup title="Availability">
                  <div className="rounded-xl border border-[#E6DFD1] px-4">
                    <ToggleRow
                      label="Agent is active"
                      helper="Paused agents are skipped by campaigns and inbound routing until you activate them again."
                      checked={isActive}
                      onChange={setIsActive}
                      trailing={
                        <Badge variant={isActive ? 'success' : 'neutral'} size="sm" dot>
                          {isActive ? 'Active' : 'Paused'}
                        </Badge>
                      }
                    />
                  </div>
                </StudioGroup>
              </div>
            )}

            {/* ===================================================== */}
            {/* 2. VOICE & LANGUAGE                                    */}
            {/* ===================================================== */}
            {activeStep === 1 && (
              <div>
                <StudioSectionHeader
                  step={2}
                  title="Voice and language"
                  helper="Pick the language callers hear first, the languages the agent can switch into, and the voice that speaks for your brand."
                />

                <StudioGroup title="Language" first>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField label="Primary language" hint="The agent opens the call in this language.">
                      <Select
                        value={primaryLanguage}
                        onChange={(e) => {
                          const next = e.target.value;
                          setPrimaryLanguage(next);
                          setSttLanguage(next.split('-')[0] || 'hi');
                          if (!supportedLanguages.includes(next)) {
                            setSupportedLanguages((prev) => [...prev, next]);
                          }
                        }}
                        options={SUPPORTED_LANGUAGES.map((lang) => ({
                          value: lang.code,
                          label: `${lang.name} (${lang.nativeName})`,
                        }))}
                      />
                    </FormField>

                    <FormField label="Speech recognition language" hint="Match the accent most callers speak with.">
                      <Select
                        value={sttLanguage}
                        onChange={(e) => setSttLanguage(e.target.value)}
                        options={[
                          { value: 'hi', label: 'Hindi and Hinglish (hi)' },
                          { value: 'en', label: 'Indian English (en)' },
                          { value: 'mr', label: 'Marathi (mr)' },
                          { value: 'ta', label: 'Tamil (ta)' },
                          { value: 'te', label: 'Telugu (te)' },
                          { value: 'multi', label: 'Detect automatically (multi)' },
                        ]}
                      />
                    </FormField>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#17150F] mb-2" id="supported-langs-label">
                      Languages the agent can switch into
                    </p>
                    <div className="flex flex-wrap gap-2" role="group" aria-labelledby="supported-langs-label">
                      {INDIC_LANGUAGE_OPTIONS.map((lang) => {
                        const isSelected = supportedLanguages.includes(lang.code);
                        return (
                          <Chip
                            key={lang.code}
                            selected={isSelected}
                            onClick={() => {
                              if (isSelected && supportedLanguages.length > 1) {
                                setSupportedLanguages((prev) => prev.filter((c) => c !== lang.code));
                              } else if (!isSelected) {
                                setSupportedLanguages((prev) => [...prev, lang.code]);
                              }
                            }}
                          >
                            {lang.label}
                          </Chip>
                        );
                      })}
                    </div>
                    <p className="text-xs text-[#A3998A] mt-2">At least one language stays selected.</p>
                  </div>
                </StudioGroup>

                <StudioGroup title="Voice" helper="Voices and models come from the provider catalog configured for voice engine.">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <FormField label="Voice provider">
                      <Select
                        value={voiceProvider}
                        onChange={(e) => {
                          const nextProvider = e.target.value;
                          setVoiceProvider(nextProvider);
                          const models = providerCatalog.getTtsModelsForProvider(nextProvider);
                          if (models.length > 0) setVoiceModel(models[0].id);
                          const voices = providerCatalog.getVoicesForProvider(nextProvider, models[0]?.id);
                          if (voices.length > 0) setVoiceId(voices[0].id);
                          if (audioRef.current) {
                            audioRef.current.pause();
                            setPlayingVoiceId(null);
                          }
                        }}
                        options={SUPPORTED_TTS_PROVIDERS.map((p) => ({ value: p.id, label: p.name }))}
                      />
                    </FormField>

                    <FormField label="Voice model">
                      <Select
                        value={voiceModel}
                        onChange={(e) => {
                          setVoiceModel(e.target.value);
                          const voices = providerCatalog.getVoicesForProvider(voiceProvider, e.target.value);
                          if (voices.length > 0 && !voices.some((v) => v.id === voiceId)) setVoiceId(voices[0].id);
                        }}
                        options={providerCatalog.getTtsModelsForProvider(voiceProvider).map((m) => ({
                          value: m.id,
                          label: m.name,
                        }))}
                      />
                    </FormField>

                    <FormField label="Voice">
                      <Select
                        value={voiceId}
                        onChange={(e) => {
                          setVoiceId(e.target.value);
                          if (audioRef.current) {
                            audioRef.current.pause();
                            setPlayingVoiceId(null);
                          }
                        }}
                        options={providerCatalog.getVoicesForProvider(voiceProvider, voiceModel)
                          .filter((v) => !v.languages || v.id === voiceId || v.languages.includes(String(primaryLanguage).split('-')[0]))
                          .map((v) => ({
                          value: v.id,
                          label: `${v.name}${v.gender ? `, ${v.gender}` : ''}${v.language ? ` (${v.language})` : ''}`,
                        }))}
                      />
                    </FormField>
                  </div>

                  {voiceProvider === 'elevenlabs' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Approved ElevenLabs voices">
                      {APPROVED_VOICE_LIST.map((v) => {
                        const isSelected = voiceId === v.id;
                        const isAudioPlaying = playingVoiceId === v.id;
                        return (
                          <div
                            key={v.id}
                            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors duration-200 ease-calm ${
                              isSelected
                                ? 'border-[#17150F] bg-[#FFFDF8] ring-1 ring-[#17150F]'
                                : 'border-[#E6DFD1] bg-[#FAF7F0] hover:bg-[#FFFDF8] hover:border-[#D6CCB9]'
                            }`}
                          >
                            <button
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => setVoiceId(v.id)}
                              className="flex items-start gap-3 min-w-0 text-left flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] rounded-lg"
                            >
                              <span
                                aria-hidden="true"
                                className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 ${
                                  isSelected ? 'border-[#17150F] bg-[#17150F]' : 'border-[#A3998A] bg-[#FFFDF8]'
                                }`}
                              >
                                {isSelected && <span className="w-1.5 h-1.5 bg-[#FFFDF8] rounded-full" />}
                              </span>
                              <span className="min-w-0">
                                <span className="block text-sm font-medium text-[#17150F]">
                                  {v.displayName}
                                  <span className="ml-2 text-xs font-normal text-[#6E6556]">
                                    {v.gender === 'female' ? 'Female' : 'Male'}
                                  </span>
                                </span>
                                <span className="block text-xs text-[#6E6556] mt-0.5">{v.description}</span>
                              </span>
                            </button>

                            <Button
                              type="button"
                              variant={isAudioPlaying ? 'primary' : 'outline'}
                              size="sm"
                              onClick={() => toggleAudioPreview(v.previewAudioUrl, v.id)}
                              aria-label={isAudioPlaying ? `Stop ${v.displayName} sample` : `Play ${v.displayName} sample`}
                              leftIcon={
                                isAudioPlaying ? (
                                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                                ) : (
                                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                )
                              }
                              className="shrink-0"
                            >
                              {isAudioPlaying ? 'Stop' : 'Sample'}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </StudioGroup>

                <StudioGroup title="Pace and turn-taking">
                  <RangeField
                    label="Speaking rate"
                    value={speakingRate}
                    display={`${speakingRate}x`}
                    min={0.8}
                    max={1.3}
                    step={0.05}
                    onChange={setSpeakingRate}
                    scale={['0.8x unhurried', '1.3x brisk', '1.0x standard']}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      label="End-of-speech pause (ms)"
                      hint="How long the caller can pause before the agent replies. 250 to 500 ms feels natural."
                    >
                      <Input
                        type="number"
                        min={200}
                        max={1500}
                        step={50}
                        value={endpointingDelayMs}
                        onChange={(e) => setEndpointingDelayMs(parseInt(e.target.value, 10) || 500)}
                      />
                    </FormField>
                  </div>
                </StudioGroup>
              </div>
            )}

            {/* ===================================================== */}
            {/* 3. BEHAVIOUR & PROMPT                                  */}
            {/* ===================================================== */}
            {activeStep === 2 && (
              <div>
                <StudioSectionHeader
                  step={3}
                  title="Behaviour and prompt"
                  helper="Describe how the agent should think and speak. Generate a full configuration from a brief, start from a preset, or write the prompt yourself."
                />

                <StudioGroup title="Generate from a brief" first>
                  <SinglePromptBuilder
                    initialPrompt={rawPrompt}
                    agentMode={agentMode}
                    isEdit={isEdit}
                    onApplyConfig={handleApplyGeneratedConfig}
                  />
                </StudioGroup>

                <StudioGroup title="Start from a preset" helper="Loading a preset replaces the prompt below.">
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                    {PROMPT_TEMPLATES.map((tmpl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setRawPrompt(tmpl.prompt);
                          toast.info(`Loaded the "${tmpl.title}" preset`);
                        }}
                        className="p-3 rounded-xl border border-[#E6DFD1] bg-[#FAF7F0] hover:bg-[#FFFDF8] hover:border-[#D6CCB9] text-left transition-colors duration-200 ease-calm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                      >
                        <span className="text-xs text-[#E65C00] block">{tmpl.badge}</span>
                        <span className="text-sm text-[#17150F] line-clamp-2 mt-0.5 block">{tmpl.title}</span>
                      </button>
                    ))}
                  </div>
                </StudioGroup>

                <StudioGroup
                  title="Agent prompt"
                  helper="Identity, objectives, tone, objection handling, handoff rules and AI disclosure. Markdown is preserved."
                  action={
                    <span className="text-xs text-[#6E6556] tabular-nums">
                      {wordCount} words, about {estimatedTokens} tokens
                      <span className="sr-only">, {charCount} characters</span>
                    </span>
                  }
                >
                  <Textarea
                    id="master-system-prompt"
                    aria-label="Agent prompt"
                    rows={14}
                    value={rawPrompt}
                    onChange={(e) => setRawPrompt(e.target.value)}
                    placeholder="You are Monica, calling from the Alaska City team in a calm, soothing voice..."
                    className="font-mono text-xs leading-relaxed"
                  />

                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6E6556]">
                    <span>Insert variable:</span>
                    {['{{customer_name}}', '{{phone}}', '{{company_name}}', '{{appointment_date}}'].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setRawPrompt((prev: string) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${v}`)}
                        className="px-2 py-0.5 rounded-md bg-[#FAF7F0] hover:bg-[#FFFDF8] border border-[#E6DFD1] hover:border-[#D6CCB9] font-mono text-[11px] text-[#17150F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                      >
                        {v}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-[#6E6556] max-w-xl">
                      Check how the engine reads your prompt: name, opening line and objective.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePreviewPromptConfig}
                      loading={previewingConfig}
                      disabled={!rawPrompt.trim()}
                    >
                      Preview parsed configuration
                    </Button>
                  </div>

                  {showConfigPreview && generatedPreviewData && (
                    <div className="rounded-xl border border-[#E6DFD1] bg-[#FAF7F0] p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-sm font-medium text-[#17150F]">Parsed configuration</h4>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setShowConfigPreview(false)}>
                          Close
                        </Button>
                      </div>
                      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                        <div className="min-w-0">
                          <dt className="text-xs text-[#6E6556]">Name</dt>
                          <dd className="text-[#17150F] truncate">
                            {generatedPreviewData.name || generatedPreviewData.persona?.name || 'Not detected'}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs text-[#6E6556]">Opening line</dt>
                          <dd className="text-[#17150F] truncate">
                            {generatedPreviewData.outboundWelcomeMessage ||
                              generatedPreviewData.greetings?.outboundWelcome ||
                              'Not detected'}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs text-[#6E6556]">Objective</dt>
                          <dd className="text-[#17150F] line-clamp-2">
                            {generatedPreviewData.objective ||
                              generatedPreviewData.businessContext?.productName ||
                              'Not detected'}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </StudioGroup>

                <StudioGroup
                  title="Greetings and closing"
                  helper="Spoken word for word. These are sent to the voice engine separately from the prompt."
                >
                  <FormField
                    label="Outbound opening line"
                    hint="Spoken as soon as an outbound call connects."
                  >
                    <Textarea
                      id="outbound-welcome"
                      rows={2}
                      value={welcomeMessage}
                      onChange={(e) => setWelcomeMessage(e.target.value)}
                      placeholder="नमस्ते जी! मैं आदित्य, TI Education, भुवनेश्वर से बोल रहा हूँ। मैं एक AI सहायक हूँ और यह कॉल गुणवत्ता के लिए रिकॉर्ड हो रही है।"
                    />
                  </FormField>
                  <FormField label="Inbound welcome" hint="Spoken when a caller dials your inbound number.">
                    <Textarea
                      id="inbound-welcome"
                      rows={2}
                      value={inboundWelcomeMessage}
                      onChange={(e) => setInboundWelcomeMessage(e.target.value)}
                      placeholder="नमस्ते जी! TI Education में आपका स्वागत है।"
                    />
                  </FormField>
                  <FormField label="Closing line" hint="Spoken once before the call ends.">
                    <Textarea
                      id="hangup-message"
                      rows={2}
                      value={hangupMessage}
                      onChange={(e) => setHangupMessage(e.target.value)}
                      placeholder="धन्यवाद जी, आपका दिन शुभ रहे।"
                    />
                  </FormField>
                  <FormField
                    label="Silence check-in"
                    hint="Spoken when the caller stays silent past the silence timeout."
                  >
                    <Input
                      type="text"
                      value={unresponsiveCheckMessage}
                      onChange={(e) => setUnresponsiveCheckMessage(e.target.value)}
                      placeholder="जी, क्या आप मुझे सुन पा रहे हैं?"
                    />
                  </FormField>
                </StudioGroup>
              </div>
            )}

            {/* ===================================================== */}
            {/* 4. KNOWLEDGE                                           */}
            {/* ===================================================== */}
            {activeStep === 3 && (
              <div>
                <StudioSectionHeader
                  step={4}
                  title="Knowledge"
                  helper="Ground answers in your own documents and teach the voice how to say local names, places and amounts."
                />

                <StudioGroup
                  title="Linked documents"
                  helper={`${associatedKnowledgeIds.length} selected. The agent only answers from documents linked here.`}
                  action={
                    <Link
                      href="/dashboard/knowledge"
                      className="text-sm font-medium text-[#E65C00] hover:text-[#C24D00] hover:underline underline-offset-2"
                    >
                      Manage knowledge base
                    </Link>
                  }
                  first
                >
                  <form onSubmit={handleAddKnowledgeUrl} className="flex flex-col sm:flex-row gap-2">
                    <Input
                      type="url"
                      aria-label="Knowledge source URL"
                      placeholder="https://yourcompany.com/faqs"
                      value={newUrlInput}
                      onChange={(e) => setNewUrlInput(e.target.value)}
                      className="flex-1"
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      loading={addingSource}
                      disabled={!newUrlInput.trim()}
                      leftIcon={!addingSource ? <Plus className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
                    >
                      {addingSource ? 'Adding' : 'Add URL'}
                    </Button>
                  </form>

                  {loadingKnowledge ? (
                    <p className="py-6 text-center text-sm text-[#6E6556]">Loading documents…</p>
                  ) : knowledgeSources.length === 0 ? (
                    <div className="py-8 px-4 text-center border border-dashed border-[#D6CCB9] rounded-xl">
                      <p className="text-sm text-[#17150F]">No documents yet</p>
                      <p className="text-xs text-[#6E6556] mt-1">
                        Add a public URL above, or upload PDFs from the knowledge base.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E6DFD1] border border-[#E6DFD1] rounded-xl max-h-80 overflow-y-auto">
                      {knowledgeSources.map((doc: any) => {
                        const isAttached = associatedKnowledgeIds.includes(doc.id);
                        const chunks = doc.chunk_count ?? doc.chunks_count ?? doc.metadata?.chunkCount ?? 0;
                        const sType = doc.metadata?.sourceType || doc.source_type || 'document';
                        const checkboxId = `kb-${doc.id}`;
                        return (
                          <li key={doc.id} className={isAttached ? 'bg-[#FAF7F0]' : ''}>
                            <label
                              htmlFor={checkboxId}
                              className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAF7F0]"
                            >
                              <span className="flex items-center gap-3 min-w-0">
                                <input
                                  id={checkboxId}
                                  type="checkbox"
                                  checked={isAttached}
                                  onChange={() =>
                                    setAssociatedKnowledgeIds((prev) =>
                                      isAttached ? prev.filter((id) => id !== doc.id) : [...prev, doc.id]
                                    )
                                  }
                                  className="w-4 h-4 accent-[#17150F] rounded shrink-0"
                                />
                                <span className="min-w-0">
                                  <span className="block text-sm text-[#17150F] truncate">
                                    {doc.title || doc.name || 'Untitled document'}
                                  </span>
                                  <span className="block text-xs text-[#6E6556] capitalize">
                                    {String(sType).toLowerCase()}, {String(doc.status || 'indexed').toLowerCase()}
                                  </span>
                                </span>
                              </span>
                              <span className="text-xs text-[#6E6556] tabular-nums shrink-0">{chunks} chunks</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </StudioGroup>

                <StudioGroup
                  title="Pronunciation"
                  helper="Replace a written word with how it should be spoken: cities, project names, amounts."
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPronunciationList([...pronunciationList, { term: '', phonetic: '' }])}
                      leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Add rule
                    </Button>
                  }
                >
                  {pronunciationList.length === 0 ? (
                    <p className="text-sm text-[#6E6556]">No pronunciation rules yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {pronunciationList.map((item, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <Input
                            type="text"
                            aria-label={`Written word ${idx + 1}`}
                            placeholder="Written as, e.g. Indore"
                            value={item.term}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPronunciationList((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, term: val } : p))
                              );
                            }}
                            inputClassName="text-sm"
                          />
                          <ArrowRight className="w-4 h-4 text-[#A3998A] shrink-0" aria-hidden="true" />
                          <Input
                            type="text"
                            aria-label={`Spoken as ${idx + 1}`}
                            placeholder="Spoken as, e.g. इन्दौर"
                            value={item.phonetic}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPronunciationList((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, phonetic: val } : p))
                              );
                            }}
                            inputClassName="text-sm"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Remove pronunciation rule ${item.term || idx + 1}`}
                            onClick={() => setPronunciationList(pronunciationList.filter((_, i) => i !== idx))}
                            className="shrink-0 px-2 hover:text-[#C62828]"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </StudioGroup>
              </div>
            )}

            {/* ===================================================== */}
            {/* 5. CALLING & TRANSFER                                  */}
            {/* ===================================================== */}
            {activeStep === 4 && (
              <div>
                <StudioSectionHeader
                  step={5}
                  title="Calling and transfer"
                  helper="When the agent may call, how it behaves on the line, and when it hands the caller to a person."
                />

                <StudioGroup
                  title="Calling window"
                  helper={`Calls only between ${callingHoursStart} and ${callingHoursEnd} IST, on ${
                    allowedDays.length === 7
                      ? 'every day'
                      : allowedDays.length === 0
                      ? 'no days (select at least one)'
                      : ALL_DAYS.filter((d) => allowedDays.includes(d))
                          .map((d) => d.charAt(0) + d.slice(1, 3).toLowerCase())
                          .join(', ')
                  }.`}
                  first
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <FormField label="Start time (IST)">
                      <Input type="time" value={callingHoursStart} onChange={(e) => setCallingHoursStart(e.target.value)} />
                    </FormField>
                    <FormField label="End time (IST)">
                      <Input type="time" value={callingHoursEnd} onChange={(e) => setCallingHoursEnd(e.target.value)} />
                    </FormField>
                    <FormField label="Timezone">
                      <Input type="text" value={callingTimezone} disabled />
                    </FormField>
                    <FormField label="Telephony route">
                      <Select
                        value={telephonyProvider}
                        onChange={(e) => setTelephonyProvider(e.target.value)}
                        options={SUPPORTED_TELEPHONY_PROVIDERS.map((t) => ({ value: t.id, label: t.name }))}
                      />
                    </FormField>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[#17150F] mb-2" id="calling-days-label">
                      Calling days
                    </p>
                    <div className="flex flex-wrap gap-2" role="group" aria-labelledby="calling-days-label">
                      {ALL_DAYS.map((day) => {
                        const isChecked = allowedDays.includes(day);
                        const label = day.charAt(0) + day.slice(1).toLowerCase();
                        return (
                          <Chip
                            key={day}
                            selected={isChecked}
                            ariaLabel={label}
                            onClick={() =>
                              setAllowedDays(isChecked ? allowedDays.filter((d) => d !== day) : [...allowedDays, day])
                            }
                          >
                            {label.slice(0, 3)}
                          </Chip>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E6DFD1] px-4 divide-y divide-[#E6DFD1]">
                    <ToggleRow
                      label="Enforce TRAI hours (09:00 to 21:00 IST)"
                      helper="Commercial calls outside 09:00 to 21:00 IST are always refused by the server, whatever the hours above say."
                      checked={enforceTraiHours}
                      onChange={setEnforceTraiHours}
                    />
                    <ToggleRow
                      label="Answering machine detection"
                      helper="Hang up when a voicemail greeting is detected."
                      checked={voicemailDetection}
                      onChange={setVoicemailDetection}
                    />
                  </div>
                </StudioGroup>

                <StudioGroup title="On the call" helper="Barge-in, silence and length limits.">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <FormField label="Interruption sensitivity">
                      <Select
                        value={interruptionSensitivity}
                        onChange={(e) => setInterruptionSensitivity(e.target.value)}
                        options={[
                          { value: 'low', label: 'Low, rarely stops speaking' },
                          { value: 'medium', label: 'Medium, natural conversation' },
                          { value: 'high', label: 'High, pauses on any barge-in' },
                        ]}
                      />
                    </FormField>
                    <FormField label="Silence timeout (ms)" hint="Wait before the silence check-in.">
                      <Input
                        type="number"
                        min={1500}
                        max={8000}
                        step={500}
                        value={silenceTimeout}
                        onChange={(e) => setSilenceTimeout(parseInt(e.target.value, 10) || 3000)}
                      />
                    </FormField>
                    <FormField
                      label="Maximum call length (s)"
                      hint={`${Math.round((Number(maxCallDuration) || 0) / 60)} minutes`}
                    >
                      <Input
                        type="number"
                        min={60}
                        max={1800}
                        step={60}
                        value={maxCallDuration}
                        onChange={(e) => setMaxCallDuration(parseInt(e.target.value, 10) || 600)}
                      />
                    </FormField>
                  </div>

                  <div className="rounded-xl border border-[#E6DFD1] px-4 divide-y divide-[#E6DFD1]">
                    <ToggleRow
                      label="Noise suppression"
                      helper="Filters traffic and background noise from the caller's audio."
                      checked={noiseCancellation}
                      onChange={setNoiseCancellation}
                    />
                    <ToggleRow
                      label="Call recording"
                      helper="Store audio for every call."
                      checked={callRecordingEnabled}
                      onChange={setCallRecordingEnabled}
                    />
                    <ToggleRow
                      label="Transcript"
                      helper="Keep a turn-by-turn text log of each call."
                      checked={transcriptEnabled}
                      onChange={setTranscriptEnabled}
                    />
                  </div>
                </StudioGroup>

                <StudioGroup title="Transfer to a person">
                  <div className="rounded-xl border border-[#E6DFD1] px-4">
                    <ToggleRow
                      label="Allow live transfer"
                      helper="Lets the agent bridge the call to a phone number or SIP trunk when the caller needs a human."
                      checked={enableTransferTool}
                      onChange={setEnableTransferTool}
                      trailing={
                        enableTransferTool ? (
                          <Badge
                            variant={
                              transferSyncStatus === 'SYNCED'
                                ? 'success'
                                : transferSyncStatus === 'FAILED'
                                ? 'error'
                                : 'warning'
                            }
                            size="sm"
                          >
                            {transferSyncStatus === 'SYNCED'
                              ? 'Synced'
                              : transferSyncStatus === 'FAILED'
                              ? 'Sync mismatch'
                              : 'Pending sync'}
                          </Badge>
                        ) : undefined
                      }
                    />

                    {enableTransferTool && (
                      <div className="space-y-4 pt-2 pb-4 border-t border-[#E6DFD1]">
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <span className="text-xs text-[#6E6556]">Presets:</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setTransferPrompt(
                                "Transfer the call to our sales team when the customer asks to speak with sales, asks for pricing/plot confirmation, or says 'मुझे सेल्स टीम से बात करनी है' / 'Main sales team se baat karna chahta hoon'."
                              );
                              setTransferPreToolMessage(
                                'बिल्कुल जी! मैं आपकी कॉल सेल्स टीम से कनेक्ट करवा रही हूँ। कृपया थोड़ी देर लाइन पर बने रहिए।'
                              );
                              toast.success('Loaded the sales team preset');
                            }}
                          >
                            Sales team (Hindi)
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setTransferPrompt(
                                "Transfer the call to our senior manager when customer insists on speaking with manager, human supervisor, or says 'अपने मैनेजर से बात कराओ' / 'Connect me to manager'."
                              );
                              setTransferPreToolMessage(
                                'जी ज़रूर! मैं आपकी कॉल हमारे मैनेजर से कनेक्ट कर रही हूँ। कृपया थोड़ी देर लाइन पर बने रहिए।'
                              );
                              toast.success('Loaded the manager escalation preset');
                            }}
                          >
                            Manager escalation
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setTransferPrompt(
                                'Transfer the call to human representative when customer requests human support, specialist assistance, or explicit transfer.'
                              );
                              setTransferPreToolMessage(
                                "Sure, I'll transfer the call for you right away. Please wait a moment while I connect you."
                              );
                              toast.success('Loaded the human agent preset');
                            }}
                          >
                            Human agent (English)
                          </Button>
                        </div>

                        <FormField
                          label="When to transfer"
                          hint="Instructions the model follows to decide when to hand off."
                        >
                          <Textarea
                            rows={3}
                            value={transferPrompt}
                            onChange={(e) => setTransferPrompt(e.target.value)}
                            placeholder="Transfer the call to a human representative when the customer explicitly requests human assistance..."
                          />
                        </FormField>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-xs font-medium text-[#17150F]">Transfer to</span>
                              <Segmented
                                label="Transfer destination type"
                                size="sm"
                                value={transferDestType}
                                onChange={(v) => setTransferDestType(v)}
                                options={[
                                  { value: 'PHONE', label: 'Phone number' },
                                  { value: 'SIP', label: 'SIP URI' },
                                ]}
                              />
                            </div>
                            {transferDestType === 'PHONE' ? (
                              <IndiaPhoneInput
                                value={transferDestination}
                                onChange={(val) => setTransferDestination(val)}
                                placeholder="98765 43210"
                              />
                            ) : (
                              <FormField
                                hint={
                                  transferDestination && /^sips?:.+/.test(transferDestination.trim())
                                    ? 'Valid SIP URI'
                                    : 'Starts with sip:, e.g. sip:sales@sip.provider.com'
                                }
                              >
                                <Input
                                  type="text"
                                  aria-label="SIP URI"
                                  value={transferDestination}
                                  onChange={(e) => setTransferDestination(e.target.value)}
                                  placeholder="sip:sales@sip.provider.com"
                                  inputClassName="font-mono text-xs"
                                />
                              </FormField>
                            )}
                          </div>

                          <FormField label="Said before transferring" hint="Spoken to the caller just before the bridge.">
                            <Input
                              type="text"
                              value={transferPreToolMessage}
                              onChange={(e) => setTransferPreToolMessage(e.target.value)}
                              placeholder="Sure, I'll transfer the call for you. Please wait a moment."
                            />
                          </FormField>
                        </div>
                      </div>
                    )}
                  </div>
                </StudioGroup>

                <StudioGroup title="Appointment booking">
                  <div className="rounded-xl border border-[#E6DFD1] px-4">
                    <ToggleRow
                      label="Let the agent book appointments"
                      helper="The agent confirms a slot with the caller and records the appointment."
                      checked={enableAppointmentTool}
                      onChange={setEnableAppointmentTool}
                    />
                    {enableAppointmentTool && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 pb-4 border-t border-[#E6DFD1]">
                        <FormField label="Bookable from">
                          <Input
                            type="time"
                            value={calendarWorkingHoursStart}
                            onChange={(e) => setCalendarWorkingHoursStart(e.target.value)}
                          />
                        </FormField>
                        <FormField label="Bookable until">
                          <Input
                            type="time"
                            value={calendarWorkingHoursEnd}
                            onChange={(e) => setCalendarWorkingHoursEnd(e.target.value)}
                          />
                        </FormField>
                      </div>
                    )}
                  </div>
                </StudioGroup>
              </div>
            )}

            {/* ===================================================== */}
            {/* 6. DATA EXTRACTION                                     */}
            {/* ===================================================== */}
            {activeStep === 5 && (
              <div>
                <StudioSectionHeader
                  step={6}
                  title="Data extraction"
                  helper="Fields pulled from each transcript after the call ends, and where to send them."
                />

                <StudioGroup
                  title="Fields"
                  helper="Use snake_case keys. Required fields are always attempted."
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setExtractions([
                          ...extractions,
                          {
                            key: `field_${extractions.length + 1}`,
                            description: 'New field description',
                            type: 'string',
                            required: false,
                          },
                        ])
                      }
                      leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Add field
                    </Button>
                  }
                  first
                >
                  {extractions.length === 0 ? (
                    <div className="py-8 px-4 text-center border border-dashed border-[#D6CCB9] rounded-xl">
                      <p className="text-sm text-[#17150F]">No fields yet</p>
                      <p className="text-xs text-[#6E6556] mt-1">Add a field such as customer_name or budget_range.</p>
                    </div>
                  ) : (
                    <div className="border border-[#E6DFD1] rounded-xl divide-y divide-[#E6DFD1]">
                      <div className="hidden sm:grid grid-cols-12 gap-2.5 px-3 py-2 text-xs text-[#6E6556] bg-[#FAF7F0] rounded-t-xl">
                        <span className="col-span-3">Key</span>
                        <span className="col-span-5">Description</span>
                        <span className="col-span-2">Type</span>
                        <span className="col-span-2 text-right">Required</span>
                      </div>
                      {extractions.map((field, idx) => (
                        <div key={idx} className="p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                          <div className="sm:col-span-3">
                            <Input
                              type="text"
                              aria-label={`Field ${idx + 1} key`}
                              value={field.key}
                              placeholder="field_key"
                              onChange={(e) => {
                                const val = e.target.value;
                                setExtractions((prev) => prev.map((f, i) => (i === idx ? { ...f, key: val } : f)));
                              }}
                              inputClassName="font-mono text-xs"
                            />
                          </div>
                          <div className="sm:col-span-5">
                            <Input
                              type="text"
                              aria-label={`Field ${idx + 1} description`}
                              value={field.description}
                              placeholder="What to capture"
                              onChange={(e) => {
                                const val = e.target.value;
                                setExtractions((prev) =>
                                  prev.map((f, i) => (i === idx ? { ...f, description: val } : f))
                                );
                              }}
                              inputClassName="text-sm"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Select
                              aria-label={`Field ${idx + 1} type`}
                              value={field.type}
                              onChange={(e) => {
                                const val = e.target.value;
                                setExtractions((prev) => prev.map((f, i) => (i === idx ? { ...f, type: val } : f)));
                              }}
                              options={[
                                { value: 'string', label: 'Text' },
                                { value: 'number', label: 'Number' },
                                { value: 'boolean', label: 'Yes / no' },
                              ]}
                            />
                          </div>
                          <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#6E6556] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(field.required)}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setExtractions((prev) =>
                                    prev.map((f, i) => (i === idx ? { ...f, required: checked } : f))
                                  );
                                }}
                                className="w-4 h-4 accent-[#17150F] rounded"
                              />
                              <span className="sm:sr-only">Required</span>
                            </label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Remove field ${field.key || idx + 1}`}
                              onClick={() => setExtractions(extractions.filter((_, i) => i !== idx))}
                              className="px-2 hover:text-[#C62828]"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </StudioGroup>

                <StudioGroup title="Webhook" helper="Optional. Extracted data is posted here after every completed call.">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField label="Webhook URL">
                      <Input
                        type="url"
                        placeholder="https://crm.yourcompany.in/webhooks/call-completed"
                        value={webhookUrl}
                        onChange={(e) => setWebhookUrl(e.target.value)}
                      />
                    </FormField>
                    <FormField label="Signing secret">
                      <Input
                        type="text"
                        placeholder="whsec_..."
                        value={webhookSecret}
                        onChange={(e) => setWebhookSecret(e.target.value)}
                        inputClassName="font-mono"
                        autoComplete="off"
                      />
                    </FormField>
                  </div>
                </StudioGroup>
              </div>
            )}

            {/* ===================================================== */}
            {/* 7. ADVANCED & PROVIDERS                                */}
            {/* ===================================================== */}
            {activeStep === 6 && (
              <div>
                <StudioSectionHeader
                  step={7}
                  title="Advanced and providers"
                  helper="The reasoning model and transcriber behind the agent. The defaults suit most Indian voice calls."
                />

                <StudioGroup title="Language model" first>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField label="LLM provider">
                      <Select
                        value={llmProvider}
                        onChange={(e) => {
                          const nextProvider = e.target.value;
                          setLlmProvider(nextProvider);
                          const models = providerCatalog.getLlmModelsForProvider(nextProvider);
                          if (models.length > 0) setLlmModel(models[0].id);
                        }}
                        options={SUPPORTED_LLM_PROVIDERS.map((p) => ({ value: p.id, label: p.name }))}
                      />
                    </FormField>
                    <FormField label="Model">
                      <Select
                        value={llmModel}
                        onChange={(e) => setLlmModel(e.target.value)}
                        options={providerCatalog.getLlmModelsForProvider(llmProvider).map((m) => ({
                          value: m.id,
                          label: `${m.name}${m.description ? `, ${m.description}` : ''}`,
                        }))}
                      />
                    </FormField>
                  </div>

                  <RangeField
                    label="Temperature"
                    value={temperature}
                    display={String(temperature)}
                    min={0}
                    max={1}
                    step={0.05}
                    onChange={setTemperature}
                    scale={['0 follows the script', '1 more creative', '0.15 recommended']}
                  />
                  <RangeField
                    label="Maximum tokens per reply"
                    value={maxTokens}
                    display={`${maxTokens} tokens`}
                    min={50}
                    max={4000}
                    step={25}
                    onChange={(v) => setMaxTokens(Math.round(v))}
                  />
                  <p className="text-xs text-[#6E6556] -mt-2">
                    Around 300 keeps phone replies short so callers are not left waiting.
                  </p>

                  <div className="rounded-xl border border-[#E6DFD1] px-4">
                    <ToggleRow
                      label="Strict grounding and AI disclosure"
                      helper="Keeps answers to known facts and stops the agent presenting itself as a human."
                      checked={strictGuardrails}
                      onChange={setStrictGuardrails}
                    />
                  </div>
                </StudioGroup>

                <StudioGroup title="Transcriber">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField label="Speech-to-text provider">
                      <Select
                        value={sttProvider}
                        onChange={(e) => {
                          const next = e.target.value;
                          setSttProvider(next);
                          const models = providerCatalog.getSttModelsForProvider(next);
                          if (models.length > 0) setSttModel(models[0].id);
                        }}
                        options={SUPPORTED_STT_PROVIDERS.map((s) => ({ value: s.id, label: s.name }))}
                      />
                    </FormField>
                    <FormField label="Transcriber model">
                      <Select
                        value={sttModel}
                        onChange={(e) => setSttModel(e.target.value)}
                        options={providerCatalog.getSttModelsForProvider(sttProvider).map((m) => ({
                          value: m.id,
                          label: `${m.name}${m.description ? `, ${m.description}` : ''}`,
                        }))}
                      />
                    </FormField>
                  </div>
                </StudioGroup>

                <StudioGroup title="Voice pipeline" helper="Managed by the platform and not editable.">
                  <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                    {[
                      ['Audio format', 'WAV, PCM 16-bit'],
                      ['Streaming', 'On'],
                      ['Buffer size', '100 bytes'],
                      ['Latency mode', 'Optimised'],
                      ['Incremental delay', '900 ms'],
                      ['Welcome delay', '800 ms'],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-xs text-[#6E6556]">{k}</dt>
                        <dd className="text-[#17150F] tabular-nums">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </StudioGroup>
              </div>
            )}

            {/* ===================================================== */}
            {/* 8. TEST & DEPLOY                                       */}
            {/* ===================================================== */}
            {activeStep === 7 && (
              <div>
                <StudioSectionHeader
                  step={8}
                  title="Test and deploy"
                  helper="Review each section, sync the agent to voice engine, then place a real test call to your own phone."
                />

                <StudioGroup title="Readiness" first>
                  <ul className="border border-[#E6DFD1] rounded-xl divide-y divide-[#E6DFD1]">
                    {[
                      {
                        label: 'Basics and objective',
                        ok: Boolean(name.trim() && agentPurpose.trim()),
                        stepIdx: 0,
                        detail: name.trim()
                          ? `${name}, ${agentMode === 'INBOUND' ? 'inbound' : 'outbound'}`
                          : 'Agent name is missing',
                      },
                      {
                        label: 'Voice and language',
                        ok: Boolean(voiceId && primaryLanguage),
                        stepIdx: 1,
                        detail: `${selectedVoiceName}, ${languageLabel(primaryLanguage)}`,
                      },
                      {
                        label: 'Behaviour and prompt',
                        ok: Boolean(rawPrompt.trim() && welcomeMessage.trim() && hangupMessage.trim()),
                        stepIdx: 2,
                        detail: rawPrompt.trim()
                          ? `${wordCount} words, about ${estimatedTokens} tokens`
                          : 'Prompt is missing',
                      },
                      {
                        label: 'Knowledge',
                        ok: pronunciationList.length > 0 || associatedKnowledgeIds.length > 0,
                        stepIdx: 3,
                        detail: `${associatedKnowledgeIds.length} documents, ${pronunciationList.length} pronunciation rules`,
                      },
                      {
                        label: 'Calling and transfer',
                        ok: allowedDays.length > 0 && (!enableTransferTool || Boolean(transferDestination.trim())),
                        stepIdx: 4,
                        detail: `${callingHoursStart} to ${callingHoursEnd} IST${enableTransferTool ? ', transfer on' : ''}`,
                      },
                      {
                        label: 'Data extraction',
                        ok: extractions.length > 0,
                        stepIdx: 5,
                        detail: `${extractions.length} fields${webhookUrl ? ', webhook set' : ''}`,
                      },
                    ].map((item) => (
                      <li key={item.label} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {item.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-[#138A4B] shrink-0 mt-0.5" aria-label="Ready" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-[#B26A00] shrink-0 mt-0.5" aria-label="Needs attention" />
                          )}
                          <div className="min-w-0">
                            <div className="text-sm text-[#17150F]">{item.label}</div>
                            <div className="text-xs text-[#6E6556] truncate">{item.detail}</div>
                          </div>
                        </div>
                        <Button type="button" variant="ghost" size="sm" onClick={() => goToStep(item.stepIdx)}>
                          Edit
                        </Button>
                      </li>
                    ))}
                  </ul>
                </StudioGroup>

                <StudioGroup
                  title="Voice engine sync"
                  helper="Saving pushes the prompt, voice, model settings and call tools to voice engine, which places the calls."
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E6DFD1] p-4">
                    <div className="min-w-0 space-y-1">
                      <Badge variant={syncMeta.variant} dot size="sm">
                        {isEdit ? syncMeta.label : 'Not created yet'}
                      </Badge>
                      <p className="text-xs text-[#6E6556] font-mono truncate">
                        {bolnaAgentId ? `Voice engine agent ${bolnaAgentId}` : 'No voice engine agent id yet'}
                      </p>
                      {initialData?.sync_error && syncStatus !== 'SYNCED' && !saveWarning && (
                        <p className="text-xs text-[#8A5200]">
                          {isBolnaNotConfigured(initialData.sync_error)
                            ? 'Voice engine credentials are not configured for this workspace.'
                            : initialData.sync_error}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {agentId && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handlePullFromBolna}
                          disabled={pullingFromBolna || saving}
                          loading={pullingFromBolna}
                          leftIcon={!pullingFromBolna ? <RotateCw className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
                        >
                          Pull from voice engine
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => handleSave(true)}
                        loading={saving}
                        disabled={pullingFromBolna}
                        leftIcon={!saving ? <Save className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
                      >
                        Save and sync
                      </Button>
                    </div>
                  </div>
                </StudioGroup>

                <StudioGroup
                  title="Test call"
                  helper={
                    isEdit
                      ? 'Places a real call through voice engine to the number you enter. Standard call charges apply.'
                      : 'Save the agent first. Test calls unlock once it has an id.'
                  }
                >
                  {isEdit ? (
                    <form onSubmit={handleQuickTestCall} className="space-y-3">
                      <div className="flex flex-col sm:flex-row gap-3 items-start">
                        <div className="flex-1 w-full">
                          <IndiaPhoneInput
                            value={quickTestPhone}
                            onChange={(val) => setQuickTestPhone(val)}
                            required
                          />
                        </div>
                        <Button
                          type="submit"
                          variant="accent"
                          loading={quickTestCalling}
                          disabled={!quickTestPhone.trim()}
                          leftIcon={!quickTestCalling ? <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
                          className="shrink-0"
                        >
                          {quickTestCalling ? 'Dialling' : 'Place test call'}
                        </Button>
                      </div>

                      {quickTestError &&
                        (isBolnaNotConfigured(quickTestError) ? (
                          <Notice
                            tone="warning"
                            action={
                              <Link
                                href="/dashboard/settings/integrations"
                                className="text-sm font-medium text-[#E65C00] hover:text-[#C24D00] hover:underline underline-offset-2"
                              >
                                Open integrations
                              </Link>
                            }
                          >
                            <p className="font-medium">Calling isn&apos;t connected</p>
                            <p className="text-xs mt-0.5">
                              Voice engine credentials are not configured for this workspace, so no call was placed. Add a voice engine
                              API key, sync the agent, then try again.
                            </p>
                            <p className="text-[11px] mt-1 opacity-80 font-mono break-words">{quickTestError}</p>
                          </Notice>
                        ) : (
                          <Notice tone="error">{quickTestError}</Notice>
                        ))}

                      {quickTestResult && (
                        <Notice tone="success">
                          <p className="font-medium">Test call queued</p>
                          <p className="text-xs font-mono mt-0.5">
                            Execution {quickTestResult.callRecordId || quickTestResult.executionId || 'dispatched'}
                          </p>
                        </Notice>
                      )}
                    </form>
                  ) : (
                    <p className="text-sm text-[#6E6556]">
                      Use <span className="text-[#17150F] font-medium">Save and sync</span> below to create the agent.
                    </p>
                  )}
                </StudioGroup>
              </div>
            )}

            {/* Section pager */}
            <div className="mt-8 pt-5 border-t border-[#E6DFD1] flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={activeStep === 0}
                onClick={() => goToStep(Math.max(0, activeStep - 1))}
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                {activeStep > 0 ? steps[activeStep - 1].title : 'Previous'}
              </Button>
              {!isLastStep && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => goToStep(Math.min(steps.length - 1, activeStep + 1))}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  {steps[activeStep + 1].title}
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Sticky save bar */}
      <div className="sticky bottom-[84px] md:bottom-4 z-20 md:mr-44">
        <div className="ic-float bg-[#FFFDF8]/95 backdrop-blur-sm border border-[#E6DFD1] px-4 py-3 rounded-2xl shadow-[0_8px_24px_rgba(23,21,15,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0" aria-live="polite">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 ${hasUnsavedChanges ? 'bg-[#FF6A00]' : 'bg-[#00C853]'}`}
            />
            <span className="text-sm text-[#17150F]">
              {hasUnsavedChanges ? 'Unsaved changes' : isEdit ? 'All changes saved' : 'New agent, not saved yet'}
            </span>
            {isEdit && (
              <span className="hidden sm:inline text-xs text-[#6E6556] truncate">{syncMeta.label}</span>
            )}
          </div>
          <div className="flex items-center gap-2 justify-end flex-wrap">
            {agentId && activeStep !== 7 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handlePullFromBolna}
                disabled={pullingFromBolna || saving}
                loading={pullingFromBolna}
                title="Replace these settings with the agent's current configuration on voice engine"
              >
                Pull from voice engine
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSave(false)}
              disabled={saving || pullingFromBolna}
            >
              Save draft
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleSave(true)}
              loading={saving}
              disabled={pullingFromBolna}
              leftIcon={!saving ? <Save className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
            >
              {saving ? 'Saving' : 'Save and sync'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
