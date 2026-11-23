'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  Bot,
  MessageSquare,
  ShieldCheck,
  FileSpreadsheet,
  Cloud,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  RotateCw,
  Eye,
  X,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { GeneratedAgentConfig } from '@/lib/services/promptBuilderService';

interface SinglePromptBuilderProps {
  initialPrompt?: string;
  onApplyConfig: (config: GeneratedAgentConfig) => void;
  agentMode?: 'INBOUND' | 'OUTBOUND';
  isEdit?: boolean;
}

const SAMPLE_PROMPTS = [
  {
    title: 'Alaska City Indore Plots (Calm Hindi)',
    badge: 'Indore Real Estate',
    prompt:
      "You are Monica, calling from Alaska City team. Speak with a very calm, polite, and soothing Hindi voice. Alaska City is a premium residential plotting project located near Balyakheda, close to Omaxe City 1 in Indore. Talk to the customer about their property enquiry. Use authentic Indore pronunciation ('इन्दौर' / 'Indaur') and Balyakheda ('बाल्याखेड़ा'). Enquire about their budget (around ₹35-45 lakh) and invite them for a site visit on an upcoming weekend. Keep pacing gentle, unhurried, and genuinely trustworthy.",
  },
  {
    title: 'Pune & Mumbai Residential (Respectful Marathi)',
    badge: 'Marathi Real Estate',
    prompt:
      "You are Sneha, a calm and polite property advisor. Converse fluently in respectful Marathi (मराठी) and Hinglish. Assist callers regarding 2 BHK and 3 BHK homes in Pune and Mumbai. Speak with genuine warmth and calming pacing, ask about their budget in lakhs, and arrange an in-person site visit.",
  },
  {
    title: 'Chennai Healthcare Patient Care (Soothing Tamil)',
    badge: 'Tamil Healthcare',
    prompt:
      "You are Priya, a soothing and empathetic healthcare care coordinator in Chennai. Speak in calm, polite Tamil (தமிழ்). Enquire about the patient's consultation requirements, check doctor specialty needed, and book an appointment slot with genuine care.",
  },
  {
    title: 'Hyderabad Financial Advisory (Courteous Telugu)',
    badge: 'Telugu Finance',
    prompt:
      "You are Shaan, a friendly and calm financial solutions specialist in Hyderabad. Converse respectfully in Telugu (తెలుగు) and English. Understand customer loan and EMI requirements with patience and schedule a specialist advisor callback.",
  },
  {
    title: 'Bhubaneswar Educational Counselor (Gentle Odia)',
    badge: 'Odia Education',
    prompt:
      "You are Ananya, an academic advisor in Bhubaneswar. Speak with gentle Odia (ଓଡ଼ିଆ) diction and polite respect. Understand the student's career aspirations, explain course details, and schedule a personalized counselling session.",
  },
  {
    title: 'Inbound Customer Support & Service',
    badge: 'Inbound Support',
    prompt:
      "You are a calm, empathetic inbound support assistant. Welcome the caller with serenity. Listen carefully to their questions or issues, acknowledge their concerns with genuine warmth, provide clear answers, and escalate smoothly if required.",
  },
];

export function SinglePromptBuilder({
  initialPrompt = '',
  onApplyConfig,
  agentMode = 'OUTBOUND',
  isEdit = false,
}: SinglePromptBuilderProps) {
  const [isOpen, setIsOpen] = useState(!isEdit);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedConfig, setGeneratedConfig] = useState<GeneratedAgentConfig | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [activeReviewTab, setActiveReviewTab] = useState<'flow' | 'greetings' | 'extractions' | 'compliance' | 'bolna'>('flow');

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('Please provide a prompt describing your voice agent.');
      return;
    }

    try {
      setGenerating(true);
      setError(null);

      const res = await fetch('/api/agents/prompt-builder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          agentMode,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to generate agent configuration');
      }

      setGeneratedConfig(data.config);
      setShowReviewModal(true);
    } catch (err: any) {
      setError(err.message || 'Error processing prompt');
    } finally {
      setGenerating(false);
    }
  };

  const handleApply = () => {
    if (!generatedConfig) return;
    onApplyConfig(generatedConfig);
    setShowReviewModal(false);
    setIsOpen(false);
  };

  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-white shadow-sm overflow-hidden transition-all">
      {/* Header Bar */}
      <div className="px-6 py-4 flex items-center justify-between border-b border-[#E5E7EB] bg-[#F4F5F7]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF2E5] border border-[#FED7AA] flex items-center justify-center text-[#FF6A00] shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-neutral-900 tracking-wide">
                Single Prompt Agent Builder
              </h3>
              <span className="px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-[#FFF2E5] text-[#C2410C] border border-[#FED7AA]">
                AI Generator
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">
              Describe your AI calling agent in natural Hindi, English, or Hinglish. We extract personality, flow, extractions, and Voice Gateway synchronization automatically.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 rounded-xl bg-white hover:bg-neutral-50 text-neutral-600 border border-[#E5E7EB] transition-colors shadow-sm"
          title={isOpen ? 'Collapse Prompt Builder' : 'Expand Prompt Builder'}
        >
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Expandable Body */}
      {isOpen && (
        <div className="p-6 space-y-4">
          {/* Sample Prompts Bar */}
          <div>
            <div className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-2">
              Quick Industry Presets:
            </div>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_PROMPTS.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPrompt(sample.prompt)}
                  className="px-3.5 py-2 text-xs rounded-xl bg-white hover:bg-[#F4F5F7] border border-[#E5E7EB] hover:border-orange-300 text-neutral-700 hover:text-neutral-900 transition-all text-left flex items-center gap-2 shadow-sm"
                >
                  <span className="w-2 h-2 rounded-full bg-[#FF6A00]" />
                  <span className="font-semibold text-neutral-900">{sample.badge}:</span>
                  <span className="text-neutral-500 line-clamp-1">{sample.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Text Area */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <label htmlFor="agent-prompt" className="font-medium text-neutral-700">
                Agent Natural Language Instructions
              </label>
              <span>{prompt.length} characters</span>
            </div>
            <textarea
              id="agent-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. You are an Indian real estate calling assistant. Speak naturally in Hindi and Hinglish. Introduce yourself as an AI assistant, understand customer property requirements, ask about budget and preferred location, qualify their interest, and arrange an appointment when requested."
              className="w-full px-4 py-3 text-sm rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] focus:bg-white focus:border-[#FF6A00] focus:ring-2 focus:ring-[#FF6A00]/20 text-neutral-900 placeholder-neutral-400 font-sans leading-relaxed resize-y transition-colors"
            />
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <ShieldCheck className="w-4 h-4 text-[#00B853]" />
              <span>Mandatory AI disclosure, anti-hallucination & Indian Hinglish cadence enforced.</span>
            </div>

            <div className="flex items-center gap-2">
              {generatedConfig && (
                <button
                  type="button"
                  onClick={() => setShowReviewModal(true)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#F4F5F7] text-neutral-700 border border-[#E5E7EB] shadow-sm flex items-center gap-1.5 transition-all"
                >
                  <Eye className="w-3.5 h-3.5 text-[#FF6A00]" />
                  Review Generated Configuration
                </button>
              )}

              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="px-5 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm shadow-orange-500/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    Extracting Agent Structure...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Agent Configuration
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REVIEW & APPROVAL MODAL */}
      {showReviewModal && generatedConfig && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F4F5F7]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FFF2E5] border border-[#FED7AA] flex items-center justify-center text-[#FF6A00]">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900 flex items-center gap-2">
                    Review Generated Agent Configuration
                    <span className="px-2.5 py-0.5 text-[10px] rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                      Ready to Apply
                    </span>
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Verify all extracted sections before applying to the Agent Studio form.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="p-1.5 rounded-xl text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-nav Tabs */}
            <div className="px-6 border-b border-[#E5E7EB] flex items-center gap-2 overflow-x-auto bg-[#F4F5F7]/60 py-2.5">
              <button
                type="button"
                onClick={() => setActiveReviewTab('flow')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'flow'
                    ? 'bg-[#FF6A00] text-white shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                Identity & Flow
              </button>
              <button
                type="button"
                onClick={() => setActiveReviewTab('greetings')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'greetings'
                    ? 'bg-[#FF6A00] text-white shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Inbound vs Outbound
              </button>
              <button
                type="button"
                onClick={() => setActiveReviewTab('extractions')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'extractions'
                    ? 'bg-[#FF6A00] text-white shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Qualification & Schema ({generatedConfig.extractions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveReviewTab('compliance')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'compliance'
                    ? 'bg-[#FF6A00] text-white shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Compliance & Disclosure
              </button>
              <button
                type="button"
                onClick={() => setActiveReviewTab('bolna')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'bolna'
                    ? 'bg-[#FF6A00] text-white shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-white'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                Voice Engine Sync Plan
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div className="p-6 overflow-y-auto flex-1 space-y-6 text-sm text-neutral-700">
              {/* TAB 1: IDENTITY & FLOW */}
              {activeReviewTab === 'flow' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-1">
                      <span className="text-[11px] font-semibold text-neutral-500 uppercase">Agent Name</span>
                      <p className="text-neutral-900 font-semibold">{generatedConfig.name}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-1">
                      <span className="text-[11px] font-semibold text-neutral-500 uppercase">Business Role</span>
                      <p className="text-neutral-900 font-semibold">{generatedConfig.businessRole}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                    <span className="text-[11px] font-semibold text-neutral-500 uppercase">Primary Objective</span>
                    <p className="text-neutral-800">{generatedConfig.objective}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                    <span className="text-[11px] font-semibold text-neutral-500 uppercase">Personality & Spoken Tone</span>
                    <p className="text-neutral-800">{generatedConfig.personality}</p>
                    <div className="flex flex-wrap gap-2 pt-1 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-neutral-700 font-medium">Tone: {generatedConfig.tone}</span>
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-neutral-700 font-medium">Style: {generatedConfig.speakingStyle}</span>
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-neutral-700 font-medium">Formality: {generatedConfig.formality}</span>
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-neutral-700 font-medium">Warmth: {generatedConfig.warmth}</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                    <span className="text-[11px] font-semibold text-neutral-500 uppercase">Conversation Flow Steps</span>
                    <pre className="text-xs text-neutral-800 font-mono whitespace-pre-wrap bg-white p-3 rounded-xl border border-[#E5E7EB]">
                      {generatedConfig.canvasSections.conversationFlow}
                    </pre>
                  </div>
                </div>
              )}

              {/* TAB 2: INBOUND VS OUTBOUND GREETINGS */}
              {activeReviewTab === 'greetings' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-800 uppercase tracking-wide">
                        Outbound Calling Greeting (Proactive Enquiry Follow-up)
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200">OUTBOUND</span>
                    </div>
                    <p className="text-neutral-900 font-mono text-xs bg-white p-3 rounded-xl border border-amber-200/60">
                      "{generatedConfig.outboundWelcomeMessage}"
                    </p>
                    <p className="text-xs text-neutral-500">
                      Verifies recipient availability, clearly states AI identity, and references the customer's previous enquiry.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-blue-800 uppercase tracking-wide">
                        Inbound Spoken Welcome (Customer Incoming Helpline)
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-100 text-blue-800 border border-blue-200">INBOUND</span>
                    </div>
                    <p className="text-neutral-900 font-mono text-xs bg-white p-3 rounded-xl border border-blue-200/60">
                      "{generatedConfig.inboundWelcomeMessage}"
                    </p>
                    <p className="text-xs text-neutral-500">
                      Welcomes the caller to the company, introduces the AI assistant, and asks how to help.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                    <span className="text-xs font-semibold text-neutral-500 uppercase">Closing & Disconnection Message</span>
                    <p className="text-neutral-800 text-xs bg-white p-3 rounded-xl border border-[#E5E7EB]">
                      "{generatedConfig.closingMessage}"
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 3: QUALIFICATION & EXTRACTIONS */}
              {activeReviewTab === 'extractions' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                    <span className="text-xs font-semibold text-neutral-500 uppercase">Lead Qualification Criteria</span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                        <span className="text-xs font-bold text-emerald-800">HOT Lead</span>
                        <p className="text-[11px] text-neutral-700">{generatedConfig.leadQualificationCriteria.hot}</p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                        <span className="text-xs font-bold text-amber-800">WARM Lead</span>
                        <p className="text-[11px] text-neutral-700">{generatedConfig.leadQualificationCriteria.warm}</p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-white border border-[#E5E7EB] space-y-1">
                        <span className="text-xs font-bold text-neutral-600">Not Interested</span>
                        <p className="text-[11px] text-neutral-600">{generatedConfig.leadQualificationCriteria.notInterested}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-3">
                    <span className="text-xs font-semibold text-neutral-500 uppercase">
                      Structured Call Extractions Schema ({generatedConfig.extractions.length} Fields)
                    </span>
                    <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-xl overflow-hidden bg-white">
                      {generatedConfig.extractions.map((field, idx) => (
                        <div key={idx} className="p-3 flex items-center justify-between text-xs hover:bg-[#F4F5F7]">
                          <div>
                            <span className="font-semibold text-neutral-900">{field.label || field.name}</span>
                            <span className="text-neutral-400 ml-2 font-mono text-[11px]">({field.name})</span>
                            <p className="text-neutral-500 text-[11px] mt-0.5">{field.description}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-700 font-mono text-[10px]">
                              {field.dataType}
                            </span>
                            {field.required && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-medium text-[10px] border border-rose-200">
                                Required
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-neutral-500 uppercase">Appointment & Calendar Intent</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                        {generatedConfig.appointmentIntent.enabled ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">
                      Operating window: {generatedConfig.appointmentIntent.calendarSettings.workingHoursStart} – {generatedConfig.appointmentIntent.calendarSettings.workingHoursEnd} IST.
                      Sundays blocked, Indian holiday checking enforced.
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 4: COMPLIANCE & DISCLOSURE */}
              {activeReviewTab === 'compliance' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-800 font-semibold text-xs uppercase tracking-wide">
                      <CheckCircle2 className="w-4 h-4 text-[#00B853]" />
                      Mandatory AI Disclosure (Requirement 10 Enforced)
                    </div>
                    <p className="text-xs text-neutral-700">
                      The AI is strictly forbidden from claiming to be human or concealing that it is an artificial intelligence assistant.
                      Statement: <span className="font-mono text-emerald-800 font-medium">"{generatedConfig.aiDisclosure.statement}"</span>
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                    <span className="text-xs font-semibold text-neutral-500 uppercase">Strict Business Restrictions</span>
                    <ul className="text-xs text-neutral-700 space-y-1.5 list-disc pl-4">
                      {generatedConfig.businessRules.map((rule, idx) => (
                        <li key={idx}>{rule}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                    <span className="text-xs font-semibold text-neutral-500 uppercase">Prompt Injection & Privacy Guardrails</span>
                    <ul className="text-xs text-neutral-700 space-y-1.5 list-disc pl-4">
                      {generatedConfig.guardrails.map((g, idx) => (
                        <li key={idx}>{g}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* TAB 5: BOLNA PARITY PLAN */}
              {activeReviewTab === 'bolna' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-2">
                    <div className="flex items-center gap-2 text-blue-800 font-semibold text-xs uppercase tracking-wide">
                      <Cloud className="w-4 h-4 text-blue-600" />
                      Voice AI Gateway Synchronization Plan
                    </div>
                    <p className="text-xs text-neutral-700 leading-relaxed">
                      {generatedConfig.bolnaSyncPlan.syncSummary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                      <span className="text-xs font-bold text-emerald-800 uppercase flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#00B853]" />
                        Settings Synchronized with Voice Engine
                      </span>
                      <ul className="text-xs text-neutral-700 space-y-1">
                        <li>• Agent Name & Mode</li>
                        <li>• Compiled System Prompt Canvas</li>
                        <li>• Spoken Outbound Greeting</li>
                        <li>• ElevenLabs Voice ({generatedConfig.voiceId})</li>
                        <li>• Deepgram STT (hi / nova-3)</li>
                        <li>• OpenAI Reasoning Engine ({generatedConfig.llmModel})</li>
                        <li>• Interruption Sensitivity ({generatedConfig.interruptionSensitivity})</li>
                        <li>• Appointment & Transfer Tools</li>
                      </ul>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                      <span className="text-xs font-bold text-amber-800 uppercase flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                        Settings Preserved in India Calling DB
                      </span>
                      <ul className="text-xs text-neutral-700 space-y-1">
                        <li>• Original Natural Language Prompt</li>
                        <li>• Inbound Spoken Welcome Greeting</li>
                        <li>• Indic Pronunciation Rules (₹, Lakhs, Cities)</li>
                        <li>• Detailed Extraction Schema & Rules</li>
                        <li>• Lead Qualification Classification Criteria</li>
                        <li>• Indian Calendar Rules (IST hours & Sunday blocks)</li>
                        <li>• Organization Multi-Tenant Boundaries</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="px-6 py-4 border-t border-[#E5E7EB] flex items-center justify-between bg-[#F4F5F7]">
              <button
                type="button"
                onClick={() => {
                  setShowReviewModal(false);
                  handleGenerate();
                }}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-neutral-50 text-neutral-700 border border-[#E5E7EB] shadow-sm flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-neutral-600 hover:text-neutral-900 transition-colors"
                >
                  Keep Editing Prompt
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="px-5 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm shadow-orange-500/20 flex items-center gap-2 transition-all active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Apply Configuration to Studio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
