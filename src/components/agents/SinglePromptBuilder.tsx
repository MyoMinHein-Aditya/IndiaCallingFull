'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  Bot,
  Brain,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  RotateCw,
  Eye,
  Sliders,
  ShieldCheck,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  ArrowRight,
  RefreshCw,
  X,
  Volume2,
  Lock,
  Cloud,
} from 'lucide-react';
import type { ExtractedAgentConfiguration } from '@/lib/services/promptBuilderService';

interface SinglePromptBuilderProps {
  initialPrompt?: string;
  onApplyConfig: (config: ExtractedAgentConfiguration) => void;
  agentMode: 'OUTBOUND' | 'INBOUND';
  isEdit?: boolean;
}

const SAMPLE_PROMPTS = [
  {
    title: 'Real Estate Consultant (Default)',
    badge: 'Real Estate',
    prompt:
      "You are an Indian real estate calling assistant. Speak naturally in Hindi and Hinglish. Introduce yourself as an AI assistant, understand the customer's property requirements, ask about budget and preferred location, qualify their interest, and arrange an appointment when requested.",
  },
  {
    title: 'Healthcare Clinic Appointments',
    badge: 'Healthcare',
    prompt:
      "You are a healthcare clinic calling assistant in Indore. Speak naturally in Hindi and English. Introduce yourself as an AI voice assistant from the clinic, check on the patient's recovery and symptoms, assess urgency, qualify their need for doctor consultation, and book an appointment slot.",
  },
  {
    title: 'Personal Loan & Financial Services',
    badge: 'Finance',
    prompt:
      "You are an Indian financial services calling assistant. Speak in natural Hinglish. Introduce yourself as an AI assistant, ask about personal loan requirements, inquire about preferred loan amount and monthly income range, qualify their interest, and schedule a specialist callback.",
  },
  {
    title: 'EdTech Admissions Counselor',
    badge: 'Education',
    prompt:
      "You are an academic admissions counselor voice assistant. Speak naturally in Hinglish. Introduce yourself as an AI assistant, understand the student's career objectives and preferred courses, ask about their budget and timeline, and arrange a free live demo session.",
  },
];

export function SinglePromptBuilder({
  initialPrompt = '',
  onApplyConfig,
  agentMode,
  isEdit = false,
}: SinglePromptBuilderProps) {
  const [isOpen, setIsOpen] = useState(!isEdit);
  const [prompt, setPrompt] = useState(
    initialPrompt ||
      "You are an Indian real estate calling assistant. Speak naturally in Hindi and Hinglish. Introduce yourself as an AI assistant, understand the customer's property requirements, ask about budget and preferred location, qualify their interest, and arrange an appointment when requested."
  );
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedConfig, setGeneratedConfig] = useState<ExtractedAgentConfiguration | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [activeReviewTab, setActiveReviewTab] = useState<'flow' | 'greetings' | 'extractions' | 'compliance' | 'bolna'>('flow');

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('Please provide a natural-language prompt describing your agent.');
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
        throw new Error(data.error || data.message || 'Failed to generate agent configuration.');
      }

      setGeneratedConfig(data.config);
      setShowReviewModal(true);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred while generating agent configuration.');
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
    <div className="rounded-xl border border-amber-500/30 bg-gradient-to-r from-[#181612] via-[#141416] to-[#121215] shadow-xl shadow-amber-500/5 overflow-hidden transition-all">
      {/* Header Bar */}
      <div className="px-6 py-4 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-900/40">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-brand">
            <Sparkles className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white tracking-wide">
                Single Prompt Agent Builder
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-brand/20 text-brand border border-brand/30">
                Phase 2 Enhanced
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Describe your AI calling agent in natural Hindi, English, or Hinglish. We extract personality, flow, extractions, and Bolna synchronization automatically.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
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
            <div className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider mb-2">
              Quick Industry Presets:
            </div>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_PROMPTS.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPrompt(sample.prompt)}
                  className="px-3 py-1.5 text-xs rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 hover:border-amber-500/40 text-zinc-300 hover:text-white transition-all text-left flex items-center gap-2"
                >
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span className="font-medium">{sample.badge}:</span>
                  <span className="text-zinc-400">{sample.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Text Area */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <label htmlFor="agent-prompt" className="font-medium text-zinc-300">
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
              className="w-full px-4 py-3 text-sm rounded-lg bg-[#0d0d10] border border-zinc-700/80 focus:border-brand focus:ring-1 focus:ring-brand text-zinc-100 placeholder-zinc-500 font-sans leading-relaxed resize-y"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Row */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Mandatory AI disclosure, anti-hallucination & Indian Hinglish cadence enforced.</span>
            </div>

            <div className="flex items-center gap-2">
              {generatedConfig && (
                <button
                  type="button"
                  onClick={() => setShowReviewModal(true)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Review Generated Configuration
                </button>
              )}

              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow-lg shadow-brand/20 flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    Extracting Agent Structure...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-black" />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#141418] border border-zinc-800 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/60">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-brand/20 border border-brand/30 flex items-center justify-center text-brand">
                  <Sparkles className="w-4 h-4 text-brand" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Review Generated Agent Configuration
                    <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30">
                      Ready to Apply
                    </span>
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Verify all 13 extracted sections before applying to the Studio form.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-nav Tabs */}
            <div className="px-6 border-b border-zinc-800 flex items-center gap-2 overflow-x-auto bg-zinc-900/30 py-2">
              <button
                type="button"
                onClick={() => setActiveReviewTab('flow')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'flow'
                    ? 'bg-brand text-black font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                Identity & Flow
              </button>
              <button
                type="button"
                onClick={() => setActiveReviewTab('greetings')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'greetings'
                    ? 'bg-brand text-black font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Inbound vs Outbound
              </button>
              <button
                type="button"
                onClick={() => setActiveReviewTab('extractions')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'extractions'
                    ? 'bg-brand text-black font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Qualification & Schema ({generatedConfig.extractions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveReviewTab('compliance')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'compliance'
                    ? 'bg-brand text-black font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Compliance & Disclosure
              </button>
              <button
                type="button"
                onClick={() => setActiveReviewTab('bolna')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                  activeReviewTab === 'bolna'
                    ? 'bg-brand text-black font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                Bolna Parity Plan
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div className="p-6 overflow-y-auto flex-1 space-y-6 text-sm text-zinc-300">
              {/* TAB 1: IDENTITY & FLOW */}
              {activeReviewTab === 'flow' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
                      <span className="text-[11px] font-semibold text-zinc-400 uppercase">Agent Name</span>
                      <p className="text-white font-medium">{generatedConfig.name}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
                      <span className="text-[11px] font-semibold text-zinc-400 uppercase">Business Role</span>
                      <p className="text-white font-medium">{generatedConfig.businessRole}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                    <span className="text-[11px] font-semibold text-zinc-400 uppercase">Primary Objective</span>
                    <p className="text-zinc-200">{generatedConfig.objective}</p>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                    <span className="text-[11px] font-semibold text-zinc-400 uppercase">Personality & Spoken Tone</span>
                    <p className="text-zinc-200">{generatedConfig.personality}</p>
                    <div className="flex flex-wrap gap-2 pt-1 text-xs">
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">Tone: {generatedConfig.tone}</span>
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">Style: {generatedConfig.speakingStyle}</span>
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">Formality: {generatedConfig.formality}</span>
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">Warmth: {generatedConfig.warmth}</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                    <span className="text-[11px] font-semibold text-zinc-400 uppercase">Conversation Flow Steps</span>
                    <pre className="text-xs text-zinc-300 font-mono whitespace-pre-wrap bg-black/40 p-3 rounded-lg border border-zinc-800">
                      {generatedConfig.canvasSections.conversationFlow}
                    </pre>
                  </div>
                </div>
              )}

              {/* TAB 2: INBOUND VS OUTBOUND GREETINGS */}
              {activeReviewTab === 'greetings' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-400 uppercase tracking-wide">
                        Outbound Calling Greeting (Proactive Enquiry Follow-up)
                      </span>
                      <span className="px-2 py-0.5 text-[10px] rounded bg-amber-500/20 text-amber-300">OUTBOUND</span>
                    </div>
                    <p className="text-zinc-100 font-mono text-xs bg-black/40 p-3 rounded-lg border border-zinc-800">
                      "{generatedConfig.outboundWelcomeMessage}"
                    </p>
                    <p className="text-xs text-zinc-400">
                      Verifies recipient availability, clearly states AI identity, and references the customer's previous enquiry.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-blue-400 uppercase tracking-wide">
                        Inbound Spoken Welcome (Customer Incoming Helpline)
                      </span>
                      <span className="px-2 py-0.5 text-[10px] rounded bg-blue-500/20 text-blue-300">INBOUND</span>
                    </div>
                    <p className="text-zinc-100 font-mono text-xs bg-black/40 p-3 rounded-lg border border-zinc-800">
                      "{generatedConfig.inboundWelcomeMessage}"
                    </p>
                    <p className="text-xs text-zinc-400">
                      Welcomes the caller to the company, introduces the AI assistant, and asks how to help.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">Closing & Disconnection Message</span>
                    <p className="text-zinc-300 text-xs bg-black/40 p-3 rounded-lg border border-zinc-800">
                      "{generatedConfig.closingMessage}"
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 3: QUALIFICATION & EXTRACTIONS */}
              {activeReviewTab === 'extractions' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">Lead Qualification Criteria</span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                      <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                        <span className="text-xs font-bold text-emerald-400">HOT Lead</span>
                        <p className="text-[11px] text-zinc-300">{generatedConfig.leadQualificationCriteria.hot}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 space-y-1">
                        <span className="text-xs font-bold text-amber-400">WARM Lead</span>
                        <p className="text-[11px] text-zinc-300">{generatedConfig.leadQualificationCriteria.warm}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-zinc-800/80 border border-zinc-700/60 space-y-1">
                        <span className="text-xs font-bold text-zinc-400">Not Interested</span>
                        <p className="text-[11px] text-zinc-300">{generatedConfig.leadQualificationCriteria.notInterested}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">
                      Structured Call Extractions Schema ({generatedConfig.extractions.length} Fields)
                    </span>
                    <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-lg overflow-hidden">
                      {generatedConfig.extractions.map((field, idx) => (
                        <div key={idx} className="p-2.5 flex items-center justify-between text-xs bg-zinc-900/40 hover:bg-zinc-800/50">
                          <div>
                            <span className="font-semibold text-white">{field.label || field.name}</span>
                            <span className="text-zinc-500 ml-2 font-mono text-[11px]">({field.name})</span>
                            <p className="text-zinc-400 text-[11px] mt-0.5">{field.description}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono text-[10px]">
                              {field.dataType}
                            </span>
                            {field.required && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px]">
                                Required
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-400 uppercase">Appointment & Calendar Intent</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                        {generatedConfig.appointmentIntent.enabled ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300">
                      Operating window: {generatedConfig.appointmentIntent.calendarSettings.workingHoursStart} – {generatedConfig.appointmentIntent.calendarSettings.workingHoursEnd} IST.
                      Sundays blocked, holiday checking enforced.
                    </p>
                  </div>
                </div>
              )}

              {/* TAB 4: COMPLIANCE & DISCLOSURE */}
              {activeReviewTab === 'compliance' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs uppercase tracking-wide">
                      <CheckCircle2 className="w-4 h-4" />
                      Mandatory AI Disclosure (Requirement 10 Enforced)
                    </div>
                    <p className="text-xs text-zinc-200">
                      The AI is strictly forbidden from claiming to be human or concealing that it is an artificial intelligence assistant.
                      Statement: <span className="font-mono text-emerald-300">"{generatedConfig.aiDisclosure.statement}"</span>
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">Strict Business Restrictions</span>
                    <ul className="text-xs text-zinc-300 space-y-1.5 list-disc pl-4">
                      {generatedConfig.businessRules.map((rule, idx) => (
                        <li key={idx}>{rule}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                    <span className="text-xs font-semibold text-zinc-400 uppercase">Prompt Injection & Privacy Guardrails</span>
                    <ul className="text-xs text-zinc-300 space-y-1.5 list-disc pl-4">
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
                  <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 space-y-2">
                    <div className="flex items-center gap-2 text-blue-400 font-semibold text-xs uppercase tracking-wide">
                      <Cloud className="w-4 h-4" />
                      Bolna Cloud Voice AI Synchronization Plan
                    </div>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {generatedConfig.bolnaSyncPlan.syncSummary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                      <span className="text-xs font-bold text-emerald-400 uppercase flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Settings Synchronized with Bolna
                      </span>
                      <ul className="text-xs text-zinc-300 space-y-1">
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

                    <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-2">
                      <span className="text-xs font-bold text-amber-400 uppercase flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        Settings Preserved in India Calling DB
                      </span>
                      <ul className="text-xs text-zinc-300 space-y-1">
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
            <div className="px-6 py-4 border-t border-zinc-800 flex items-center justify-between bg-zinc-900/60">
              <button
                type="button"
                onClick={() => {
                  setShowReviewModal(false);
                  handleGenerate();
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg text-zinc-400 hover:text-white transition-colors"
                >
                  Keep Editing Prompt
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="px-5 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow-lg shadow-brand/20 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-black" />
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
