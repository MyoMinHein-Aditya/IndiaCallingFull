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
  Lock,
  RefreshCw,
} from 'lucide-react';
import { GeneratedAgentConfig } from '@/lib/services/promptBuilderService';
import { Button, Badge, Modal, Tabs, Textarea } from '@/components/ui';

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
    <div className="rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-[0_1px_2px_rgba(23,21,15,0.04)] overflow-hidden transition-all">
      {/* Header Bar */}
      <div className="px-5 py-4 flex items-center justify-between gap-4 border-b border-[#E6DFD1] bg-[#F5F1E8]/70">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#FFF4E8] border border-[#FCD9B6] flex items-center justify-center text-[#E65C00] shrink-0">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[#17150F]">
                Single Prompt Agent Builder
              </h3>
              <Badge variant="orange" size="sm">
                AI Generator
              </Badge>
            </div>
            <p className="text-xs text-[#6E6556] mt-0.5 leading-relaxed">
              Describe your AI calling agent in natural Hindi, English, or Hinglish to auto-extract personality, flow, extractions, and voice settings.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Collapse Prompt Builder' : 'Expand Prompt Builder'}
          className="p-2 rounded-xl bg-[#FFFDF8] hover:bg-[#F5F1E8] text-[#6E6556] hover:text-[#17150F] border border-[#E6DFD1] transition-colors shrink-0"
        >
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Expandable Body */}
      {isOpen && (
        <div className="p-5 space-y-4">
          {/* Sample Prompts Bar */}
          <div>
            <div className="text-[11px] font-semibold text-[#6E6556] mb-2">
              Quick Industry Presets
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {SAMPLE_PROMPTS.map((sample, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPrompt(sample.prompt)}
                  className="px-3 py-2 text-xs rounded-xl bg-[#F5F1E8]/70 hover:bg-[#FFF4E8] border border-[#E6DFD1] hover:border-[#FCD9B6] text-left transition-all flex items-start gap-2"
                >
                  <span className="w-2 h-2 rounded-full bg-[#E65C00] mt-1.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="font-semibold text-[#17150F] block truncate">{sample.badge}</span>
                    <span className="text-[11px] text-[#6E6556] line-clamp-1">{sample.title}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Text Area */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#6E6556]">
              <label htmlFor="agent-prompt" className="font-medium text-[#17150F]">
                Agent Natural Language Instructions
              </label>
              <span className="font-mono text-[11px]">{prompt.length} characters</span>
            </div>
            <Textarea
              id="agent-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. You are an Indian real estate calling assistant. Speak naturally in Hindi and Hinglish. Introduce yourself as an AI assistant, understand customer property requirements, ask about budget and preferred location, qualify their interest, and arrange an appointment when requested."
              className="bg-[#F5F1E8]/60 focus:bg-[#FFFDF8] text-xs"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-[#6E6556]">
              <ShieldCheck className="w-4 h-4 text-[#138A4B] shrink-0" />
              <span>Mandatory AI disclosure, anti-hallucination &amp; Indian Hinglish cadence enforced.</span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {generatedConfig && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowReviewModal(true)}
                  leftIcon={<Eye className="w-3.5 h-3.5 text-[#E65C00]" />}
                >
                  Review Config
                </Button>
              )}

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleGenerate}
                loading={generating}
                leftIcon={!generating ? <Sparkles className="w-3.5 h-3.5" /> : undefined}
              >
                {generating ? 'Extracting Structure...' : 'Generate Agent Configuration'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* REVIEW & APPROVAL MODAL */}
      <Modal
        open={Boolean(showReviewModal && generatedConfig)}
        onClose={() => setShowReviewModal(false)}
        size="xl"
        title={
          <span className="flex items-center gap-2 flex-wrap">
            <span>Review Generated Agent Configuration</span>
            <Badge variant="success" size="sm">Ready to Apply</Badge>
          </span>
        }
        description="Verify all extracted sections before applying them across the Agent Builder steps."
        contentClassName="p-0"
        footer={
          <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setShowReviewModal(false);
                handleGenerate();
              }}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Regenerate
            </Button>

            <div className="flex items-center gap-2.5 justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowReviewModal(false)}
              >
                Keep Editing Prompt
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleApply}
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
              >
                Apply Configuration to Studio
              </Button>
            </div>
          </div>
        }
      >
        {generatedConfig && (
          <div className="flex flex-col">
            <div className="px-5 py-3 border-b border-[#E6DFD1] bg-[#F5F1E8]/60">
              <Tabs
                variant="pills"
                value={activeReviewTab}
                onChange={(id) => setActiveReviewTab(id as any)}
                items={[
                  { id: 'flow', label: 'Identity & Flow', icon: <Bot className="w-3.5 h-3.5" /> },
                  { id: 'greetings', label: 'Inbound vs Outbound', icon: <MessageSquare className="w-3.5 h-3.5" /> },
                  {
                    id: 'extractions',
                    label: 'Qualification & Schema',
                    icon: <FileSpreadsheet className="w-3.5 h-3.5" />,
                    count: generatedConfig.extractions.length,
                  },
                  { id: 'compliance', label: 'Compliance', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
                  { id: 'bolna', label: 'Voice Engine Plan', icon: <Cloud className="w-3.5 h-3.5" /> },
                ]}
              />
            </div>

            <div className="p-5 space-y-5 text-sm text-[#17150F]">
              {activeReviewTab === 'flow' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-1">
                      <span className="text-[11px] font-semibold text-[#6E6556]">Agent Name</span>
                      <p className="text-[#17150F] font-semibold">{generatedConfig.name}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-1">
                      <span className="text-[11px] font-semibold text-[#6E6556]">Business Role</span>
                      <p className="text-[#17150F] font-semibold">{generatedConfig.businessRole}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-1.5">
                    <span className="text-[11px] font-semibold text-[#6E6556]">Primary Objective</span>
                    <p className="text-xs text-[#17150F] leading-relaxed">{generatedConfig.objective}</p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                    <span className="text-[11px] font-semibold text-[#6E6556]">Personality &amp; Spoken Tone</span>
                    <p className="text-xs text-[#17150F]">{generatedConfig.personality}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge variant="neutral">Tone: {generatedConfig.tone}</Badge>
                      <Badge variant="neutral">Style: {generatedConfig.speakingStyle}</Badge>
                      <Badge variant="neutral">Formality: {generatedConfig.formality}</Badge>
                      <Badge variant="neutral">Warmth: {generatedConfig.warmth}</Badge>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                    <span className="text-[11px] font-semibold text-[#6E6556]">Conversation Flow Steps</span>
                    <pre className="text-xs text-[#17150F] font-mono whitespace-pre-wrap bg-[#FFFDF8] p-3.5 rounded-xl border border-[#E6DFD1]">
                      {generatedConfig.canvasSections.conversationFlow}
                    </pre>
                  </div>
                </div>
              )}

              {activeReviewTab === 'greetings' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#B45309] tracking-wide">
                        Outbound Calling Greeting (Proactive Enquiry Follow-up)
                      </span>
                      <Badge variant="warning" size="sm">OUTBOUND</Badge>
                    </div>
                    <p className="text-[#17150F] font-mono text-xs bg-[#FFFDF8] p-3 rounded-xl border border-[#FDE68A]">
                      &ldquo;{generatedConfig.outboundWelcomeMessage}&rdquo;
                    </p>
                    <p className="text-xs text-[#6E6556]">
                      Verifies recipient availability, clearly states AI identity, and references the customer&apos;s previous enquiry.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
                        Inbound Spoken Welcome (Customer Incoming Helpline)
                      </span>
                      <Badge variant="info" size="sm">INBOUND</Badge>
                    </div>
                    <p className="text-[#17150F] font-mono text-xs bg-[#FFFDF8] p-3 rounded-xl border border-[#BFDBFE]">
                      &ldquo;{generatedConfig.inboundWelcomeMessage}&rdquo;
                    </p>
                    <p className="text-xs text-[#6E6556]">
                      Welcomes the caller to the company, introduces the AI assistant, and asks how to help.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                    <span className="text-xs font-semibold text-[#6E6556]">Closing &amp; Disconnection Message</span>
                    <p className="text-[#17150F] text-xs bg-[#FFFDF8] p-3 rounded-xl border border-[#E6DFD1]">
                      &ldquo;{generatedConfig.closingMessage}&rdquo;
                    </p>
                  </div>
                </div>
              )}

              {activeReviewTab === 'extractions' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2.5">
                    <span className="text-xs font-semibold text-[#6E6556]">Lead Qualification Criteria</span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0] space-y-1">
                        <span className="text-xs font-bold text-[#0F7240]">HOT Lead</span>
                        <p className="text-xs text-[#17150F]">{generatedConfig.leadQualificationCriteria.hot}</p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-1">
                        <span className="text-xs font-bold text-[#B45309]">WARM Lead</span>
                        <p className="text-xs text-[#17150F]">{generatedConfig.leadQualificationCriteria.warm}</p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#FFFDF8] border border-[#E6DFD1] space-y-1">
                        <span className="text-xs font-bold text-[#6E6556]">Not Interested</span>
                        <p className="text-xs text-[#6E6556]">{generatedConfig.leadQualificationCriteria.notInterested}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-3">
                    <span className="text-xs font-semibold text-[#6E6556]">
                      Structured Call Extractions Schema ({generatedConfig.extractions.length} Fields)
                    </span>
                    <div className="divide-y divide-[#E6DFD1] border border-[#E6DFD1] rounded-xl overflow-hidden bg-[#FFFDF8]">
                      {generatedConfig.extractions.map((field, idx) => (
                        <div key={idx} className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-[#F5F1E8]/50">
                          <div className="min-w-0">
                            <span className="font-semibold text-[#17150F]">{field.label || field.name}</span>
                            <span className="text-[#6E6556] ml-2 font-mono text-[11px]">({field.name})</span>
                            <p className="text-[#6E6556] text-[11px] mt-0.5">{field.description}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge variant="neutral" size="sm" className="font-mono">
                              {field.dataType}
                            </Badge>
                            {field.required && (
                              <Badge variant="error" size="sm">Required</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#6E6556]">Appointment &amp; Calendar Intent</span>
                      <Badge variant={generatedConfig.appointmentIntent.enabled ? 'success' : 'neutral'} size="sm">
                        {generatedConfig.appointmentIntent.enabled ? 'ACTIVE' : 'INACTIVE'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[#6E6556]">
                      Operating window: {generatedConfig.appointmentIntent.calendarSettings.workingHoursStart} – {generatedConfig.appointmentIntent.calendarSettings.workingHoursEnd} IST.
                      Sundays blocked, Indian holiday checking enforced.
                    </p>
                  </div>
                </div>
              )}

              {activeReviewTab === 'compliance' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0] space-y-2">
                    <div className="flex items-center gap-2 text-[#0F7240] font-semibold text-xs tracking-wide">
                      <CheckCircle2 className="w-4 h-4 text-[#138A4B]" />
                      Mandatory AI Disclosure (Requirement 10 Enforced)
                    </div>
                    <p className="text-xs text-[#17150F]">
                      The AI is strictly forbidden from claiming to be human or concealing that it is an artificial intelligence assistant.
                      Statement: <span className="font-mono text-[#0F7240] font-medium">&ldquo;{generatedConfig.aiDisclosure.statement}&rdquo;</span>
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                    <span className="text-xs font-semibold text-[#6E6556]">Strict Business Restrictions</span>
                    <ul className="text-xs text-[#17150F] space-y-1.5 list-disc pl-4">
                      {generatedConfig.businessRules.map((rule, idx) => (
                        <li key={idx}>{rule}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                    <span className="text-xs font-semibold text-[#6E6556]">Prompt Injection &amp; Privacy Guardrails</span>
                    <ul className="text-xs text-[#17150F] space-y-1.5 list-disc pl-4">
                      {generatedConfig.guardrails.map((g, idx) => (
                        <li key={idx}>{g}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {activeReviewTab === 'bolna' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
                    <div className="flex items-center gap-2 text-[#1D4ED8] font-semibold text-xs tracking-wide">
                      <Cloud className="w-4 h-4 text-[#2563EB]" />
                      Voice AI Gateway Synchronization Plan
                    </div>
                    <p className="text-xs text-[#17150F] leading-relaxed">
                      {generatedConfig.bolnaSyncPlan.syncSummary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                      <span className="text-xs font-bold text-[#0F7240] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#138A4B]" />
                        Settings Synchronized with Voice Engine
                      </span>
                      <ul className="text-xs text-[#17150F] space-y-1 list-disc pl-4">
                        <li>Agent Name &amp; Mode</li>
                        <li>Compiled System Prompt Canvas</li>
                        <li>Spoken Outbound Greeting</li>
                        <li>ElevenLabs Voice ({generatedConfig.voiceId})</li>
                        <li>Deepgram STT (hi / nova-3)</li>
                        <li>OpenAI Reasoning Engine ({generatedConfig.llmModel})</li>
                        <li>Interruption Sensitivity ({generatedConfig.interruptionSensitivity})</li>
                        <li>Appointment &amp; Transfer Tools</li>
                      </ul>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
                      <span className="text-xs font-bold text-[#B45309] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#D97706]" />
                        Settings Preserved in India Calling DB
                      </span>
                      <ul className="text-xs text-[#17150F] space-y-1 list-disc pl-4">
                        <li>Original Natural Language Prompt</li>
                        <li>Inbound Spoken Welcome Greeting</li>
                        <li>Indic Pronunciation Rules (₹, Lakhs, Cities)</li>
                        <li>Detailed Extraction Schema &amp; Rules</li>
                        <li>Lead Qualification Classification Criteria</li>
                        <li>Indian Calendar Rules (IST hours &amp; Sunday blocks)</li>
                        <li>Organization Multi-Tenant Boundaries</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
