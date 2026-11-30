'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bot,
  Brain,
  Languages,
  PhoneCall,
  Settings2,
  Wrench,
  FileSpreadsheet,
  BookOpen,
  Save,
  RotateCw,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Calendar,
  PhoneForwarded,
  Volume2,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Cpu,
  Info,
  Play,
  Square,
  Lock,
  MessageSquare,
  Rocket,
  Briefcase,
  Globe2,
  UserCheck,
  Check,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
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
import {
  APPROVED_ELEVENLABS_VOICES,
  APPROVED_VOICE_LIST,
  FIXED_TTS_PROVIDER,
  FIXED_TTS_MODEL,
  resolveApprovedVoice,
} from '@/lib/services/voiceRegistry';
import {
  SUPPORTED_LANGUAGES,
  SUPPORTED_LLM_PROVIDERS,
  SUPPORTED_TTS_PROVIDERS,
  SUPPORTED_STT_PROVIDERS,
  SUPPORTED_TELEPHONY_PROVIDERS,
  getLlmModelsForProvider,
  getTtsModelsForProvider,
  getVoicesForProvider,
  getSttModelsForProvider,
} from '@/lib/services/providerCatalog';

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

const INDIC_LANGUAGE_OPTIONS = [
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'en-IN', label: 'Indian English' },
  { code: 'mr-IN', label: 'Marathi (मराठी)' },
  { code: 'ta-IN', label: 'Tamil (தமிழ்)' },
  { code: 'te-IN', label: 'Telugu (తెలుగు)' },
  { code: 'or-IN', label: 'Odia (ଓଡ଼ିଆ)' },
];

interface AgentStudioFormProps {
  initialData?: any;
  agentId?: string;
}

export function AgentStudioForm({ initialData, agentId }: AgentStudioFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isEdit = Boolean(agentId);

  // Active builder step (0 - 6)
  const [activeStep, setActiveStep] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const isInitialMount = useRef(true);

  const [showConfigPreview, setShowConfigPreview] = useState(false);
  const [previewingConfig, setPreviewingConfig] = useState(false);
  const [generatedPreviewData, setGeneratedPreviewData] = useState<any | null>(null);

  // -------------------------------------------------------------
  // STEP 1: IDENTITY & MODE
  // -------------------------------------------------------------
  const [name, setName] = useState(initialData?.name || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [agentType, setAgentType] = useState(initialData?.agent_type || 'sales');
  const [agentPurpose, setAgentPurpose] = useState(
    initialData?.objective ||
      initialData?.canonical_config?.agentPurpose ||
      'Lead Qualification & Appointment Booking'
  );
  const [agentMode, setAgentMode] = useState<'OUTBOUND' | 'INBOUND'>(
    initialData?.agent_mode || 'OUTBOUND'
  );
  const [isActive, setIsActive] = useState<boolean>(
    initialData?.is_active !== undefined ? Boolean(initialData.is_active) : true
  );

  // -------------------------------------------------------------
  // STEP 2: VOICE & LANGUAGE (Fixed ElevenLabs + Eleven Multilingual v2)
  // -------------------------------------------------------------
  const [primaryLanguage, setPrimaryLanguage] = useState(
    initialData?.primary_language || initialData?.canonical_config?.primaryLanguage || 'hi-IN'
  );
  const [supportedLanguages, setSupportedLanguages] = useState<string[]>(
    Array.isArray(initialData?.supported_languages)
      ? initialData.supported_languages
      : Array.isArray(initialData?.canonical_config?.supportedLanguages)
      ? initialData.canonical_config.supportedLanguages
      : ['hi-IN', 'en-IN']
  );
  const [voiceProvider, setVoiceProvider] = useState<string>(
    initialData?.voice_provider || initialData?.canonical_config?.voiceProvider || 'elevenlabs'
  );
  const [voiceModel, setVoiceModel] = useState<string>(
    initialData?.voice_model || initialData?.canonical_config?.voiceModel || 'eleven_multilingual_v2'
  );
  const [voiceId, setVoiceId] = useState(() => {
    const raw = initialData?.voice_id || initialData?.canonical_config?.voiceId;
    return raw ? resolveApprovedVoice(raw).id : 'zara';
  });
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [speakingRate, setSpeakingRate] = useState(initialData?.canonical_config?.speakingRate || 1.0);
  const [sttProvider, setSttProvider] = useState<string>(
    initialData?.stt_provider || initialData?.canonical_config?.sttProvider || 'deepgram'
  );
  const [sttModel, setSttModel] = useState<string>(
    initialData?.stt_model || initialData?.canonical_config?.sttModel || 'nova-3'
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
      'नमस्ते जी! India Calling में आपका स्वागत है। मैं आपकी क्या सहायता कर सकती हूँ?'
  );
  const [welcomeMessage, setWelcomeMessage] = useState(
    initialData?.outbound_welcome_message ||
      initialData?.welcome_message ||
      initialData?.canonical_config?.outboundWelcomeMessage ||
      initialData?.canonical_config?.welcomeMessage ||
      'नमस्ते जी! मैं Monica बोल रही हूँ, Alaska City से।'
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
    initialData?.temperature ?? initialData?.canonical_config?.temperature ?? 0.15
  );
  const [maxTokens, setMaxTokens] = useState(
    initialData?.maxTokens ?? initialData?.canonical_config?.maxTokens ?? 300
  );
  const [strictGuardrails, setStrictGuardrails] = useState(true);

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
    initialData?.extraction_schema ||
      initialData?.canonical_config?.extractions || [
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

  // Track unsaved changes after initial render
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    setHasUnsavedChanges(true);
  }, [
    name,
    description,
    agentType,
    agentPurpose,
    agentMode,
    isActive,
    rawPrompt,
    welcomeMessage,
    inboundWelcomeMessage,
    hangupMessage,
    unresponsiveCheckMessage,
    primaryLanguage,
    supportedLanguages,
    voiceId,
    speakingRate,
    sttLanguage,
    endpointingDelayMs,
    temperature,
    maxTokens,
    callingHoursStart,
    callingHoursEnd,
    allowedDays,
    telephonyProvider,
    voicemailDetection,
    interruptionSensitivity,
    silenceTimeout,
    maxCallDuration,
    noiseCancellation,
    enableTransferTool,
    transferDestType,
    transferDestination,
    transferPrompt,
    transferPreToolMessage,
    enableAppointmentTool,
    calendarWorkingHoursStart,
    calendarWorkingHoursEnd,
    extractions,
    pronunciationList,
    associatedKnowledgeIds,
    webhookUrl,
    webhookSecret,
  ]);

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
      setVoiceId(resolveApprovedVoice(config.voiceId).id);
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
    toast.success('AI-generated configuration applied across all builder steps!');
  };

  const steps = [
    {
      id: 0,
      title: 'Identity & Mode',
      subtitle: 'Name, objective & direction',
      icon: Bot,
      isComplete: Boolean(name.trim() && agentPurpose.trim()),
    },
    {
      id: 1,
      title: 'Voice & Language',
      subtitle: 'ElevenLabs persona & turn speed',
      icon: Languages,
      isComplete: Boolean(primaryLanguage && voiceId),
    },
    {
      id: 2,
      title: 'Master Prompt & Templates',
      subtitle: 'AI prompt builder & system canvas',
      icon: Sparkles,
      isComplete: Boolean(rawPrompt.trim()),
    },
    {
      id: 3,
      title: 'Greetings & Closing',
      subtitle: 'Inbound, outbound & hangup lines',
      icon: MessageSquare,
      isComplete: Boolean(welcomeMessage.trim() && inboundWelcomeMessage.trim() && hangupMessage.trim()),
    },
    {
      id: 4,
      title: 'Knowledge & Pronunciation',
      subtitle: 'RAG docs & Indic dictionary',
      icon: BookOpen,
      isComplete: pronunciationList.length > 0 || associatedKnowledgeIds.length > 0,
    },
    {
      id: 5,
      title: 'Conversation & Calling Rules',
      subtitle: 'LLM, TRAI hours, transfer & schema',
      icon: Settings2,
      isComplete: allowedDays.length > 0 && (!enableTransferTool || Boolean(transferDestination.trim())),
    },
    {
      id: 6,
      title: 'Test & Deploy Summary',
      subtitle: 'Checklist, sync & test call',
      icon: Rocket,
      isComplete: Boolean(name.trim() && rawPrompt.trim() && initialData?.sync_status === 'SYNCED'),
    },
  ];

  // Reverse Sync (Pull from Bolna) Handler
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
        throw new Error(data.error || data.message || 'Failed to sync from Bolna Cloud');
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

      toast.success('Successfully synchronized latest configuration from Bolna Cloud!');
      setSaveSuccess('Agent configuration refreshed from Bolna Cloud.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to sync from Bolna');
      setSaveError(err.message || 'Failed to sync from Bolna');
    } finally {
      setPullingFromBolna(false);
    }
  };

  // Save Agent Handler
  const handleSave = async (shouldSync = false) => {
    if (!name.trim()) {
      setSaveError('Please enter an Agent Name');
      setActiveStep(0);
      toast.error('Agent Name is required');
      return;
    }
    if (!rawPrompt.trim()) {
      setSaveError('Please enter a Master Prompt');
      setActiveStep(2);
      toast.error('Master Prompt is required');
      return;
    }

    try {
      setSaving(true);
      setSaveError(null);
      setSaveSuccess(null);

      if (enableTransferTool) {
        const cleanDest = transferDestination.trim();
        if (!cleanDest) {
          setSaveError('Transfer destination is required when Transfer Call is enabled');
          setActiveStep(5);
          toast.error('Transfer destination is required');
          setSaving(false);
          return;
        }
        if (transferDestType === 'PHONE') {
          if (!/^\+[1-9]\d{6,14}$/.test(cleanDest)) {
            setSaveError('Destination phone number must be in E.164 format (e.g. +91XXXXXXXXXX)');
            setActiveStep(5);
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
            setActiveStep(5);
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

      const approvedVoice = resolveApprovedVoice(voiceId);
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
        throw new Error(data.error || 'Failed to save agent configuration');
      }

      setHasUnsavedChanges(false);
      setSaveSuccess(
        shouldSync
          ? 'Agent successfully saved and synchronized with Voice AI Cloud!'
          : 'Agent configuration draft saved successfully.'
      );
      toast.success(shouldSync ? 'Agent Saved & Synchronized!' : 'Agent Draft Saved!');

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
      if (!res.ok) throw new Error(data.error || 'Test call failed to initiate');
      setQuickTestResult(data);
      toast.success('Test call queued successfully!');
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
  const selectedVoiceObj = resolveApprovedVoice(voiceId);

  return (
    <div className="space-y-5 pb-20">
      {/* ========================================================= */}
      {/* STICKY TOP STUDIO HEADER BAR                              */}
      {/* ========================================================= */}
      <div className="sticky top-2 z-20 bg-white/95 backdrop-blur-sm border border-[#E4E4E7] p-4 rounded-2xl shadow-[0_2px_10px_rgba(24,24,27,0.06)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/agents"
            className="p-2 rounded-xl bg-[#F4F4F5] hover:bg-[#E4E4E7]/70 text-[#18181B] border border-[#E4E4E7] transition-colors shrink-0"
            title="Back to Agents"
            aria-label="Back to Agents"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                placeholder="Agent Name (e.g. Monica)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                aria-label="Agent Name"
                className="bg-transparent border-b border-transparent hover:border-[#E4E4E7] focus:border-[#EA580C] text-base sm:text-lg font-semibold text-[#18181B] focus:outline-none px-1 py-0.5 truncate max-w-[240px] sm:max-w-sm transition-colors"
              />
              <Badge variant="neutral" size="sm" className="uppercase">
                {agentMode}
              </Badge>
              <Badge variant={isActive ? 'success' : 'neutral'} dot size="sm">
                {isActive ? 'Active' : 'Paused'}
              </Badge>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#71717A] mt-0.5 px-1 flex-wrap">
              <span className="font-mono">
                Gateway: {initialData?.bolna_agent_id || 'Sync Pending'}
              </span>
              <span>&bull;</span>
              <span
                className={`font-semibold ${
                  initialData?.sync_status === 'SYNCED' ? 'text-[#15803D]' : 'text-[#B45309]'
                }`}
              >
                {initialData?.sync_status || 'DRAFT'}
              </span>
              <span>&bull;</span>
              <span>
                Step {activeStep + 1} of {steps.length}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-auto flex-wrap">
          <Badge variant={hasUnsavedChanges ? 'warning' : 'success'} dot size="sm">
            {hasUnsavedChanges ? 'Unsaved changes' : 'All saved'}
          </Badge>

          {agentId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePullFromBolna}
              disabled={pullingFromBolna || saving}
              loading={pullingFromBolna}
              leftIcon={<RotateCw className={`w-3.5 h-3.5 ${pullingFromBolna ? 'animate-spin text-[#EA580C]' : ''}`} />}
              title="Pull and synchronize the latest configuration from Bolna Cloud"
            >
              {pullingFromBolna ? 'Syncing...' : 'Sync from Bolna'}
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleSave(false)}
            disabled={saving || pullingFromBolna}
          >
            Save Draft
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => handleSave(true)}
            loading={saving}
            disabled={pullingFromBolna}
            leftIcon={!saving ? <Save className="w-3.5 h-3.5" /> : undefined}
          >
            {saving ? 'Synchronizing...' : 'Save & Sync'}
          </Button>
        </div>
      </div>

      {/* Notifications */}
      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs flex items-center gap-2.5" role="status">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
          <span>{saveSuccess}</span>
        </div>
      )}
      {saveError && (
        <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2.5" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
          <span>{saveError}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* MOBILE HORIZONTAL STEPPER                                 */}
      {/* ========================================================= */}
      <div className="lg:hidden overflow-x-auto no-scrollbar pb-1">
        <div className="flex items-center gap-1.5 min-w-max">
          {steps.map((step) => {
            const Icon = step.icon;
            const isSelected = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStep(step.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap border ${
                  isSelected
                    ? 'bg-[#18181B] text-white border-[#18181B] shadow-xs'
                    : 'bg-white text-[#71717A] border-[#E4E4E7] hover:text-[#18181B]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md text-[11px] font-mono font-semibold flex items-center justify-center ${
                    isSelected
                      ? 'bg-[#EA580C] text-white'
                      : step.isComplete
                      ? 'bg-[#F0FDF4] text-[#16A34A]'
                      : 'bg-[#F4F4F5] text-[#71717A]'
                  }`}
                >
                  {step.id + 1}
                </span>
                <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-[#EA580C]' : ''}`} />
                <span>{step.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================= */}
      {/* MAIN BUILDER WORKSPACE: LEFT RAIL + CONTENT PANEL         */}
      {/* ========================================================= */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Left-Rail Vertical Steps */}
        <aside className="hidden lg:flex lg:flex-col w-72 shrink-0 sticky top-24 space-y-3">
          <Card padding="sm" className="space-y-1.5">
            <div className="px-2.5 py-2 border-b border-[#E4E4E7] mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#18181B]">Builder Steps</span>
              <Badge variant="orange" size="sm">
                {completedCount}/{steps.length} Ready
              </Badge>
            </div>

            {steps.map((step) => {
              const Icon = step.icon;
              const isSelected = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id)}
                  className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-3 border ${
                    isSelected
                      ? 'bg-[#18181B] text-white border-[#18181B] shadow-xs'
                      : 'bg-transparent border-transparent hover:bg-[#F4F4F5] text-[#18181B]'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-mono font-semibold ${
                      isSelected
                        ? 'bg-[#EA580C] text-white'
                        : step.isComplete
                        ? 'bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]'
                        : 'bg-[#F4F4F5] text-[#71717A] border border-[#E4E4E7]'
                    }`}
                  >
                    {step.isComplete && !isSelected ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      step.id + 1
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-[#EA580C]' : 'text-[#71717A]'
                        }`}
                      />
                      <span className="text-xs font-semibold truncate">{step.title}</span>
                    </div>
                    <p
                      className={`text-[11px] truncate mt-0.5 ${
                        isSelected ? 'text-[#A1A1AA]' : 'text-[#71717A]'
                      }`}
                    >
                      {step.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </Card>

          {/* Compact Live Summary Rail Card */}
          <Card padding="sm" className="bg-[#18181B] text-white border-[#27272A] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Active Engine Profile
              </span>
              <Badge variant="orange" size="sm">{agentMode}</Badge>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Voice</span>
                <span className="font-medium text-white">{selectedVoiceObj.displayName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Language</span>
                <span className="font-mono text-white">{primaryLanguage}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">LLM</span>
                <span className="font-mono text-[11px] text-white">{llmModel || 'gpt-4o-mini'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A1A1AA]">Extractions</span>
                <span className="font-mono text-white">{extractions.length} fields</span>
              </div>
            </div>
          </Card>
        </aside>

        {/* Main Step Content Card */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          <Card padding="lg">
            {/* ===================================================== */}
            {/* STEP 1: IDENTITY & MODE                               */}
            {/* ===================================================== */}
            {activeStep === 0 && (
              <div className="space-y-6">
                <div className="border-b border-[#E4E4E7] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#18181B] flex items-center gap-2">
                      <Bot className="w-4 h-4 text-[#EA580C]" />
                      Step 1 — Identity &amp; Operational Mode
                    </h2>
                    <p className="text-xs text-[#71717A] mt-0.5">
                      Define your agent&apos;s persona name, business objective, calling direction, and live status.
                    </p>
                  </div>

                  {/* Mode Selector */}
                  <div className="flex items-center gap-1 bg-[#F4F4F5] p-1 rounded-xl border border-[#E4E4E7] text-xs font-semibold shrink-0">
                    <button
                      type="button"
                      onClick={() => setAgentMode('OUTBOUND')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        agentMode === 'OUTBOUND'
                          ? 'bg-[#EA580C] text-white shadow-xs'
                          : 'text-[#71717A] hover:text-[#18181B]'
                      }`}
                    >
                      Outbound Calling
                    </button>
                    <button
                      type="button"
                      onClick={() => setAgentMode('INBOUND')}
                      className={`px-3 py-1.5 rounded-lg transition-all ${
                        agentMode === 'INBOUND'
                          ? 'bg-[#EA580C] text-white shadow-xs'
                          : 'text-[#71717A] hover:text-[#18181B]'
                      }`}
                    >
                      Inbound Reception
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Agent Display Name" required>
                    <Input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Monica — Real Estate Advisor"
                    />
                  </FormField>

                  <FormField label="Agent Type">
                    <Select
                      value={agentType}
                      onChange={(e) => setAgentType(e.target.value)}
                      options={[
                        { value: 'sales', label: 'Sales & Lead Qualification' },
                        { value: 'support', label: 'Customer Support & Helpline' },
                        { value: 'appointment', label: 'Appointment & Site Visit Booking' },
                        { value: 'feedback', label: 'Survey & Feedback Collection' },
                        { value: 'collections', label: 'Payment Reminders & Follow-up' },
                        { value: 'general', label: 'General Voice Assistant' },
                      ]}
                    />
                  </FormField>
                </div>

                <FormField
                  label="Primary Business Objective"
                  required
                  hint="Summarizes what success looks like on every call."
                >
                  <Input
                    type="text"
                    value={agentPurpose}
                    onChange={(e) => setAgentPurpose(e.target.value)}
                    placeholder="e.g. Lead Qualification & Appointment Booking"
                  />
                </FormField>

                <FormField label="Description">
                  <Textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the agent's role, target audience, and handoff responsibilities for your team..."
                  />
                </FormField>

                {/* Active Toggle */}
                <div className="flex items-center justify-between p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                  <div>
                    <div className="text-xs font-semibold text-[#18181B]">Agent Active Status</div>
                    <div className="text-[11px] text-[#71717A] mt-0.5">
                      Enable or pause this agent from accepting new campaign dispatches or inbound routing.
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-4 h-4 accent-[#EA580C] rounded"
                    />
                    <Badge variant={isActive ? 'success' : 'neutral'} size="sm">
                      {isActive ? 'Active' : 'Paused'}
                    </Badge>
                  </label>
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* STEP 2: VOICE & LANGUAGE                              */}
            {/* ===================================================== */}
            {activeStep === 1 && (
              <div className="space-y-6">
                <div className="border-b border-[#E4E4E7] pb-4">
                  <h2 className="text-base font-semibold text-[#18181B] flex items-center gap-2">
                    <Languages className="w-4 h-4 text-[#EA580C]" />
                    Step 2 — Voice Persona &amp; Indic Languages
                  </h2>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Configure primary and supported Indic languages, audition approved ElevenLabs voices, and tune speech &amp; turn cadence.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <FormField
                    label="Primary Language"
                    hint="Full Indic & Global languages supported on Bolna."
                  >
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
                        label: `${lang.name} (${lang.nativeName}) • ${lang.region === 'India' ? 'Indic' : 'Global'}`,
                      }))}
                    />
                  </FormField>

                  <FormField
                    label="TTS Synthesizer Provider"
                    hint="Voice synthesis provider on Bolna."
                  >
                    <Select
                      value={voiceProvider}
                      onChange={(e) => {
                        const nextProvider = e.target.value;
                        setVoiceProvider(nextProvider);
                        const models = getTtsModelsForProvider(nextProvider);
                        if (models.length > 0) setVoiceModel(models[0].id);
                        const voices = getVoicesForProvider(nextProvider);
                        if (voices.length > 0) setVoiceId(voices[0].id);
                      }}
                      options={SUPPORTED_TTS_PROVIDERS.map((p) => ({
                        value: p.id,
                        label: p.description ? `${p.name} — ${p.description}` : p.name,
                      }))}
                    />
                  </FormField>

                  <FormField
                    label="TTS Model"
                    hint="Voice model deployment."
                  >
                    <Select
                      value={voiceModel}
                      onChange={(e) => setVoiceModel(e.target.value)}
                      options={getTtsModelsForProvider(voiceProvider).map((m) => ({
                        value: m.id,
                        label: m.name,
                      }))}
                    />
                  </FormField>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-medium text-[#18181B]">Voice Persona</span>
                      {voiceProvider === 'elevenlabs' && (
                        <button
                          type="button"
                          onClick={() => {
                            const v = resolveApprovedVoice(voiceId);
                            toggleAudioPreview(v.previewAudioUrl, v.id);
                          }}
                          className="text-[11px] font-semibold text-[#EA580C] hover:text-[#C2410C] flex items-center gap-1 bg-[#FFF7ED] px-2 py-0.5 rounded-md border border-[#FED7AA]"
                        >
                          {playingVoiceId === voiceId ? (
                            <>
                              <Square className="w-3 h-3 fill-current" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 fill-current" />
                              <span>Preview</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <Select
                      value={voiceId}
                      onChange={(e) => {
                        setVoiceId(e.target.value);
                        if (audioRef.current) {
                          audioRef.current.pause();
                          setPlayingVoiceId(null);
                        }
                      }}
                      options={getVoicesForProvider(voiceProvider).map((v) => ({
                        value: v.id,
                        label: `${v.name}${v.gender ? ` (${v.gender})` : ''}${v.language ? ` • ${v.language}` : ''}`,
                      }))}
                    />
                  </div>
                </div>

                {/* Supported Indic Languages Multi-select */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#18181B]">
                    Supported Indic Languages (Multilingual Code-Switching)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {INDIC_LANGUAGE_OPTIONS.map((lang) => {
                      const isSelected = supportedLanguages.includes(lang.code);
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            if (isSelected && supportedLanguages.length > 1) {
                              setSupportedLanguages((prev) => prev.filter((c) => c !== lang.code));
                            } else if (!isSelected) {
                              setSupportedLanguages((prev) => [...prev, lang.code]);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                            isSelected
                              ? 'bg-[#FFF7ED] border-[#EA580C] text-[#C2410C]'
                              : 'bg-[#F4F4F5] border-[#E4E4E7] text-[#71717A] hover:text-[#18181B]'
                          }`}
                        >
                          {lang.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4 Approved Voice Audition Cards */}
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#18181B]">
                    Approved ElevenLabs Multilingual Voices (Select or Audition)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {APPROVED_VOICE_LIST.map((v) => {
                      const isSelected = voiceId === v.id;
                      const isAudioPlaying = playingVoiceId === v.id;
                      return (
                        <div
                          key={v.id}
                          onClick={() => setVoiceId(v.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setVoiceId(v.id);
                            }
                          }}
                          className={`cursor-pointer p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-[#EA580C] bg-[#FFF7ED] ring-1 ring-[#EA580C]'
                              : 'border-[#E4E4E7] bg-[#F4F4F5]/70 hover:bg-white hover:border-[#D4D4D8]'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected ? 'border-[#EA580C] bg-[#EA580C]' : 'border-[#A1A1AA] bg-white'
                              }`}
                            >
                              {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-[#18181B]">{v.displayName}</span>
                                <Badge variant={v.gender === 'female' ? 'error' : 'info'} size="sm">
                                  {v.gender === 'female' ? 'Female' : 'Male'}
                                </Badge>
                              </div>
                              <p className="text-[11px] text-[#71717A] mt-0.5">{v.description}</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleAudioPreview(v.previewAudioUrl, v.id);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-all shrink-0 ${
                              isAudioPlaying
                                ? 'bg-[#EA580C] text-white border-[#EA580C]'
                                : 'bg-white text-[#18181B] border-[#E4E4E7] hover:border-[#EA580C] hover:text-[#EA580C]'
                            }`}
                          >
                            {isAudioPlaying ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                <span className="text-[11px] font-semibold">Stop</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3 fill-current" />
                                <span className="text-[11px] font-semibold">Sample</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Speech & Turn Settings */}
                <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-4">
                  <div className="text-xs font-semibold text-[#18181B]">Speech &amp; Turn Settings</div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-[#18181B]">Speech Speed Rate</span>
                      <span className="font-mono text-[#EA580C] font-semibold">{speakingRate}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.8"
                      max="1.3"
                      step="0.05"
                      value={speakingRate}
                      onChange={(e) => setSpeakingRate(parseFloat(e.target.value))}
                      className="w-full accent-[#EA580C]"
                    />
                    <div className="flex justify-between text-[10px] text-[#71717A] mt-1">
                      <span>0.8x (Unhurried, Polite)</span>
                      <span>1.0x (Standard)</span>
                      <span>1.3x (Fast Paced)</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      label="STT Recognition Language (Deepgram Nova-3)"
                      hint="Matches caller accent for low-latency ASR."
                    >
                      <Select
                        value={sttLanguage}
                        onChange={(e) => setSttLanguage(e.target.value)}
                        options={[
                          { value: 'hi', label: 'Hindi / Hinglish (hi)' },
                          { value: 'en', label: 'Indian English (en)' },
                          { value: 'mr', label: 'Marathi (mr)' },
                          { value: 'ta', label: 'Tamil (ta)' },
                          { value: 'te', label: 'Telugu (te)' },
                          { value: 'multi', label: 'Multilingual Auto-Detect' },
                        ]}
                      />
                    </FormField>

                    <FormField
                      label="Endpointing Speech Pause (ms)"
                      hint="Recommended: 250ms – 500ms for natural Indian cadence."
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
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* STEP 3: MASTER PROMPT & TEMPLATES                     */}
            {/* ===================================================== */}
            {activeStep === 2 && (
              <div className="space-y-6">
                <div className="border-b border-[#E4E4E7] pb-4">
                  <h2 className="text-base font-semibold text-[#18181B] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#EA580C]" />
                    Step 3 — Master Prompt &amp; Templates
                  </h2>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Use the AI Prompt Builder to auto-extract a full configuration, start from an industry preset, or refine your system prompt directly.
                  </p>
                </div>

                {/* Integrated SinglePromptBuilder */}
                <SinglePromptBuilder
                  initialPrompt={rawPrompt}
                  agentMode={agentMode}
                  isEdit={isEdit}
                  onApplyConfig={handleApplyGeneratedConfig}
                />

                {/* Starter Presets */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#18181B]">
                    Quick Starter Presets (Click to Load into Canvas)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {PROMPT_TEMPLATES.map((tmpl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setRawPrompt(tmpl.prompt);
                          toast.info(`Loaded "${tmpl.title}" template`);
                        }}
                        className="p-3 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5]/70 hover:border-[#EA580C] hover:bg-[#FFF7ED] text-left transition-all"
                      >
                        <span className="text-[10px] font-bold text-[#EA580C] block uppercase tracking-wider">
                          {tmpl.badge}
                        </span>
                        <span className="text-xs font-semibold text-[#18181B] line-clamp-1 mt-0.5 block">
                          {tmpl.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Master System Prompt Editor */}
                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <label htmlFor="master-system-prompt" className="text-xs font-semibold text-[#18181B]">
                        Master System Prompt / Canvas (Behavior, Rules &amp; Knowledge)
                      </label>
                      <p className="text-[11px] text-[#71717A]">
                        Full multiline behavior, objections, instructions and compliance canvas. Preserves markdown formatting.
                      </p>
                    </div>
                    <div className="text-[11px] font-mono text-[#71717A] flex items-center gap-2 shrink-0">
                      <span>{charCount} chars</span>
                      <span>&bull;</span>
                      <span>{wordCount} words</span>
                      <span>&bull;</span>
                      <span>~{estimatedTokens} tokens</span>
                    </div>
                  </div>

                  <Textarea
                    id="master-system-prompt"
                    rows={12}
                    value={rawPrompt}
                    onChange={(e) => setRawPrompt(e.target.value)}
                    placeholder="You are Monica, calling from Alaska City team in a calm, soothing voice..."
                    className="font-mono text-xs bg-[#F4F4F5]/70 focus:bg-white leading-relaxed"
                  />

                  {/* Variable Hints */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717A]">
                    <span className="font-medium text-[#18181B]">Variable hints:</span>
                    {['{{customer_name}}', '{{phone}}', '{{company_name}}', '{{appointment_date}}'].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setRawPrompt((prev: string) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${v}`)}
                        className="px-2 py-0.5 rounded-md bg-[#F4F4F5] hover:bg-[#FFF7ED] border border-[#E4E4E7] hover:border-[#FED7AA] font-mono text-[10px] text-[#18181B] transition-colors"
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Master Prompt Guidelines + Engine Preview */}
                <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-[#18181B] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                      What to include in your Master Prompt
                    </h4>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handlePreviewPromptConfig}
                      loading={previewingConfig}
                      leftIcon={!previewingConfig ? <Info className="w-3.5 h-3.5 text-[#EA580C]" /> : undefined}
                    >
                      Preview Parsed Engine Config
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#52525B]">
                    <div className="p-2 rounded-lg bg-white border border-[#E4E4E7]">1. Agent identity &amp; role</div>
                    <div className="p-2 rounded-lg bg-white border border-[#E4E4E7]">2. Inbound &amp; outbound opening</div>
                    <div className="p-2 rounded-lg bg-white border border-[#E4E4E7]">3. Conversation objectives</div>
                    <div className="p-2 rounded-lg bg-white border border-[#E4E4E7]">4. Natural pacing &amp; tone</div>
                    <div className="p-2 rounded-lg bg-white border border-[#E4E4E7]">5. Indic pronunciations</div>
                    <div className="p-2 rounded-lg bg-white border border-[#E4E4E7]">6. Objection handling</div>
                    <div className="p-2 rounded-lg bg-white border border-[#E4E4E7]">7. Human handoff dialogue</div>
                    <div className="p-2 rounded-lg bg-white border border-[#E4E4E7]">8. AI identity disclosure</div>
                  </div>
                </div>

                {showConfigPreview && generatedPreviewData && (
                  <div className="p-4 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-[#18181B] flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#EA580C]" />
                        Engine Parsing Preview
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowConfigPreview(false)}
                        className="text-xs text-[#71717A] hover:text-[#18181B]"
                      >
                        Close Preview
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 bg-white rounded-xl border border-[#E4E4E7]">
                        <span className="text-[10px] text-[#71717A] block uppercase font-bold">Identified Name</span>
                        <span className="font-semibold text-[#18181B]">
                          {generatedPreviewData.name || generatedPreviewData.persona?.name || 'Monica'}
                        </span>
                      </div>
                      <div className="p-3 bg-white rounded-xl border border-[#E4E4E7]">
                        <span className="text-[10px] text-[#71717A] block uppercase font-bold">Outbound Greeting</span>
                        <span className="text-[#18181B] truncate block">
                          {generatedPreviewData.outboundWelcomeMessage || generatedPreviewData.greetings?.outboundWelcome || 'Namaste'}
                        </span>
                      </div>
                      <div className="p-3 bg-white rounded-xl border border-[#E4E4E7]">
                        <span className="text-[10px] text-[#71717A] block uppercase font-bold">Objective</span>
                        <span className="font-semibold text-[#18181B] line-clamp-1">
                          {generatedPreviewData.objective || generatedPreviewData.businessContext?.productName || 'Site Visit'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===================================================== */}
            {/* STEP 4: GREETINGS & CLOSING                           */}
            {/* ===================================================== */}
            {activeStep === 3 && (
              <div className="space-y-6">
                <div className="border-b border-[#E4E4E7] pb-4">
                  <h2 className="text-base font-semibold text-[#18181B] flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#EA580C]" />
                    Step 4 — Greetings &amp; Closing Messages
                  </h2>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Configure independent spoken openings for inbound vs outbound calls, plus closing and silence check-in fallbacks.
                  </p>
                </div>

                {/* Outbound Welcome */}
                <div className="p-4 rounded-xl bg-[#FFFBEB]/60 border border-[#FDE68A] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label htmlFor="outbound-welcome" className="text-xs font-semibold text-[#18181B]">
                        Outbound Calling Greeting (Spoken upon Outbound Connect)
                      </label>
                      <p className="text-[11px] text-[#71717A] mt-0.5">
                        Passed directly to the voice welcome engine without merging into the system prompt.
                      </p>
                    </div>
                    <Badge variant="warning" size="sm">OUTBOUND</Badge>
                  </div>
                  <Textarea
                    id="outbound-welcome"
                    rows={2}
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    placeholder="नमस्ते जी! मैं Monica बोल रही हूँ, Alaska City से। क्या मेरी बात श्रीमान से हो रही है?"
                  />
                </div>

                {/* Inbound Welcome */}
                <div className="p-4 rounded-xl bg-[#EFF6FF]/60 border border-[#BFDBFE] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label htmlFor="inbound-welcome" className="text-xs font-semibold text-[#18181B]">
                        Inbound Spoken Welcome (Incoming Helpline Greeting)
                      </label>
                      <p className="text-[11px] text-[#71717A] mt-0.5">
                        Spoken immediately when a customer dials your inbound number.
                      </p>
                    </div>
                    <Badge variant="info" size="sm">INBOUND</Badge>
                  </div>
                  <Textarea
                    id="inbound-welcome"
                    rows={2}
                    value={inboundWelcomeMessage}
                    onChange={(e) => setInboundWelcomeMessage(e.target.value)}
                    placeholder="नमस्ते जी! India Calling में आपका स्वागत है। मैं आपकी क्या सहायता कर सकती हूँ?"
                  />
                </div>

                {/* Hangup / Closing Message */}
                <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label htmlFor="hangup-message" className="text-xs font-semibold text-[#18181B]">
                        Closing &amp; Hangup Message (Final Spoken Message)
                      </label>
                      <p className="text-[11px] text-[#71717A] mt-0.5">
                        Spoken once aloud before executing call disconnection.
                      </p>
                    </div>
                    <Badge variant="success" size="sm">Separate Field</Badge>
                  </div>
                  <Textarea
                    id="hangup-message"
                    rows={2}
                    value={hangupMessage}
                    onChange={(e) => setHangupMessage(e.target.value)}
                    placeholder="धन्यवाद जी, आपका दिन शुभ रहे।"
                  />
                </div>

                {/* Fallback / Unresponsive Check-in */}
                <FormField
                  label="Silence / Unresponsive Check-in Fallback"
                  hint="Spoken when caller remains silent beyond the configured silence timeout."
                >
                  <Input
                    type="text"
                    value={unresponsiveCheckMessage}
                    onChange={(e) => setUnresponsiveCheckMessage(e.target.value)}
                    placeholder="जी, क्या आप मुझे सुन पा रहे हैं?"
                  />
                </FormField>
              </div>
            )}

            {/* ===================================================== */}
            {/* STEP 5: KNOWLEDGE & PRONUNCIATION                     */}
            {/* ===================================================== */}
            {activeStep === 4 && (
              <div className="space-y-6">
                <div className="border-b border-[#E4E4E7] pb-4">
                  <h2 className="text-base font-semibold text-[#18181B] flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#EA580C]" />
                    Step 5 — Knowledge Grounding &amp; Indian Pronunciation
                  </h2>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Attach verified RAG documents or URLs and customize phonetic rules for Indian cities, currency, and brand terms.
                  </p>
                </div>

                {/* Ingest new URL */}
                <form onSubmit={handleAddKnowledgeUrl} className="flex flex-col sm:flex-row gap-2">
                  <Input
                    type="url"
                    placeholder="https://yourcompany.com/faqs or project brochure URL..."
                    value={newUrlInput}
                    onChange={(e) => setNewUrlInput(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    loading={addingSource}
                    disabled={!newUrlInput.trim()}
                    leftIcon={!addingSource ? <Plus className="w-3.5 h-3.5" /> : undefined}
                  >
                    {addingSource ? 'Ingesting...' : 'Add Knowledge URL'}
                  </Button>
                </form>

                {/* Attached Knowledge Sources */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#18181B]">
                      Linked Knowledge Base Documents ({associatedKnowledgeIds.length} selected)
                    </h3>
                    <Link href="/dashboard/knowledge" className="text-xs font-medium text-[#EA580C] hover:underline">
                      Manage Full Knowledge Base &rarr;
                    </Link>
                  </div>

                  {loadingKnowledge ? (
                    <div className="p-6 text-center text-xs text-[#71717A]">Loading knowledge library...</div>
                  ) : knowledgeSources.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-[#E4E4E7] rounded-xl bg-[#F4F4F5] text-xs text-[#71717A]">
                      No knowledge documents uploaded yet. Add a public URL above or upload PDFs from the Knowledge Base page.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {knowledgeSources.map((doc: any) => {
                        const isAttached = associatedKnowledgeIds.includes(doc.id);
                        const chunks = doc.chunk_count ?? doc.chunks_count ?? doc.metadata?.chunkCount ?? 0;
                        const sType = doc.metadata?.sourceType || doc.source_type || 'document';
                        return (
                          <div
                            key={doc.id}
                            onClick={() => {
                              setAssociatedKnowledgeIds((prev) =>
                                isAttached ? prev.filter((id) => id !== doc.id) : [...prev, doc.id]
                              );
                            }}
                            className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between gap-3 transition-all ${
                              isAttached
                                ? 'bg-[#FFF7ED] border-[#FED7AA] text-[#18181B]'
                                : 'bg-[#F4F4F5]/70 border-[#E4E4E7] text-[#71717A] hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={isAttached}
                                onChange={() => {}}
                                className="w-4 h-4 accent-[#EA580C] rounded shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#18181B] truncate">
                                  {doc.title || doc.name || 'Document'}
                                </div>
                                <div className="text-[11px] text-[#71717A]">
                                  {String(sType).toUpperCase()} &bull; Status: {doc.status || 'INDEXED'}
                                </div>
                              </div>
                            </div>
                            <Badge variant="neutral" size="sm" className="shrink-0">
                              {chunks} chunks
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Indic Pronunciation Dictionary */}
                <div className="pt-4 border-t border-[#E4E4E7] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#18181B] flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-[#EA580C]" />
                        Custom Indian Pronunciation Dictionary
                      </h3>
                      <p className="text-[11px] text-[#71717A] mt-0.5">
                        Phonetic replacement rules for Indian cities, currency (&ldquo;₹45 Lakh&rdquo;), and local project names.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPronunciationList([...pronunciationList, { term: '', phonetic: '' }])}
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                    >
                      Add Rule
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {pronunciationList.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] flex items-center gap-2"
                      >
                        <Input
                          type="text"
                          placeholder="Word (e.g. Indore)"
                          value={item.term}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPronunciationList((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, term: val } : p))
                            );
                          }}
                          inputClassName="font-mono text-xs h-8"
                        />
                        <span className="text-[#71717A] text-xs shrink-0">&rarr;</span>
                        <Input
                          type="text"
                          placeholder="Phonetic (e.g. इन्दौर)"
                          value={item.phonetic}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPronunciationList((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, phonetic: val } : p))
                            );
                          }}
                          inputClassName="font-mono text-xs text-[#EA580C] h-8"
                        />
                        <button
                          type="button"
                          aria-label="Remove pronunciation rule"
                          onClick={() => setPronunciationList(pronunciationList.filter((_, i) => i !== idx))}
                          className="text-[#71717A] hover:text-[#DC2626] p-1 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ===================================================== */}
            {/* STEP 6: CONVERSATION & CALLING RULES                  */}
            {/* ===================================================== */}
            {activeStep === 5 && (
              <div className="space-y-8">
                <div className="border-b border-[#E4E4E7] pb-4">
                  <h2 className="text-base font-semibold text-[#18181B] flex items-center gap-2">
                    <Settings2 className="w-4 h-4 text-[#EA580C]" />
                    Step 6 — Conversation, Calling Rules &amp; Tools
                  </h2>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Configure LLM parameters, TRAI calling windows, interruption &amp; hangup controls, live transfer, calendar booking, and lead extraction schemas.
                  </p>
                </div>

                {/* A. LLM Configuration */}
                <section className="space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-[#EA580C]" />
                    LLM Reasoning Engine (Centrally Managed)
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      label="LLM Reasoning Provider"
                      hint="Select cloud AI reasoning engine."
                    >
                      <Select
                        value={llmProvider}
                        onChange={(e) => {
                          const nextProvider = e.target.value;
                          setLlmProvider(nextProvider);
                          const models = getLlmModelsForProvider(nextProvider);
                          if (models.length > 0) {
                            setLlmModel(models[0].id);
                          }
                        }}
                        options={SUPPORTED_LLM_PROVIDERS.map((p) => ({
                          value: p.id,
                          label: `${p.name} — ${p.description}`,
                        }))}
                      />
                    </FormField>

                    <FormField
                      label="LLM Model"
                      hint="Conversational turn taking and reasoning model."
                    >
                      <Select
                        value={llmModel}
                        onChange={(e) => setLlmModel(e.target.value)}
                        options={getLlmModelsForProvider(llmProvider).map((m) => ({
                          value: m.id,
                          label: `${m.name}${m.description ? ` (${m.description})` : ''}`,
                        }))}
                      />
                    </FormField>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      label="STT Speech-to-Text Provider"
                      hint="Streaming audio transcription provider."
                    >
                      <Select
                        value={sttProvider}
                        onChange={(e) => {
                          const next = e.target.value;
                          setSttProvider(next);
                          const models = getSttModelsForProvider(next);
                          if (models.length > 0) {
                            setSttModel(models[0].id);
                          }
                        }}
                        options={SUPPORTED_STT_PROVIDERS.map((s) => ({
                          value: s.id,
                          label: `${s.name} — ${s.description}`,
                        }))}
                      />
                    </FormField>

                    <FormField
                      label="Transcriber Model"
                      hint="Model optimized for Indian & multi-accented speech."
                    >
                      <Select
                        value={sttModel}
                        onChange={(e) => setSttModel(e.target.value)}
                        options={getSttModelsForProvider(sttProvider).map((m) => ({
                          value: m.id,
                          label: `${m.name}${m.description ? ` (${m.description})` : ''}`,
                        }))}
                      />
                    </FormField>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#18181B]">Temperature (Creativity vs Adherence)</span>
                        <span className="font-mono text-[#EA580C] font-semibold">{temperature}</span>
                      </div>
                      <input
                        type="range"
                        min="0.0"
                        max="1.0"
                        step="0.05"
                        value={temperature}
                        onChange={(e) => setTemperature(parseFloat(e.target.value))}
                        className="w-full accent-[#EA580C]"
                      />
                      <div className="flex justify-between text-[10px] text-[#71717A] mt-1">
                        <span>0.0 (Strict script following)</span>
                        <span className="text-[#EA580C] font-medium">0.15 (Voice AI Standard)</span>
                        <span>1.0 (Creative)</span>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#18181B]">Maximum Tokens per LLM Output</span>
                        <span className="font-mono text-[#EA580C] font-semibold">{maxTokens} tokens</span>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="4000"
                        step="25"
                        value={maxTokens}
                        onChange={(e) => setMaxTokens(parseInt(e.target.value, 10))}
                        className="w-full accent-[#EA580C]"
                      />
                      <p className="text-[10px] text-[#71717A] mt-1">
                        Standard: 300 tokens keeps phone replies concise and eliminates caller wait times.
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E4E4E7]">
                      <div>
                        <div className="text-xs font-semibold text-[#18181B]">Strict Anti-Hallucination &amp; AI Disclosure</div>
                        <div className="text-[11px] text-[#71717A]">
                          Enforces factual grounding and prevents impersonating a human representative.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={strictGuardrails}
                        onChange={(e) => setStrictGuardrails(e.target.checked)}
                        className="w-4 h-4 accent-[#EA580C] rounded"
                      />
                    </div>
                  </div>
                </section>

                {/* B. Calling Windows & Telephony */}
                <section className="pt-6 border-t border-[#E4E4E7] space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                    <PhoneCall className="w-3.5 h-3.5 text-[#EA580C]" />
                    Calling Windows, TRAI Boundaries &amp; Telephony
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField label="Calling Timezone">
                      <Input type="text" value={callingTimezone} disabled />
                    </FormField>

                    <FormField label="Telephony Carrier Routing" hint="Carrier gateway for outbound / inbound calling.">
                      <Select
                        value={telephonyProvider}
                        onChange={(e) => setTelephonyProvider(e.target.value)}
                        options={SUPPORTED_TELEPHONY_PROVIDERS.map((t) => ({
                          value: t.id,
                          label: `${t.name} — ${t.description}`,
                        }))}
                      />
                    </FormField>

                    <FormField label="Daily Calling Start (IST)">
                      <Input
                        type="time"
                        value={callingHoursStart}
                        onChange={(e) => setCallingHoursStart(e.target.value)}
                      />
                    </FormField>

                    <FormField label="Daily Calling End (IST)">
                      <Input
                        type="time"
                        value={callingHoursEnd}
                        onChange={(e) => setCallingHoursEnd(e.target.value)}
                      />
                    </FormField>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#18181B]">
                      Permitted Calling Days (TRAI Compliance Enforced)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].map((day) => {
                        const isChecked = allowedDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              if (isChecked) {
                                setAllowedDays(allowedDays.filter((d) => d !== day));
                              } else {
                                setAllowedDays([...allowedDays, day]);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                              isChecked
                                ? 'bg-[#EA580C] text-white border-[#EA580C] shadow-xs'
                                : 'bg-[#F4F4F5] text-[#71717A] border-[#E4E4E7] hover:text-[#18181B]'
                            }`}
                          >
                            {day.substring(0, 3)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                      <div>
                        <div className="text-xs font-semibold text-[#18181B]">Answering Machine Detection</div>
                        <div className="text-[11px] text-[#71717A]">Auto-disconnect on voicemail beep</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={voicemailDetection}
                        onChange={(e) => setVoicemailDetection(e.target.checked)}
                        className="w-4 h-4 accent-[#EA580C] rounded"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                      <div>
                        <div className="text-xs font-semibold text-[#18181B]">Enforce TRAI 9 AM – 7 PM IST</div>
                        <div className="text-[11px] text-[#71717A]">Statutory commercial calling window</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={enforceTraiHours}
                        onChange={(e) => setEnforceTraiHours(e.target.checked)}
                        className="w-4 h-4 accent-[#EA580C] rounded"
                      />
                    </div>
                  </div>
                </section>

                {/* C. Interruption, Hangup & Pipeline Engine */}
                <section className="pt-6 border-t border-[#E4E4E7] space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-[#EA580C]" />
                    Interruption, Hangup &amp; Voice Pipeline Controls
                  </h3>

                  <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#18181B]">
                        Standard Pipeline Engine Configuration (Fixed)
                      </span>
                      <Badge variant="orange" size="sm" icon={<Lock className="w-2.5 h-2.5" />}>
                        System Optimized
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-white border border-[#E4E4E7]">
                        <div className="text-[10px] text-[#71717A]">Audio Format</div>
                        <div className="font-semibold text-[#18181B]">WAV (PCM 16-bit)</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white border border-[#E4E4E7]">
                        <div className="text-[10px] text-[#71717A]">Audio Streaming</div>
                        <div className="font-semibold text-[#18181B]">Enabled (Stream: true)</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white border border-[#E4E4E7]">
                        <div className="text-[10px] text-[#71717A]">Buffer Size</div>
                        <div className="font-semibold text-[#18181B]">100 bytes</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white border border-[#E4E4E7]">
                        <div className="text-[10px] text-[#71717A]">Latency Mode</div>
                        <div className="font-semibold text-[#18181B]">optimize_latency: true</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white border border-[#E4E4E7]">
                        <div className="text-[10px] text-[#71717A]">Incremental Delay</div>
                        <div className="font-semibold text-[#18181B]">900ms</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white border border-[#E4E4E7]">
                        <div className="text-[10px] text-[#71717A]">Welcome Delay</div>
                        <div className="font-semibold text-[#18181B]">800ms</div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <FormField label="Interruption Sensitivity">
                      <Select
                        value={interruptionSensitivity}
                        onChange={(e) => setInterruptionSensitivity(e.target.value)}
                        options={[
                          { value: 'low', label: 'Low (Rarely stops speaking)' },
                          { value: 'medium', label: 'Medium (Natural conversation)' },
                          { value: 'high', label: 'High (Instant barge-in pause)' },
                        ]}
                      />
                    </FormField>

                    <FormField
                      label="Silence Check-in Timeout (ms)"
                      hint="Wait before asking 'Are you still there?'"
                    >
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
                      label="Max Call Duration (Seconds)"
                      hint="600s = 10 minutes max"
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

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                      <div>
                        <div className="text-xs font-semibold text-[#18181B]">Noise Suppression</div>
                        <div className="text-[11px] text-[#71717A]">DeepFilterNet traffic filter</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={noiseCancellation}
                        onChange={(e) => setNoiseCancellation(e.target.checked)}
                        className="w-4 h-4 accent-[#EA580C] rounded"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                      <div>
                        <div className="text-xs font-semibold text-[#18181B]">Call Recording</div>
                        <div className="text-[11px] text-[#71717A]">Store dual-channel audio</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={callRecordingEnabled}
                        onChange={(e) => setCallRecordingEnabled(e.target.checked)}
                        className="w-4 h-4 accent-[#EA580C] rounded"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                      <div>
                        <div className="text-xs font-semibold text-[#18181B]">Live Transcript</div>
                        <div className="text-[11px] text-[#71717A]">Turn-by-turn text log</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={transcriptEnabled}
                        onChange={(e) => setTranscriptEnabled(e.target.checked)}
                        className="w-4 h-4 accent-[#EA580C] rounded"
                      />
                    </div>
                  </div>
                </section>

                {/* D. Call Transfer & Calendar Booking */}
                <section className="pt-6 border-t border-[#E4E4E7] space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-[#EA580C]" />
                    Live Transfer &amp; Calendar Tools
                  </h3>

                  {/* Live Call Transfer */}
                  <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-semibold text-[#18181B] flex items-center gap-1.5">
                            <PhoneForwarded className="w-4 h-4 text-[#EA580C]" />
                            Live Call Transfer to Human Manager
                          </h4>
                          <Badge
                            variant={
                              !enableTransferTool
                                ? 'neutral'
                                : transferSyncStatus === 'SYNCED'
                                ? 'success'
                                : transferSyncStatus === 'FAILED'
                                ? 'error'
                                : 'warning'
                            }
                            size="sm"
                          >
                            {enableTransferTool
                              ? transferSyncStatus === 'SYNCED'
                                ? 'Transfer Tool Synced'
                                : transferSyncStatus === 'FAILED'
                                ? 'Sync Mismatch'
                                : 'Pending Sync'
                              : 'Tool Disabled'}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-[#71717A] mt-0.5">
                          Configures the voice engine&apos;s real-time function tool to bridge the call to a human representative or SIP trunk.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={enableTransferTool}
                        onChange={(e) => setEnableTransferTool(e.target.checked)}
                        className="w-4 h-4 accent-[#EA580C] rounded cursor-pointer shrink-0"
                      />
                    </div>

                    {enableTransferTool && (
                      <div className="space-y-4 pt-3 border-t border-[#E4E4E7]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-[#18181B]">Quick Presets:</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            leftIcon={<Rocket className="w-3 h-3 text-[#EA580C]" />}
                            onClick={() => {
                              setTransferPrompt(
                                "Transfer the call to our sales team when the customer asks to speak with sales, asks for pricing/plot confirmation, or says 'मुझे सेल्स टीम से बात करनी है' / 'Main sales team se baat karna chahta hoon'."
                              );
                              setTransferPreToolMessage(
                                'बिल्कुल जी! मैं आपकी कॉल सेल्स टीम से कनेक्ट करवा रही हूँ। कृपया थोड़ी देर लाइन पर बने रहिए।'
                              );
                              toast.success('Loaded Sales Team (Hindi) transfer preset');
                            }}
                          >
                            Sales Team (Hindi)
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            leftIcon={<Briefcase className="w-3 h-3 text-[#18181B]" />}
                            onClick={() => {
                              setTransferPrompt(
                                "Transfer the call to our senior manager when customer insists on speaking with manager, human supervisor, or says 'अपने मैनेजर से बात कराओ' / 'Connect me to manager'."
                              );
                              setTransferPreToolMessage(
                                'जी ज़रूर! मैं आपकी कॉल हमारे मैनेजर से कनेक्ट कर रही हूँ। कृपया थोड़ी देर लाइन पर बने रहिए।'
                              );
                              toast.success('Loaded Manager Escalation (Hindi) preset');
                            }}
                          >
                            Manager Escalation
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            leftIcon={<Globe2 className="w-3 h-3 text-[#2563EB]" />}
                            onClick={() => {
                              setTransferPrompt(
                                'Transfer the call to human representative when customer requests human support, specialist assistance, or explicit transfer.'
                              );
                              setTransferPreToolMessage(
                                "Sure, I'll transfer the call for you right away. Please wait a moment while I connect you."
                              );
                              toast.success('Loaded Human Specialist (English) preset');
                            }}
                          >
                            Human Agent (English)
                          </Button>
                        </div>

                        <FormField
                          label="Tool Description & LLM Transfer Instructions (Prompt)"
                          hint="Explains to the reasoning engine exactly when and why to trigger the telephony transfer."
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
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-medium text-[#18181B]">Transfer Destination</span>
                              <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-[#E4E4E7] text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => setTransferDestType('PHONE')}
                                  className={`px-2 py-0.5 rounded transition-colors ${
                                    transferDestType === 'PHONE'
                                      ? 'bg-[#EA580C] text-white font-semibold'
                                      : 'text-[#71717A] hover:text-[#18181B]'
                                  }`}
                                >
                                  Phone Number
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTransferDestType('SIP')}
                                  className={`px-2 py-0.5 rounded transition-colors ${
                                    transferDestType === 'SIP'
                                      ? 'bg-[#EA580C] text-white font-semibold'
                                      : 'text-[#71717A] hover:text-[#18181B]'
                                  }`}
                                >
                                  SIP Trunk URI
                                </button>
                              </div>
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
                                    ? 'Valid SIP trunk URI'
                                    : 'Must start with sip: (e.g. sip:sales@sip.provider.com)'
                                }
                              >
                                <Input
                                  type="text"
                                  value={transferDestination}
                                  onChange={(e) => setTransferDestination(e.target.value)}
                                  placeholder="sip:sales@sip.provider.com"
                                  inputClassName="font-mono text-xs"
                                />
                              </FormField>
                            )}
                          </div>

                          <FormField
                            label="Pre-tool Announcement Message (Spoken before Transfer)"
                            hint="Spoken aloud to the customer before telephony bridging executes."
                          >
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

                  {/* Calendar Appointment Booking */}
                  <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-xs font-semibold text-[#18181B] flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-[#EA580C]" />
                          Calendar Appointment &amp; Site Visit Scheduling
                        </h4>
                        <p className="text-[11px] text-[#71717A] mt-0.5">
                          Allow agent to confirm meeting slots and record appointments directly into your CRM.
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={enableAppointmentTool}
                        onChange={(e) => setEnableAppointmentTool(e.target.checked)}
                        className="w-4 h-4 accent-[#EA580C] rounded cursor-pointer shrink-0"
                      />
                    </div>

                    {enableAppointmentTool && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E4E4E7]">
                        <FormField label="Working Hours Start">
                          <Input
                            type="time"
                            value={calendarWorkingHoursStart}
                            onChange={(e) => setCalendarWorkingHoursStart(e.target.value)}
                          />
                        </FormField>
                        <FormField label="Working Hours End">
                          <Input
                            type="time"
                            value={calendarWorkingHoursEnd}
                            onChange={(e) => setCalendarWorkingHoursEnd(e.target.value)}
                          />
                        </FormField>
                      </div>
                    )}
                  </div>
                </section>

                {/* E. Extraction Schema & Webhooks */}
                <section className="pt-6 border-t border-[#E4E4E7] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#EA580C]" />
                        Post-Call Lead Extraction Schema &amp; Webhooks
                      </h3>
                      <p className="text-[11px] text-[#71717A] mt-0.5">
                        Define structured keys extracted from transcripts and sent to your CRM webhook.
                      </p>
                    </div>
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
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                    >
                      Add Field
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {extractions.map((field, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs"
                      >
                        <div className="sm:col-span-3">
                          <Input
                            type="text"
                            value={field.key}
                            placeholder="field_key"
                            onChange={(e) => {
                              const val = e.target.value;
                              setExtractions((prev) =>
                                prev.map((f, i) => (i === idx ? { ...f, key: val } : f))
                              );
                            }}
                            inputClassName="font-mono text-xs h-8"
                          />
                        </div>
                        <div className="sm:col-span-5">
                          <Input
                            type="text"
                            value={field.description}
                            placeholder="Field description"
                            onChange={(e) => {
                              const val = e.target.value;
                              setExtractions((prev) =>
                                prev.map((f, i) => (i === idx ? { ...f, description: val } : f))
                              );
                            }}
                            inputClassName="text-xs h-8"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <Select
                            value={field.type}
                            onChange={(e) => {
                              const val = e.target.value;
                              setExtractions((prev) =>
                                prev.map((f, i) => (i === idx ? { ...f, type: val } : f))
                              );
                            }}
                            className="h-8 text-xs"
                            options={[
                              { value: 'string', label: 'String' },
                              { value: 'number', label: 'Number' },
                              { value: 'boolean', label: 'Boolean' },
                            ]}
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(field.required)}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setExtractions((prev) =>
                                  prev.map((f, i) => (i === idx ? { ...f, required: checked } : f))
                                );
                              }}
                              className="w-3.5 h-3.5 accent-[#EA580C] rounded"
                            />
                            <span>Req</span>
                          </label>
                          <button
                            type="button"
                            aria-label={`Remove ${field.key}`}
                            onClick={() => setExtractions(extractions.filter((_, i) => i !== idx))}
                            className="text-[#71717A] hover:text-[#DC2626] p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <FormField label="Webhook Destination URL">
                      <Input
                        type="url"
                        placeholder="https://crm.yourcompany.in/webhooks/call-completed"
                        value={webhookUrl}
                        onChange={(e) => setWebhookUrl(e.target.value)}
                      />
                    </FormField>
                    <FormField label="Webhook Secret Token">
                      <Input
                        type="text"
                        placeholder="whsec_abc123..."
                        value={webhookSecret}
                        onChange={(e) => setWebhookSecret(e.target.value)}
                        inputClassName="font-mono"
                      />
                    </FormField>
                  </div>
                </section>
              </div>
            )}

            {/* ===================================================== */}
            {/* STEP 7: TEST & DEPLOY SUMMARY                         */}
            {/* ===================================================== */}
            {activeStep === 6 && (
              <div className="space-y-6">
                <div className="border-b border-[#E4E4E7] pb-4">
                  <h2 className="text-base font-semibold text-[#18181B] flex items-center gap-2">
                    <Rocket className="w-4 h-4 text-[#EA580C]" />
                    Step 7 — Readiness Checklist, Deploy &amp; Test Call
                  </h2>
                  <p className="text-xs text-[#71717A] mt-0.5">
                    Review completeness across all builder steps, save and synchronize to the Voice Engine, and place a live test call.
                  </p>
                </div>

                {/* Completeness Checklist */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#18181B]">
                    Configuration Completeness Checklist
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      {
                        label: 'Agent Identity & Objective',
                        ok: Boolean(name.trim() && agentPurpose.trim()),
                        stepIdx: 0,
                        detail: name.trim() ? `${name} (${agentMode})` : 'Missing agent name',
                      },
                      {
                        label: 'Voice & Language Pipeline',
                        ok: Boolean(voiceId && primaryLanguage),
                        stepIdx: 1,
                        detail: `${voiceProvider.toUpperCase()} (${voiceId}) • ${primaryLanguage}`,
                      },
                      {
                        label: 'Master System Prompt',
                        ok: Boolean(rawPrompt.trim()),
                        stepIdx: 2,
                        detail: `${wordCount} words (~${estimatedTokens} tokens)`,
                      },
                      {
                        label: 'Inbound, Outbound & Closing Messages',
                        ok: Boolean(welcomeMessage.trim() && hangupMessage.trim()),
                        stepIdx: 3,
                        detail: welcomeMessage.trim() ? 'Greetings configured' : 'Missing opening greeting',
                      },
                      {
                        label: 'Pronunciation & Knowledge Grounding',
                        ok: pronunciationList.length > 0 || associatedKnowledgeIds.length > 0,
                        stepIdx: 4,
                        detail: `${pronunciationList.length} phonetic rules • ${associatedKnowledgeIds.length} docs`,
                      },
                      {
                        label: 'TRAI Windows, Tools & Extractions',
                        ok: allowedDays.length > 0 && (!enableTransferTool || Boolean(transferDestination.trim())),
                        stepIdx: 5,
                        detail: `${callingHoursStart}–${callingHoursEnd} IST • ${extractions.length} schema fields`,
                      },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {item.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#18181B]">{item.label}</div>
                            <div className="text-[11px] text-[#71717A] truncate">{item.detail}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveStep(item.stepIdx)}
                          className="text-[11px] font-semibold text-[#EA580C] hover:underline shrink-0"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Deploy & Sync Action Panel */}
                <div className="p-5 rounded-2xl bg-[#18181B] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#EA580C]" />
                      <span className="text-sm font-semibold">Deploy to Voice AI Cloud</span>
                    </div>
                    <p className="text-xs text-[#A1A1AA]">
                      Synchronizes system prompt, ElevenLabs voice, conversational LLM parameters, and call tools.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleSave(false)}
                      disabled={saving}
                      className="bg-[#27272A] text-white border-[#3F3F46] hover:bg-[#3F3F46]"
                    >
                      Save Draft
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => handleSave(true)}
                      loading={saving}
                      leftIcon={!saving ? <Save className="w-3.5 h-3.5" /> : undefined}
                    >
                      Save &amp; Sync to Voice Engine
                    </Button>
                  </div>
                </div>

                {/* Quick Test Call Panel */}
                <Card className="bg-[#F4F4F5]/70">
                  <CardHeader>
                    <div>
                      <CardTitle className="text-sm flex items-center gap-2">
                        <PhoneCall className="w-4 h-4 text-[#EA580C]" />
                        Quick Test Call
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {isEdit
                          ? 'Place a live test call using this agent right away.'
                          : 'Save & Sync your agent first to generate an agent ID and unlock live test calling.'}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-3">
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
                            variant="primary"
                            loading={quickTestCalling}
                            disabled={!quickTestPhone.trim()}
                            leftIcon={!quickTestCalling ? <PhoneCall className="w-3.5 h-3.5" /> : undefined}
                            className="shrink-0"
                          >
                            {quickTestCalling ? 'Dialing...' : 'Place Test Call'}
                          </Button>
                        </div>

                        {quickTestError && (
                          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2" role="alert">
                            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                            <span>{quickTestError}</span>
                          </div>
                        )}

                        {quickTestResult && (
                          <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold">
                              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                              <span>Test Call Queued Successfully</span>
                            </div>
                            <div className="font-mono text-[11px] text-[#71717A]">
                              Execution ID: {quickTestResult.callRecordId || quickTestResult.executionId || 'Dispatched'}
                            </div>
                          </div>
                        )}
                      </form>
                    ) : (
                      <div className="flex items-center justify-between gap-3 text-xs text-[#71717A]">
                        <span>Click &ldquo;Save &amp; Sync to Voice Engine&rdquo; above to create this agent and launch test calls.</span>
                        <Link href="/dashboard/agents" className="text-[#EA580C] font-semibold hover:underline shrink-0">
                          Back to Agents
                        </Link>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </Card>

          {/* ========================================================= */}
          {/* STICKY BOTTOM STEP NAVIGATION & SAVE BAR                  */}
          {/* ========================================================= */}
          <div className="sticky bottom-3 z-20 md:mr-36 bg-white/95 backdrop-blur-sm border border-[#E4E4E7] px-4 py-3 rounded-2xl shadow-[0_6px_20px_rgba(24,24,27,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={activeStep === 0}
                onClick={() => setActiveStep((prev) => Math.max(0, prev - 1))}
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={activeStep === steps.length - 1}
                onClick={() => setActiveStep((prev) => Math.min(steps.length - 1, prev + 1))}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Next Step
              </Button>
            </div>

            <div className="flex items-center gap-2.5 justify-end flex-wrap">
              <span className="text-xs text-[#71717A] hidden md:inline">
                {hasUnsavedChanges ? 'Unsaved edits' : 'Synced with form state'}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSave(false)}
                disabled={saving}
              >
                Save Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => handleSave(true)}
                loading={saving}
                leftIcon={!saving ? <Save className="w-3.5 h-3.5" /> : undefined}
              >
                {saving ? 'Synchronizing...' : 'Save & Synchronize'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
