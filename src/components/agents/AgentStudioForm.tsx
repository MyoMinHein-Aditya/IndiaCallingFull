'use client';

import React, { useState, useEffect } from 'react';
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
  HelpCircle,
  Plus,
  Trash2,
  Calendar,
  PhoneForwarded,
  Sliders,
  Volume2,
  ShieldCheck,
  Clock,
  ChevronDown,
  ArrowLeft,
  Copy,
  Check,
  Globe2,
  Mic,
  Cpu,
  FileText,
  Upload,
  ExternalLink,
  Info,
  Flame,
  Play,
  Square,
  Lock,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import {
  APPROVED_ELEVENLABS_VOICES,
  APPROVED_VOICE_LIST,
  FIXED_TTS_PROVIDER,
  FIXED_TTS_MODEL,
  resolveApprovedVoice,
} from '@/lib/services/voiceRegistry';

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

interface AgentStudioFormProps {
  initialData?: any;
  agentId?: string;
}

export function AgentStudioForm({ initialData, agentId }: AgentStudioFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const isEdit = Boolean(agentId);

  // Active section tab (0 - 7)
  const [activeTab, setActiveTab] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showConfigPreview, setShowConfigPreview] = useState(false);
  const [previewingConfig, setPreviewingConfig] = useState(false);
  const [generatedPreviewData, setGeneratedPreviewData] = useState<any | null>(null);

  // -------------------------------------------------------------
  // TAB 1: AGENT & MASTER PROMPT
  // -------------------------------------------------------------
  const [name, setName] = useState(initialData?.name || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [agentType, setAgentType] = useState(initialData?.agent_type || 'sales');
  const [agentPurpose, setAgentPurpose] = useState(initialData?.canonical_config?.agentPurpose || 'Lead Qualification & Appointment Booking');
  const [agentMode, setAgentMode] = useState<'OUTBOUND' | 'INBOUND'>(initialData?.agent_mode || 'OUTBOUND');

  // P0: 3 Independent Prompt Fields
  // Field 1: Welcome / Opening Message
  const [welcomeMessage, setWelcomeMessage] = useState(
    initialData?.outbound_welcome_message ||
    initialData?.welcome_message ||
    initialData?.canonical_config?.outboundWelcomeMessage ||
    initialData?.canonical_config?.welcomeMessage ||
    'नमस्ते जी! मैं Monica बोल रही हूँ, Alaska City से।'
  );

  // Field 2: Master System Prompt / Canvas
  const [rawPrompt, setRawPrompt] = useState(
    initialData?.raw_prompt ||
    initialData?.canonical_config?.rawPrompt ||
    initialData?.canonical_config?.originalPrompt ||
    PROMPT_TEMPLATES[0].prompt
  );

  // Field 3: Hangup / Closing Message
  const [hangupMessage, setHangupMessage] = useState(
    initialData?.hangup_message ||
    initialData?.canonical_config?.hangupMessage ||
    initialData?.canonical_config?.hangup_message ||
    'धन्यवाद जी, आपका दिन शुभ रहे।'
  );

  // -------------------------------------------------------------
  // TAB 2: LANGUAGES & VOICE (Fixed ElevenLabs + Eleven Multilingual v2)
  // -------------------------------------------------------------
  const [primaryLanguage, setPrimaryLanguage] = useState(
    initialData?.primary_language || initialData?.canonical_config?.primaryLanguage || 'hi-IN'
  );
  const voiceProvider = FIXED_TTS_PROVIDER;
  const voiceModel = FIXED_TTS_MODEL;
  const [voiceId, setVoiceId] = useState(() => {
    const raw = initialData?.voice_id || initialData?.canonical_config?.voiceId;
    return resolveApprovedVoice(raw).id;
  });
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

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
    audio.onended = () => {
      setPlayingVoiceId(null);
    };
    audio.onerror = () => {
      setPlayingVoiceId(null);
    };
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);
  const [speakingRate, setSpeakingRate] = useState(initialData?.canonical_config?.speakingRate || 1.0);
  const [sttLanguage, setSttLanguage] = useState(initialData?.canonical_config?.sttLanguage || 'hi');

  // Indic Pronunciation Dictionary
  const [pronunciationList, setPronunciationList] = useState<Array<{ term: string; phonetic: string }>>(
    initialData?.canonical_config?.pronunciationDict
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
  // TAB 3: INTELLIGENCE (Azure OpenAI Fixed Platform Standard)
  // -------------------------------------------------------------
  const [llmProvider] = useState('azure');
  const [llmModel] = useState('gpt-4.1-mini cluster');
  const [temperature, setTemperature] = useState(
    initialData?.temperature ?? initialData?.canonical_config?.temperature ?? 0.15
  );
  const [maxTokens, setMaxTokens] = useState(
    initialData?.maxTokens ?? initialData?.canonical_config?.maxTokens ?? 300
  );
  const [strictGuardrails, setStrictGuardrails] = useState(true);

  // -------------------------------------------------------------
  // TAB 4: KNOWLEDGE BASE
  // -------------------------------------------------------------
  const [knowledgeSources, setKnowledgeSources] = useState<any[]>([]);
  const [loadingKnowledge, setLoadingKnowledge] = useState(false);
  const [associatedKnowledgeIds, setAssociatedKnowledgeIds] = useState<string[]>(
    initialData?.canonical_config?.knowledgeDocIds || []
  );
  const [newUrlInput, setNewUrlInput] = useState('');
  const [addingSource, setAddingSource] = useState(false);

  // -------------------------------------------------------------
  // TAB 5: CALLING
  // -------------------------------------------------------------
  const [callingTimezone, setCallingTimezone] = useState(initialData?.canonical_config?.callingTimezone || 'Asia/Kolkata');
  const [callingHoursStart, setCallingHoursStart] = useState(initialData?.canonical_config?.callingHoursStart || '09:00');
  const [callingHoursEnd, setCallingHoursEnd] = useState(initialData?.canonical_config?.callingHoursEnd || '19:00');
  const [allowedDays, setAllowedDays] = useState<string[]>(
    initialData?.canonical_config?.allowedDays || ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
  );
  const [telephonyProvider, setTelephonyProvider] = useState(initialData?.canonical_config?.telephonyProvider || 'bolna_sip');
  const [voicemailDetection, setVoicemailDetection] = useState(initialData?.canonical_config?.voicemailDetection ?? true);
  const [enforceTraiHours, setEnforceTraiHours] = useState(true);

  // -------------------------------------------------------------
  // TAB 6: ENGINE
  // -------------------------------------------------------------
  const [interruptionSensitivity, setInterruptionSensitivity] = useState(
    initialData?.canonical_config?.interruptionSensitivity || 'medium'
  );
  const [endpointingDelayMs, setEndpointingDelayMs] = useState(initialData?.canonical_config?.endpointingMs || 500);
  const [silenceTimeout, setSilenceTimeout] = useState(initialData?.canonical_config?.silenceTimeout || 3000);
  const [maxCallDuration, setMaxCallDuration] = useState(initialData?.canonical_config?.maxDuration || 600);
  const [noiseCancellation, setNoiseCancellation] = useState(initialData?.canonical_config?.noiseCancellation ?? true);

  // -------------------------------------------------------------
  // TAB 7: TOOLS & TRANSFER
  // -------------------------------------------------------------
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
    initialData?.canonical_config?.calendarSettings?.workingHoursStart || '10:00'
  );
  const [calendarWorkingHoursEnd, setCalendarWorkingHoursEnd] = useState(
    initialData?.canonical_config?.calendarSettings?.workingHoursEnd || '18:00'
  );

  // -------------------------------------------------------------
  // TAB 8: EXTRACTIONS & WEBHOOKS
  // -------------------------------------------------------------
  const [callRecordingEnabled, setCallRecordingEnabled] = useState(true);
  const [transcriptEnabled, setTranscriptEnabled] = useState(true);
  const [extractions, setExtractions] = useState<Array<{ key: string; description: string; type: string; required: boolean }>>(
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

  // Track unsaved changes
  useEffect(() => {
    setHasUnsavedChanges(true);
  }, [
    name,
    rawPrompt,
    primaryLanguage,
    voiceId,
    voiceProvider,
    llmProvider,
    llmModel,
    temperature,
    callingHoursStart,
    callingHoursEnd,
    allowedDays,
    extractions,
    pronunciationList,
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

  const tabs = [
    { id: 0, label: '1. Agent & Master Prompt', icon: Bot },
    { id: 1, label: '2. Languages & Voice', icon: Languages },
    { id: 2, label: '3. Intelligence', icon: Brain },
    { id: 3, label: '4. Knowledge Base', icon: BookOpen },
    { id: 4, label: '5. Calling', icon: PhoneCall },
    { id: 5, label: '6. Engine', icon: Settings2 },
    { id: 6, label: '7. Tools & Transfer', icon: Wrench },
    { id: 7, label: '8. Extractions & Webhooks', icon: FileSpreadsheet },
  ];

  // Save Agent Handler
  const handleSave = async (shouldSync = false) => {
    if (!name.trim()) {
      setSaveError('Please enter an Agent Name');
      setActiveTab(0);
      toast.error('Agent Name is required');
      return;
    }
    if (!rawPrompt.trim()) {
      setSaveError('Please enter a Master Prompt');
      setActiveTab(0);
      toast.error('Master Prompt is required');
      return;
    }

    try {
      setSaving(true);
      setSaveError(null);
      setSaveSuccess(null);

      // Validate transfer tool destination if enabled (Task 2)
      if (enableTransferTool) {
        const cleanDest = transferDestination.trim();
        if (!cleanDest) {
          setSaveError('Transfer destination is required when Transfer Call is enabled');
          toast.error('Transfer destination is required');
          setSaving(false);
          return;
        }
        if (transferDestType === 'PHONE') {
          if (!/^\+[1-9]\d{6,14}$/.test(cleanDest)) {
            setSaveError('Destination phone number must be in E.164 format (e.g. +91XXXXXXXXXX)');
            toast.error('Destination phone number must be in E.164 format (e.g. +91XXXXXXXXXX)');
            setSaving(false);
            return;
          }
        } else if (transferDestType === 'SIP') {
          if (!/^sips?:[a-zA-Z0-9_.!~*'();&=+$,%#-]+@[a-zA-Z0-9_.-]+/.test(cleanDest) && !/^sips?:.+/.test(cleanDest)) {
            setSaveError('Destination must be a valid SIP URI (e.g. sip:agent@pbx.example.com)');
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
      const voiceGender = approvedVoice.gender === 'female' ? 'Female' : 'Male';

      const canonicalConfig = {
        name: name.trim(),
        description: description.trim(),
        agentType,
        agentPurpose,
        agentMode,
        rawPrompt: rawPrompt.trim(),
        originalPrompt: rawPrompt.trim(),
        temperature,
        maxTokens,
        speakingRate,
        primaryLanguage,
        voiceProvider: FIXED_TTS_PROVIDER,
        voiceModel: FIXED_TTS_MODEL,
        ttsProvider: FIXED_TTS_PROVIDER,
        ttsModel: FIXED_TTS_MODEL,
        voiceId: approvedVoice.id,
        voiceDisplayName: approvedVoice.displayName,
        voiceGender,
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
        noiseCancellation,
        callRecordingEnabled,
        transcriptEnabled,
        webhookUrl,
        webhookSecret,
        pronunciationDict: pronunciationDictObj,
        welcomeMessage: welcomeMessage.trim(),
        outboundWelcomeMessage: welcomeMessage.trim(),
        hangupMessage: hangupMessage.trim(),
        hangup_message: hangupMessage.trim(),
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
          transferNumber: enableTransferTool && transferDestType === 'PHONE' ? transferDestination.trim() : undefined,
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
        rawPrompt: rawPrompt.trim(),
        systemPrompt: rawPrompt.trim(),
        primaryLanguage,
        voiceProvider: FIXED_TTS_PROVIDER,
        voiceModel: FIXED_TTS_MODEL,
        ttsModel: FIXED_TTS_MODEL,
        voiceId: approvedVoice.id,
        voiceDisplayName: approvedVoice.displayName,
        voiceGender,
        llmProvider: 'azure',
        llmModel: 'gpt-4.1-mini cluster',
        temperature,
        maxTokens,
        welcomeMessage: welcomeMessage.trim(),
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
          ? 'Agent successfully saved and synchronized with Bolna Voice Cloud!'
          : 'Agent configuration draft saved successfully.'
      );
      toast.success(shouldSync ? 'Agent Saved & Synchronized!' : 'Agent Draft Saved!');

      if (!isEdit && data.agent?.id) {
        setTimeout(() => {
          router.push(`/dashboard/agents/${data.agent.id}`);
        }, 1000);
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

  // Add URL source to knowledge base
  const handleAddKnowledgeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrlInput.trim()) return;
    try {
      setAddingSource(true);
      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_url',
          url: newUrlInput.trim(),
          agentId,
        }),
      });
      if (!res.ok) throw new Error('Failed to ingest URL');
      toast.success('Knowledge source URL submitted for ingestion');
      setNewUrlInput('');
      // Reload knowledge list
      const updated = await fetch('/api/knowledge').then((r) => r.json());
      setKnowledgeSources(updated.documents || updated.knowledge || []);
    } catch (err: any) {
      toast.error(err.message || 'Error adding URL');
    } finally {
      setAddingSource(false);
    }
  };

  const wordCount = rawPrompt.trim().split(/\s+/).filter(Boolean).length;
  const estimatedTokens = Math.round(wordCount * 1.35);

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-12">
      {/* ========================================================= */}
      {/* A. BOLNA-STYLE AGENT STUDIO HEADER TOOLBAR                */}
      {/* ========================================================= */}
      <div className="bg-white border border-[#E7E0D5] p-4 rounded-2xl shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: Back & Title */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/agents"
            className="p-2 rounded-xl bg-[#F7F5F0] hover:bg-[#F3F0E9] text-[#292524] border border-[#E7E0D5] transition-colors shrink-0"
            title="Back to Agents"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Agent Name (e.g. Monica)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="bg-transparent border-b border-transparent hover:border-[#E7E0D5] focus:border-[#FF6A00] text-base sm:text-lg font-bold text-[#292524] focus:outline-none px-1 py-0.5 truncate max-w-[280px] sm:max-w-md transition-colors"
              />
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F7F5F0] text-[#292524] border border-[#E7E0D5] shrink-0 uppercase">
                {agentMode}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#78716C] mt-0.5 px-1">
              <span>Bolna ID: {initialData?.bolna_agent_id || 'Sync Pending'}</span>
              <span>•</span>
              <span
                className={`font-semibold ${
                  initialData?.sync_status === 'SYNCED' ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {initialData?.sync_status || 'DRAFT'}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Unsaved Indicator & Save Actions */}
        <div className="flex items-center gap-2.5 shrink-0 self-end md:self-auto">
          {/* Unsaved indicator */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F7F5F0] text-[#78716C] border border-[#E7E0D5]">
            <span
              className={`w-2 h-2 rounded-full ${hasUnsavedChanges ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`}
            />
            <span>{hasUnsavedChanges ? 'Unsaved changes' : 'All saved'}</span>
          </div>

          {/* Save Draft */}
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#F7F5F0] text-[#292524] border border-[#E7E0D5] transition-all shadow-xs disabled:opacity-50"
          >
            Save Draft
          </button>

          {/* Save & Sync */}
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white shadow-xs shadow-orange-500/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
          >
            {saving ? (
              <>
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
                <span>Synchronizing...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save &amp; Synchronize</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Notifications */}
      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{saveSuccess}</span>
        </div>
      )}
      {saveError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{saveError}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* B. 8 BOLNA-STYLE CONFIGURATION TABS                       */}
      {/* ========================================================= */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#E7E0D5] pb-2 scrollbar-none text-xs font-semibold">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl whitespace-nowrap transition-all ${
                isSelected
                  ? 'bg-[#FF6A00] text-white shadow-xs'
                  : 'bg-white text-[#78716C] hover:text-[#292524] hover:bg-[#F7F5F0] border border-[#E7E0D5]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT CONTAINER */}
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-6 shadow-xs">
        {/* ========================================================= */}
        {/* TAB 1: AGENT & MASTER PROMPT                              */}
        {/* ========================================================= */}
        {activeTab === 0 && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E0D5] pb-4">
              <div>
                <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#FF6A00]" />
                  Master Voice Prompt &amp; Conversational Behavior
                </h3>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Describe identity, greetings, conversation flow, objection handling, and regional pronunciation in ONE master prompt.
                </p>
              </div>

              {/* Mode Selector */}
              <div className="flex items-center gap-1 bg-[#F7F5F0] p-1 rounded-xl border border-[#E7E0D5] text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAgentMode('OUTBOUND')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    agentMode === 'OUTBOUND'
                      ? 'bg-[#FF6A00] text-white shadow-xs'
                      : 'text-[#78716C] hover:text-[#292524]'
                  }`}
                >
                  Outbound Calling
                </button>
                <button
                  type="button"
                  onClick={() => setAgentMode('INBOUND')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    agentMode === 'INBOUND'
                      ? 'bg-[#FF6A00] text-white shadow-xs'
                      : 'text-[#78716C] hover:text-[#292524]'
                  }`}
                >
                  Inbound Reception
                </button>
              </div>
            </div>

            {/* Template Presets */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#292524]">
                Quick Starter Presets (Click to Load)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {PROMPT_TEMPLATES.map((tmpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setRawPrompt(tmpl.prompt);
                      toast.info(`Loaded "${tmpl.title}" template`);
                    }}
                    className="p-2.5 rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] hover:border-orange-300 hover:bg-orange-50/50 text-left transition-all"
                  >
                    <span className="text-[10px] font-bold text-[#FF6A00] block uppercase">{tmpl.badge}</span>
                    <span className="text-xs font-semibold text-[#292524] line-clamp-1 mt-0.5">{tmpl.title}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* FIELD 1: WELCOME / OPENING MESSAGE */}
            <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-bold text-[#292524] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
                    Field 1 — Welcome / Opening Greeting (Spoken upon Call Connect)
                  </label>
                  <p className="text-[11px] text-[#78716C] mt-0.5">
                    The very first message spoken when the call connects. Passed directly to Bolna&apos;s welcome engine without merging into the system prompt.
                  </p>
                </div>
                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Separate Field
                </span>
              </div>
              <textarea
                rows={2}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="नमस्ते जी! मैं Monica बोल रही हूँ, Alaska City से। क्या मेरी बात श्रीमान से हो रही है?"
                className="w-full p-3 font-sans text-xs leading-relaxed rounded-xl border border-[#E7E0D5] bg-white text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] transition-all"
              />
            </div>

            {/* FIELD 2: MASTER SYSTEM PROMPT / CANVAS */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-bold text-[#292524] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
                    Field 2 — Master System Prompt / Canvas (Behavior, Rules &amp; Knowledge)
                  </label>
                  <p className="text-[11px] text-[#78716C] mt-0.5">
                    Full multiline behavior, objections, instructions and compliance canvas. Preserves markdown formatting.
                  </p>
                </div>
                <div className="text-[11px] text-[#78716C] flex items-center gap-3">
                  <span>{wordCount} words</span>
                  <span>•</span>
                  <span>~{estimatedTokens} tokens</span>
                </div>
              </div>

              <textarea
                rows={12}
                value={rawPrompt}
                onChange={(e) => setRawPrompt(e.target.value)}
                placeholder="You are Monica, calling from Alaska City team in a calm, soothing voice. Talk to the customer about their property enquiry. Use authentic Indore pronunciation ('इन्दौर' / 'Indaur'). Enquire about their budget (around ₹35-45 lakh) and invite for site visit..."
                className="w-full p-4 font-mono text-xs leading-relaxed rounded-2xl border border-[#E7E0D5] bg-[#F7F5F0] text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] focus:bg-white transition-all"
              />
            </div>

            {/* FIELD 3: HANGUP / CLOSING MESSAGE */}
            <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-bold text-[#292524] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
                    Field 3 — Hangup / Closing Message (Final Spoken Message before End)
                  </label>
                  <p className="text-[11px] text-[#78716C] mt-0.5">
                    The final message spoken aloud by the agent before terminating the call. Speaks once before hangup tool execution.
                  </p>
                </div>
                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Separate Field
                </span>
              </div>
              <textarea
                rows={2}
                value={hangupMessage}
                onChange={(e) => setHangupMessage(e.target.value)}
                placeholder="धन्यवाद जी, आपका दिन शुभ रहे।"
                className="w-full p-3 font-sans text-xs leading-relaxed rounded-xl border border-[#E7E0D5] bg-white text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] transition-all"
              />
            </div>

            {/* Master Prompt Guidelines Card */}
            <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#292524] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
                  What to include in your Master Prompt:
                </h4>
                <button
                  type="button"
                  onClick={handlePreviewPromptConfig}
                  disabled={previewingConfig}
                  className="text-xs font-semibold text-[#FF6A00] hover:text-[#E85D00] flex items-center gap-1"
                >
                  {previewingConfig ? <RotateCw className="w-3 h-3 animate-spin" /> : <Info className="w-3 h-3" />}
                  <span>Preview Generated Engine Config</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#57534E]">
                <div className="p-2 rounded-lg bg-white border border-[#E7E0D5]">1. Agent identity &amp; role</div>
                <div className="p-2 rounded-lg bg-white border border-[#E7E0D5]">2. Inbound &amp; outbound opening</div>
                <div className="p-2 rounded-lg bg-white border border-[#E7E0D5]">3. Conversation objectives</div>
                <div className="p-2 rounded-lg bg-white border border-[#E7E0D5]">4. Natural pacing &amp; tone</div>
                <div className="p-2 rounded-lg bg-white border border-[#E7E0D5]">5. Indic pronunciations</div>
                <div className="p-2 rounded-lg bg-white border border-[#E7E0D5]">6. Objection handling</div>
                <div className="p-2 rounded-lg bg-white border border-[#E7E0D5]">7. Human handoff dialogue</div>
                <div className="p-2 rounded-lg bg-white border border-[#E7E0D5]">8. AI identity disclosure</div>
              </div>
            </div>

            {/* Optional Generated Config Modal */}
            {showConfigPreview && generatedPreviewData && (
              <div className="p-4 rounded-2xl border border-orange-200 bg-orange-50/40 space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#292524] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#FF6A00]" />
                    Engine Parsing Preview (Simulated Runtime Instructions)
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowConfigPreview(false)}
                    className="text-xs text-stone-500 hover:text-stone-800"
                  >
                    Close Preview
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-[#E7E0D5]">
                    <span className="text-[10px] text-[#78716C] block uppercase font-bold">Identified Persona</span>
                    <span className="font-semibold text-[#292524]">{generatedPreviewData.persona?.name || 'Monica'}</span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-[#E7E0D5]">
                    <span className="text-[10px] text-[#78716C] block uppercase font-bold">Greeting Line</span>
                    <span className="text-[#292524] truncate block">{generatedPreviewData.greetings?.outboundWelcome || 'Namaste'}</span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-[#E7E0D5]">
                    <span className="text-[10px] text-[#78716C] block uppercase font-bold">Primary Target</span>
                    <span className="font-semibold text-[#292524]">{generatedPreviewData.businessContext?.productName || 'Site Visit'}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: LANGUAGES & VOICE                                  */}
        {/* ========================================================= */}
        {activeTab === 1 && (
          <div className="space-y-6">
            <div className="border-b border-[#E7E0D5] pb-4">
              <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                <Languages className="w-4 h-4 text-[#FF6A00]" />
                Linguistic Settings, TTS Voice &amp; Indic Pronunciation
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Configure primary conversation language, speech provider, voice gender, and city pronunciation rules.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">Primary Language</label>
                <select
                  value={primaryLanguage}
                  onChange={(e) => setPrimaryLanguage(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                >
                  <option value="hi-IN">Hindi (Default) - हिन्दी</option>
                  <option value="en-IN">English (Indian English) - English</option>
                </select>
                <span className="text-[10px] text-[#78716C] mt-1 block">Language changes preserve your selected voice.</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5 flex items-center justify-between">
                  <span>TTS Voice Provider &amp; Model</span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-[#FF6A00] font-medium bg-[#FFF7ED] px-2 py-0.5 rounded-full border border-[#FFEDD5]">
                    <Lock className="w-2.5 h-2.5" /> Fixed
                  </span>
                </label>
                <div className="p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-xs space-y-1">
                  <div className="flex items-center justify-between text-[#292524]">
                    <span className="text-[#78716C] text-[11px]">Provider:</span>
                    <span className="font-semibold text-[#FF6A00]">ElevenLabs</span>
                  </div>
                  <div className="flex items-center justify-between text-[#292524]">
                    <span className="text-[#78716C] text-[11px]">Model:</span>
                    <span className="font-mono text-[11px] font-medium text-[#292524]">Eleven Multilingual v2</span>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#292524]">Voice Persona</label>
                  <button
                    type="button"
                    onClick={() => {
                      const v = resolveApprovedVoice(voiceId);
                      toggleAudioPreview(v.previewAudioUrl, v.id);
                    }}
                    className="text-[11px] font-semibold text-[#FF6A00] hover:text-[#E05D00] flex items-center gap-1 bg-[#FFF7ED] px-2 py-0.5 rounded-md border border-[#FFEDD5]"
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
                </div>
                <select
                  value={voiceId}
                  onChange={(e) => {
                    setVoiceId(e.target.value);
                    if (audioRef.current) {
                      audioRef.current.pause();
                      setPlayingVoiceId(null);
                    }
                  }}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                >
                  <optgroup label="Female">
                    <option value={APPROVED_ELEVENLABS_VOICES.zara.id}>
                      Zara — Soft, Professional and Gentle
                    </option>
                    <option value={APPROVED_ELEVENLABS_VOICES.tia_mirza.id}>
                      Tia Mirza — Crisp and Commanding
                    </option>
                  </optgroup>
                  <optgroup label="Male">
                    <option value={APPROVED_ELEVENLABS_VOICES.hemang.id}>
                      Hemang — Real Conversational Tone
                    </option>
                    <option value={APPROVED_ELEVENLABS_VOICES.vivek.id}>
                      Vivek — Real and Natural
                    </option>
                  </optgroup>
                </select>
              </div>
            </div>

            {/* 4 Voice Audition Cards */}
            <div className="space-y-2 pt-2">
              <label className="block text-xs font-semibold text-[#292524]">
                Available ElevenLabs Multilingual Voices (Click card to select or listen to sample)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {APPROVED_VOICE_LIST.map((v) => {
                  const isSelected = voiceId === v.id;
                  const isAudioPlaying = playingVoiceId === v.id;
                  return (
                    <div
                      key={v.id}
                      onClick={() => {
                        setVoiceId(v.id);
                      }}
                      className={`cursor-pointer p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                        isSelected
                          ? 'border-[#FF6A00] bg-[#FFF7ED] ring-1 ring-[#FF6A00]'
                          : 'border-[#E7E0D5] bg-[#F7F5F0] hover:bg-white hover:border-[#D6CBB8]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-4 h-4 mt-0.5 rounded-full border flex items-center justify-center ${
                            isSelected
                              ? 'border-[#FF6A00] bg-[#FF6A00]'
                              : 'border-[#A8A29E] bg-white'
                          }`}
                        >
                          {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#292524]">{v.displayName}</span>
                            <span
                              className={`text-[10px] font-medium px-1.5 py-0.2 rounded ${
                                v.gender === 'female'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                            >
                              {v.gender === 'female' ? 'Female' : 'Male'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#78716C] mt-0.5">{v.description}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleAudioPreview(v.previewAudioUrl, v.id);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-all ${
                          isAudioPlaying
                            ? 'bg-[#FF6A00] text-white border-[#FF6A00]'
                            : 'bg-white text-[#292524] border-[#E7E0D5] hover:border-[#FF6A00] hover:text-[#FF6A00]'
                        }`}
                        title={isAudioPlaying ? 'Stop Sample' : 'Play Sample'}
                      >
                        {isAudioPlaying ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current" />
                            <span className="text-[10px] font-semibold">Stop</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span className="text-[10px] font-semibold">Play Sample</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Speaking Rate */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-[#292524]">Speech Speed Rate</span>
                <span className="font-mono text-[#78716C]">{speakingRate}x</span>
              </div>
              <input
                type="range"
                min="0.8"
                max="1.3"
                step="0.05"
                value={speakingRate}
                onChange={(e) => setSpeakingRate(parseFloat(e.target.value))}
                className="w-full accent-[#FF6A00]"
              />
              <div className="flex justify-between text-[10px] text-[#78716C] mt-1">
                <span>0.8x (Unhurried, Polite)</span>
                <span>1.0x (Standard)</span>
                <span>1.3x (Fast Paced)</span>
              </div>
            </div>

            {/* Indic Pronunciation Dictionary */}
            <div className="pt-4 border-t border-[#E7E0D5] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#292524] flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#FF6A00]" />
                    Indian Pronunciation Engine
                  </h4>
                  <p className="text-[11px] text-[#78716C]">
                    Phonetic replacement dictionary for Indian cities, currency (&quot;₹45 Lakh&quot;), numbers, and local project names.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPronunciationList([...pronunciationList, { term: '', phonetic: '' }])}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#F7F5F0] hover:bg-[#F3F0E9] text-[#292524] border border-[#E7E0D5] flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Rule</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {pronunciationList.map((item, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Word (e.g. Indore)"
                      value={item.term}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPronunciationList((prev) => prev.map((p, i) => (i === idx ? { ...p, term: val } : p)));
                      }}
                      className="w-1/2 p-1.5 text-xs rounded-lg bg-white border border-[#E7E0D5] text-[#292524] font-mono focus:outline-none focus:border-[#FF6A00]"
                    />
                    <span className="text-[#78716C] text-xs">&rarr;</span>
                    <input
                      type="text"
                      placeholder="Phonetic (e.g. इन्दौर)"
                      value={item.phonetic}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPronunciationList((prev) => prev.map((p, i) => (i === idx ? { ...p, phonetic: val } : p)));
                      }}
                      className="w-1/2 p-1.5 text-xs rounded-lg bg-white border border-[#E7E0D5] text-[#FF6A00] font-mono focus:outline-none focus:border-[#FF6A00]"
                    />
                    <button
                      type="button"
                      onClick={() => setPronunciationList(pronunciationList.filter((_, i) => i !== idx))}
                      className="text-stone-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: INTELLIGENCE                                       */}
        {/* ========================================================= */}
        {activeTab === 2 && (
          <div className="space-y-6">
            <div className="border-b border-[#E7E0D5] pb-4">
              <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                <Brain className="w-4 h-4 text-[#FF6A00]" />
                LLM Provider &amp; Model Configuration (Centrally Managed)
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Azure OpenAI with model &ldquo;gpt-4.1-mini cluster&rdquo; is permanently locked as the dedicated reasoning engine for enterprise voice agents.
              </p>
            </div>

            {/* Locked Azure LLM Specification */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] relative overflow-hidden">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#292524]">LLM Provider</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-100 text-[#FF6A00] border border-orange-200">
                    <Lock className="w-3 h-3 text-[#FF6A00]" />
                    Fixed Platform Standard
                  </span>
                </div>
                <div className="text-sm font-bold text-[#292524]">Azure</div>
                <p className="text-[11px] text-[#78716C] mt-1">
                  Enterprise low-latency dedicated Azure OpenAI infrastructure with secure server-side credential isolation.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] relative overflow-hidden">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#292524]">Model &amp; Deployment</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-100 text-[#FF6A00] border border-orange-200">
                    <Lock className="w-3 h-3 text-[#FF6A00]" />
                    Fixed Platform Standard
                  </span>
                </div>
                <div className="text-sm font-bold text-[#292524] font-mono">gpt-4.1-mini cluster</div>
                <p className="text-[11px] text-[#78716C] mt-1">
                  Optimized for real-time natural turn-taking, prompt instruction following, and multilingual Hindi-English synthesis.
                </p>
              </div>
            </div>

            {/* Model Generation Parameters */}
            <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#292524]">Temperature (Creativity vs Adherence)</span>
                  <span className="font-mono text-[#78716C]">{temperature}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-[#FF6A00]"
                />
                <div className="flex justify-between text-[10px] text-[#78716C] mt-1">
                  <span>0.0 (Strict script following)</span>
                  <span className="text-[#FF6A00] font-medium">0.15 (Voice AI Standard)</span>
                  <span>1.0 (Creative conversation)</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#292524]">Maximum Tokens per LLM Output</span>
                  <span className="font-mono text-[#78716C]">{maxTokens} tokens</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="4000"
                  step="25"
                  value={maxTokens}
                  onChange={(e) => setMaxTokens(parseInt(e.target.value))}
                  className="w-full accent-[#FF6A00]"
                />
                <p className="text-[10px] text-[#78716C] mt-1">
                  Standard: 300 tokens. Keeps phone responses concise, conversational, and eliminates caller wait times.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: KNOWLEDGE BASE                                     */}
        {/* ========================================================= */}
        {activeTab === 3 && (
          <div className="space-y-6">
            <div className="border-b border-[#E7E0D5] pb-4">
              <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#FF6A00]" />
                Grounding Knowledge Base &amp; Business Documents
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Attach property brochures, company FAQs, and product URLs to ground the voice agent in verified facts.
              </p>
            </div>

            {/* Ingest new URL */}
            <form onSubmit={handleAddKnowledgeUrl} className="flex gap-2">
              <input
                type="url"
                placeholder="https://yourcompany.com/faqs or project brochure URL..."
                value={newUrlInput}
                onChange={(e) => setNewUrlInput(e.target.value)}
                className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
              />
              <button
                type="submit"
                disabled={addingSource || !newUrlInput.trim()}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white shadow-xs disabled:opacity-50"
              >
                {addingSource ? 'Ingesting...' : 'Add Knowledge URL'}
              </button>
            </form>

            {/* Available knowledge sources */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#292524]">Select Attached Knowledge Documents</h4>
              {loadingKnowledge ? (
                <div className="p-8 text-center text-xs text-[#78716C]">Loading knowledge library...</div>
              ) : knowledgeSources.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-[#E7E0D5] rounded-2xl bg-[#F7F5F0] text-xs text-[#78716C]">
                  No knowledge documents uploaded yet. You can add public URLs above or configure documents via workspace knowledge.
                </div>
              ) : (
                <div className="space-y-2">
                  {knowledgeSources.map((doc: any) => {
                    const isAttached = associatedKnowledgeIds.includes(doc.id);
                    return (
                      <div
                        key={doc.id}
                        onClick={() => {
                          setAssociatedKnowledgeIds((prev) =>
                            isAttached ? prev.filter((id) => id !== doc.id) : [...prev, doc.id]
                          );
                        }}
                        className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between transition-all ${
                          isAttached
                            ? 'bg-orange-50/50 border-orange-300 text-[#292524]'
                            : 'bg-[#F7F5F0] border-[#E7E0D5] text-[#78716C] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isAttached}
                            onChange={() => {}}
                            className="w-4 h-4 accent-[#FF6A00] rounded"
                          />
                          <div>
                            <div className="text-xs font-bold text-[#292524]">{doc.title || doc.name || 'Document'}</div>
                            <div className="text-[10px] text-[#78716C]">{doc.source_type || 'PDF/WEB'} • Status: {doc.status || 'READY'}</div>
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#E7E0D5]">
                          {doc.chunks_count || 12} chunks indexed
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: CALLING                                            */}
        {/* ========================================================= */}
        {activeTab === 4 && (
          <div className="space-y-6">
            <div className="border-b border-[#E7E0D5] pb-4">
              <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-[#FF6A00]" />
                Calling Windows, TRAI Boundaries &amp; Telephony Routing
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Set statutory Indian calling hours (09:00 AM - 07:00 PM IST), permitted days, and automated retry limits.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">Calling Timezone</label>
                <input
                  type="text"
                  value={callingTimezone}
                  disabled
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-[#292524] cursor-not-allowed font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">Telephony Carrier Routing</label>
                <select
                  value={telephonyProvider}
                  onChange={(e) => setTelephonyProvider(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                >
                  <option value="bolna_sip">Bolna Enterprise SIP Trunking (India Domestic)</option>
                  <option value="twilio_in">Twilio India Regional Trunk</option>
                  <option value="tatatele">Tata Teleservices Direct DLT</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">Daily Calling Start (IST)</label>
                <input
                  type="time"
                  value={callingHoursStart}
                  onChange={(e) => setCallingHoursStart(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">Daily Calling End (IST)</label>
                <input
                  type="time"
                  value={callingHoursEnd}
                  onChange={(e) => setCallingHoursEnd(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524]"
                />
              </div>
            </div>

            {/* Allowed Calling Days */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#292524]">
                Permitted Calling Days (TRAI Compliance Enforced)
              </label>
              <div className="flex flex-wrap gap-2 text-xs">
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
                          ? 'bg-[#FF6A00] text-white border-[#FF6A00] shadow-xs'
                          : 'bg-[#F7F5F0] text-[#78716C] border-[#E7E0D5] hover:text-[#292524]'
                      }`}
                    >
                      {day.substring(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Voicemail & Answering Machine Detection */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5]">
              <div>
                <div className="text-xs font-semibold text-[#292524]">Answering Machine &amp; IVR Detection</div>
                <div className="text-[11px] text-[#78716C]">
                  Automatically disconnect if voicemail beep or automated telco announcement is detected.
                </div>
              </div>
              <input
                type="checkbox"
                checked={voicemailDetection}
                onChange={(e) => setVoicemailDetection(e.target.checked)}
                className="w-4 h-4 accent-[#FF6A00] rounded"
              />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 6: ENGINE                                             */}
        {/* ========================================================= */}
        {activeTab === 5 && (
          <div className="space-y-6">
            <div className="border-b border-[#E7E0D5] pb-4">
              <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-[#FF6A00]" />
                Voice Pipeline Engine, Interruption &amp; Latency Controls
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Enterprise low-latency voice pipeline with locked standard parameters and operational controls.
              </p>
            </div>

            {/* Locked Standard Engine Parameters Card */}
            <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#292524] flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#FF6A00]" />
                  Standard Pipeline Engine Configuration (Fixed)
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-100 text-[#FF6A00] border border-orange-200">
                  <Lock className="w-3 h-3 text-[#FF6A00]" />
                  System Optimized
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-white border border-[#E7E0D5]">
                  <div className="text-[10px] text-[#78716C]">Audio Format</div>
                  <div className="font-semibold text-[#292524]">WAV (PCM 16-bit)</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E7E0D5]">
                  <div className="text-[10px] text-[#78716C]">Audio Streaming</div>
                  <div className="font-semibold text-[#292524]">Enabled (Stream: true)</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E7E0D5]">
                  <div className="text-[10px] text-[#78716C]">Buffer Size</div>
                  <div className="font-semibold text-[#292524]">100 bytes (Ultra low-jitter)</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E7E0D5]">
                  <div className="text-[10px] text-[#78716C]">Latency Optimization</div>
                  <div className="font-semibold text-[#292524]">Active (optimize_latency: true)</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E7E0D5]">
                  <div className="text-[10px] text-[#78716C]">Incremental Delay</div>
                  <div className="font-semibold text-[#292524]">900ms</div>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-[#E7E0D5]">
                  <div className="text-[10px] text-[#78716C]">Welcome Delay</div>
                  <div className="font-semibold text-[#292524]">800ms (Carrier click suppress)</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">
                  Interruption Handling Sensitivity
                </label>
                <select
                  value={interruptionSensitivity}
                  onChange={(e) => setInterruptionSensitivity(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                >
                  <option value="low">Low (Agent rarely stops speaking)</option>
                  <option value="medium">Medium (Standard natural conversation)</option>
                  <option value="high">High (Instantly pauses whenever user makes a sound)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">
                  Endpointing Speech Pause (ms)
                </label>
                <input
                  type="number"
                  min="200"
                  max="1500"
                  step="50"
                  value={endpointingDelayMs}
                  onChange={(e) => setEndpointingDelayMs(parseInt(e.target.value))}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524]"
                />
                <p className="text-[10px] text-[#78716C] mt-1">Recommended: 250ms - 500ms for Indian cadence.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">
                  Silence Check-in Timeout (ms)
                </label>
                <input
                  type="number"
                  min="1500"
                  max="8000"
                  step="500"
                  value={silenceTimeout}
                  onChange={(e) => setSilenceTimeout(parseInt(e.target.value))}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524]"
                />
                <p className="text-[10px] text-[#78716C] mt-1">Time to wait before agent prompts &quot;Are you still there?&quot;</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#292524] mb-1.5">
                  Max Call Duration Limit (Seconds)
                </label>
                <input
                  type="number"
                  min="60"
                  max="1800"
                  step="60"
                  value={maxCallDuration}
                  onChange={(e) => setMaxCallDuration(parseInt(e.target.value))}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524]"
                />
                <p className="text-[10px] text-[#78716C] mt-1">600s = 10 minutes maximum duration.</p>
              </div>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5]">
              <div>
                <div className="text-xs font-semibold text-[#292524]">DeepFilterNet Background Noise Suppression</div>
                <div className="text-[11px] text-[#78716C]">
                  Filter out Indian traffic, horns, and ambient street noise from caller audio.
                </div>
              </div>
              <input
                type="checkbox"
                checked={noiseCancellation}
                onChange={(e) => setNoiseCancellation(e.target.checked)}
                className="w-4 h-4 accent-[#FF6A00] rounded"
              />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 7: TOOLS & TRANSFER                                   */}
        {/* ========================================================= */}
        {activeTab === 6 && (
          <div className="space-y-6">
            <div className="border-b border-[#E7E0D5] pb-4">
              <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#FF6A00]" />
                Call Transfer, Human Handoff &amp; Calendar Booking
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Enable live telephony transfer to human sales executives and automated calendar appointment scheduling.
              </p>
            </div>

            {/* Call Transfer (Task 2: Real Bolna Function Tool) */}
            <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-[#292524] flex items-center gap-2">
                      <PhoneForwarded className="w-4 h-4 text-[#FF6A00]" />
                      Live Call Transfer to Human Manager
                    </h4>
                    {/* Remote Sync Status Badge */}
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        !enableTransferTool
                          ? 'bg-stone-100 text-stone-600 border-stone-200'
                          : transferSyncStatus === 'SYNCED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : transferSyncStatus === 'FAILED'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {enableTransferTool ? (
                        transferSyncStatus === 'SYNCED' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Bolna Tool Synced
                          </>
                        ) : transferSyncStatus === 'FAILED' ? (
                          <>
                            <AlertCircle className="w-3 h-3 text-rose-600" />
                            Sync Mismatch
                          </>
                        ) : (
                          <>
                            <RotateCw className="w-3 h-3 text-amber-600" />
                            Pending Sync
                          </>
                        )
                      ) : (
                        'Tool Disabled'
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#78716C] mt-0.5">
                    Configures Bolna&apos;s real-time function tool to seamlessly transfer the live call to a human representative or SIP trunk.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={enableTransferTool}
                  onChange={(e) => setEnableTransferTool(e.target.checked)}
                  className="w-4 h-4 accent-[#FF6A00] rounded cursor-pointer"
                />
              </div>

              {enableTransferTool && (
                <div className="space-y-4 pt-2 border-t border-[#E7E0D5]">
                  {/* Quick Preset Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pb-1">
                    <span className="text-[11px] font-semibold text-[#292524]">Quick Presets:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTransferPrompt("Transfer the call to our sales team when the customer asks to speak with sales, asks for pricing/plot confirmation, or says 'मुझे सेल्स टीम से बात करनी है' / 'Main sales team se baat karna chahta hoon'.");
                        setTransferPreToolMessage("बिल्कुल जी! मैं आपकी कॉल सेल्स टीम से कनेक्ट करवा रही हूँ। कृपया थोड़ी देर लाइन पर बने रहिए।");
                        toast.success("Loaded Sales Team (Hindi) transfer preset");
                      }}
                      className="px-2.5 py-1 text-[10px] font-semibold rounded-lg bg-orange-50 hover:bg-orange-100 text-[#FF6A00] border border-orange-200 transition-colors"
                    >
                      🚀 Sales Team (Hindi)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTransferPrompt("Transfer the call to our senior manager when customer insists on speaking with manager, human supervisor, or says 'अपने मैनेजर से बात कराओ' / 'Connect me to manager'.");
                        setTransferPreToolMessage("जी ज़रूर! मैं आपकी कॉल हमारे मैनेजर से कनेक्ट कर रही हूँ। कृपया थोड़ी देर लाइन पर बने रहिए।");
                        toast.success("Loaded Manager Escalation (Hindi) preset");
                      }}
                      className="px-2.5 py-1 text-[10px] font-semibold rounded-lg bg-stone-100 hover:bg-stone-200 text-[#292524] border border-[#E7E0D5] transition-colors"
                    >
                      👔 Manager Escalation
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTransferPrompt("Transfer the call to human representative when customer requests human support, specialist assistance, or explicit transfer.");
                        setTransferPreToolMessage("Sure, I'll transfer the call for you right away. Please wait a moment while I connect you.");
                        toast.success("Loaded Human Specialist (English) preset");
                      }}
                      className="px-2.5 py-1 text-[10px] font-semibold rounded-lg bg-stone-100 hover:bg-stone-200 text-[#292524] border border-[#E7E0D5] transition-colors"
                    >
                      🌐 Human Agent (English)
                    </button>
                  </div>

                  {/* B. Description (Prompt) */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-[#292524]">
                        Tool Description &amp; LLM Transfer Instructions (Prompt)
                      </label>
                      <span className="text-[10px] text-[#78716C]">Evaluated by reasoning engine</span>
                    </div>
                    <textarea
                      rows={3}
                      value={transferPrompt}
                      onChange={(e) => setTransferPrompt(e.target.value)}
                      placeholder="Transfer the call to a human representative when the customer explicitly requests human assistance, when the customer requires a specialized representative, or when the issue cannot be resolved by the AI agent. Do not transfer without a valid reason."
                      className="w-full p-2.5 font-sans text-xs leading-relaxed rounded-xl border border-[#E7E0D5] bg-white text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00]"
                    />
                    <p className="text-[10px] text-[#78716C]">
                      Explains to the LLM agent exactly when and why to trigger the telephony transfer action during the call.
                    </p>
                  </div>

                  {/* C. Transfer Destination & D. Pre-tool Message */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Destination Selection */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-[#292524]">
                          Transfer Destination
                        </label>
                        <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-[#E7E0D5] text-[10px]">
                          <button
                            type="button"
                            onClick={() => setTransferDestType('PHONE')}
                            className={`px-2 py-0.5 rounded transition-colors ${
                              transferDestType === 'PHONE'
                                ? 'bg-[#FF6A00] text-white font-semibold'
                                : 'text-[#78716C] hover:text-[#292524]'
                            }`}
                          >
                            Phone Number
                          </button>
                          <button
                            type="button"
                            onClick={() => setTransferDestType('SIP')}
                            className={`px-2 py-0.5 rounded transition-colors ${
                              transferDestType === 'SIP'
                                ? 'bg-[#FF6A00] text-white font-semibold'
                                : 'text-[#78716C] hover:text-[#292524]'
                            }`}
                          >
                            SIP Trunk URI
                          </button>
                        </div>
                      </div>

                      {transferDestType === 'PHONE' ? (
                        <>
                          <input
                            type="tel"
                            value={transferDestination}
                            onChange={(e) => setTransferDestination(e.target.value)}
                            placeholder="+919876543210"
                            className={`w-full px-3 py-2 text-xs rounded-xl bg-white border ${
                              transferDestination && !/^\+[1-9]\d{6,14}$/.test(transferDestination.trim())
                                ? 'border-amber-400 focus:ring-amber-400'
                                : 'border-[#E7E0D5] focus:ring-[#FF6A00]'
                            } text-[#292524] font-mono`}
                          />
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-[#78716C]">International E.164 format with country code</span>
                            {transferDestination && /^\+[1-9]\d{6,14}$/.test(transferDestination.trim()) ? (
                              <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                                <CheckCircle2 className="w-3 h-3" /> Valid Phone
                              </span>
                            ) : (
                              <span className="text-amber-600 font-medium">Must start with +91...</span>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={transferDestination}
                            onChange={(e) => setTransferDestination(e.target.value)}
                            placeholder="sip:sales@sip.provider.com"
                            className={`w-full px-3 py-2 text-xs rounded-xl bg-white border ${
                              transferDestination && !/^sips?:.+/.test(transferDestination.trim())
                                ? 'border-amber-400 focus:ring-amber-400'
                                : 'border-[#E7E0D5] focus:ring-[#FF6A00]'
                            } text-[#292524] font-mono`}
                          />
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-[#78716C]">Standard SIP trunk URI (sip:user@host)</span>
                            {transferDestination && /^sips?:.+/.test(transferDestination.trim()) ? (
                              <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                                <CheckCircle2 className="w-3 h-3" /> Valid SIP URI
                              </span>
                            ) : (
                              <span className="text-amber-600 font-medium">Must start with sip:</span>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {/* D. Pre-tool Message */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-[#292524]">
                        Pre-tool Announcement Message (Spoken before Transfer)
                      </label>
                      <input
                        type="text"
                        value={transferPreToolMessage}
                        onChange={(e) => setTransferPreToolMessage(e.target.value)}
                        placeholder="Sure, I'll transfer the call for you. Please wait a moment."
                        className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                      />
                      <p className="text-[10px] text-[#78716C]">
                        Delivered spoken to the customer before the telephony bridging handoff executes.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Appointment Booking */}
            <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#292524] flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#FF6A00]" />
                    Calendar Appointment &amp; Site Visit Scheduling
                  </h4>
                  <p className="text-[11px] text-[#78716C]">
                    Allow agent to confirm meeting slots and record appointments directly into your CRM.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={enableAppointmentTool}
                  onChange={(e) => setEnableAppointmentTool(e.target.checked)}
                  className="w-4 h-4 accent-[#FF6A00] rounded"
                />
              </div>

              {enableAppointmentTool && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#292524] mb-1">
                      Working Hours Start
                    </label>
                    <input
                      type="time"
                      value={calendarWorkingHoursStart}
                      onChange={(e) => setCalendarWorkingHoursStart(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#292524] mb-1">
                      Working Hours End
                    </label>
                    <input
                      type="time"
                      value={calendarWorkingHoursEnd}
                      onChange={(e) => setCalendarWorkingHoursEnd(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 8: EXTRACTIONS & WEBHOOKS                             */}
        {/* ========================================================= */}
        {activeTab === 7 && (
          <div className="space-y-6">
            <div className="border-b border-[#E7E0D5] pb-4">
              <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#FF6A00]" />
                Lead Data Extraction Schemas &amp; Real-time Webhooks
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Define structured parameters extracted from completed call transcripts and configure webhook payload delivery.
              </p>
            </div>

            {/* Dynamic Extraction Schema Builder */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#292524]">Extracted Lead Schema Fields</h4>
                  <p className="text-[11px] text-[#78716C]">The AI engine extracts these exact keys from the post-call audio transcript.</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setExtractions([
                      ...extractions,
                      { key: `field_${extractions.length + 1}`, description: 'New field description', type: 'string', required: false },
                    ])
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#F7F5F0] hover:bg-[#F3F0E9] text-[#292524] border border-[#E7E0D5] flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Field</span>
                </button>
              </div>

              <div className="space-y-2">
                {extractions.map((field, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs">
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        value={field.key}
                        placeholder="field_key"
                        onChange={(e) => {
                          const val = e.target.value;
                          setExtractions((prev) => prev.map((f, i) => (i === idx ? { ...f, key: val } : f)));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E0D5] text-[#292524] font-mono"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={field.description}
                        placeholder="Field description"
                        onChange={(e) => {
                          const val = e.target.value;
                          setExtractions((prev) => prev.map((f, i) => (i === idx ? { ...f, description: val } : f)));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E0D5] text-[#292524]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <select
                        value={field.type}
                        onChange={(e) => {
                          const val = e.target.value;
                          setExtractions((prev) => prev.map((f, i) => (i === idx ? { ...f, type: val } : f)));
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-white border border-[#E7E0D5] text-[#292524]"
                      >
                        <option value="string">String</option>
                        <option value="number">Number</option>
                        <option value="boolean">Boolean</option>
                      </select>
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setExtractions(extractions.filter((_, i) => i !== idx))}
                        className="text-stone-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Webhook Configuration */}
            <div className="pt-4 border-t border-[#E7E0D5] space-y-4">
              <h4 className="text-xs font-bold text-[#292524]">Real-time Call Completion Webhook</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#292524] mb-1.5">
                    Webhook Destination URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://crm.yourcompany.in/webhooks/call-completed"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#292524] mb-1.5">
                    Webhook Secret Token
                  </label>
                  <input
                    type="text"
                    placeholder="whsec_abc123..."
                    value={webhookSecret}
                    onChange={(e) => setWebhookSecret(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] font-mono focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-[11px] text-[#78716C] flex items-center gap-2">
                <Info className="w-3.5 h-3.5 text-[#FF6A00] shrink-0" />
                <span>Payload includes call ID, duration, audio recording URL, full transcript, sentiment score, and all extracted schema keys.</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}