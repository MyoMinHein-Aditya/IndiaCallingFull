'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Bot,
  Save,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Plus,
  RotateCw,
  IndianRupee,
  ShieldCheck,
  Languages,
  Mic,
  Sliders,
  History,
  FileText
} from 'lucide-react';

interface AgentSupportItem {
  id: string;
  name: string;
  description: string;
  prompt: string;
  welcomeMessage: string;
  primaryLanguage: string;
  voiceId: string;
  voiceProvider: string;
  llmProvider: string;
  llmModel: string;
  temperature: number;
  bolnaAgentId?: string | null;
  syncStatus: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SupportLog {
  id: string;
  action: string;
  reason: string;
  metadata: any;
  created_at: string;
}

interface Props {
  organizationId: string;
  organizationName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const PROMPT_PRESETS = [
  {
    title: 'EdTech Course Admissions (Hindi / Hinglish)',
    badge: 'Education & Admissions',
    welcome: 'नमस्कार! मैं भारत कॉलिंग एडुटेक से बात कर रही हूँ। क्या आप हमारे डेटा साइंस और फुल स्टैक कोर्सेज की जानकारी लेना चाहते हैं?',
    prompt: `You are Priya, a senior academic counsellor at the EdTech Academy. Speak in a warm, polite, and encouraging Hindi / Hinglish tone.
1. Greet the student and understand their educational background (college student, graduate, or working professional).
2. Explain the high-placement track, curriculum overview, and industry-led live projects.
3. Address their primary concerns patiently: placement assistance, weekend batches, and EMI financing options.
4. Invite them for a free counselling session or masterclass this Saturday.
5. If the caller asks for a fee concession or immediate discount, offer the early-bird scholarship and schedule a follow-up call with the admissions head.`,
  },
  {
    title: 'Real Estate Residential Enquiries (Hindi)',
    badge: 'Real Estate Sales',
    welcome: 'नमस्कार जी! अलास्का सिटी की तरफ़ से बात कर रही हूँ। इंदौर में हमारा residential plots का नया प्रोजेक्ट लॉन्च हुआ है। क्या आप अपने लिए प्लॉट देख रहे हैं या investment के लिए?',
    prompt: `You are Monica, calling from Alaska City team. Speak with a very calm, polite, and soothing Hindi voice.
Alaska City is a premium residential plotting project located near Balyakheda, close to Omaxe City 1 in Indore.
1. Enquire if the client is purchasing for personal construction or investment.
2. Outline the amenities: wide internal roads, underground electricity, clubhouse, and landscaped gardens.
3. Check their budget (₹35-45 lakh range) and preferred plot dimensions (1000 - 1500 sq ft).
4. Invite them for an on-site visit with complimentary pickup service.
5. Smoothly handle price queries by stating that spot booking offers will be confirmed during the physical site visit.`,
  },
  {
    title: 'Customer Service & Helpdesk (English / Hinglish)',
    badge: 'Customer Support',
    welcome: 'Hello! Thank you for calling customer care. How can I assist you today?',
    prompt: `You are Alex, an empathetic and highly professional customer support specialist.
1. Actively listen to customer complaints or requests regarding account status, billing, or technical issues.
2. Maintain a reassuring, respectful, and solution-oriented manner.
3. Validate their customer identity if required and provide clear step-by-step guidance.
4. For urgent escalations, collect their preferred callback number and assure a ticket resolution within 2 hours.`,
  },
];

export function SupportPromptConfigModal({
  organizationId,
  organizationName,
  isOpen,
  onClose,
  onSuccess,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [agents, setAgents] = useState<AgentSupportItem[]>([]);
  const [logs, setLogs] = useState<SupportLog[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  
  // Form fields
  const [agentName, setAgentName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [primaryLanguage, setPrimaryLanguage] = useState('hi-IN');
  const [voiceId, setVoiceId] = useState('21m00Tcm4TlvDq8ikWAM');
  const [temperature, setTemperature] = useState(0.7);

  // Chargeable support billing fields
  const [chargeSupport, setChargeSupport] = useState(true);
  const [supportFeeInr, setSupportFeeInr] = useState(1500);
  const [supportNotes, setSupportNotes] = useState('Professional AI Prompt Engineering & Voice Agent Configuration Support');

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !organizationId) return;

    async function loadData() {
      try {
        setLoading(true);
        setNotification(null);
        const res = await fetch(`/api/super-admin/organizations/${organizationId}/support-config`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to load organization agents');
        }
        const data = await res.json();
        setAgents(data.agents || []);
        setLogs(data.recentSupportLogs || []);

        if (data.agents && data.agents.length > 0) {
          const first = data.agents[0];
          setSelectedAgentId(first.id);
          setAgentName(first.name);
          setPrompt(first.prompt || '');
          setWelcomeMessage(first.welcomeMessage || '');
          setPrimaryLanguage(first.primaryLanguage || 'hi-IN');
          setVoiceId(first.voiceId || '21m00Tcm4TlvDq8ikWAM');
          setTemperature(first.temperature || 0.7);
        } else {
          // No agents yet, set to new
          setSelectedAgentId('NEW');
          setAgentName('Voice Assistant');
          setPrompt(PROMPT_PRESETS[0].prompt);
          setWelcomeMessage(PROMPT_PRESETS[0].welcome);
          setPrimaryLanguage('hi-IN');
          setVoiceId('21m00Tcm4TlvDq8ikWAM');
          setTemperature(0.7);
        }
      } catch (err: any) {
        setNotification({ type: 'error', message: err.message });
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [isOpen, organizationId]);

  const handleSelectAgent = (id: string) => {
    setSelectedAgentId(id);
    if (id === 'NEW') {
      setAgentName('New Assistant');
      setPrompt(PROMPT_PRESETS[0].prompt);
      setWelcomeMessage(PROMPT_PRESETS[0].welcome);
      setPrimaryLanguage('hi-IN');
      setVoiceId('21m00Tcm4TlvDq8ikWAM');
      setTemperature(0.7);
    } else {
      const found = agents.find((a) => a.id === id);
      if (found) {
        setAgentName(found.name);
        setPrompt(found.prompt || '');
        setWelcomeMessage(found.welcomeMessage || '');
        setPrimaryLanguage(found.primaryLanguage || 'hi-IN');
        setVoiceId(found.voiceId || '21m00Tcm4TlvDq8ikWAM');
        setTemperature(found.temperature || 0.7);
      }
    }
  };

  const handleApplyPreset = (preset: (typeof PROMPT_PRESETS)[0]) => {
    setPrompt(preset.prompt);
    setWelcomeMessage(preset.welcome);
    setNotification({
      type: 'success',
      message: `Applied "${preset.title}" preset. You can further customize the instructions below.`,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setNotification({ type: 'error', message: 'System prompt instructions cannot be empty.' });
      return;
    }

    try {
      setSaving(true);
      setNotification(null);

      const res = await fetch(`/api/super-admin/organizations/${organizationId}/support-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: selectedAgentId,
          name: agentName.trim() || 'AI Voice Agent',
          prompt: prompt.trim(),
          welcomeMessage: welcomeMessage.trim(),
          primaryLanguage,
          voiceId,
          temperature,
          chargeSupport,
          supportFeeInr: chargeSupport ? supportFeeInr : 0,
          supportNotes: supportNotes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save support configuration');

      setNotification({
        type: 'success',
        message: data.message || 'Prompt configuration successfully updated & applied!',
      });

      if (onSuccess) onSuccess();
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-[#E5E7EB] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F4F5F7] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#FF6A00] border border-[#FED7AA]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#121214]">
                  Managed Prompt & Agent Studio
                </h2>
                <span className="rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-bold text-[#FF6A00] border border-[#FED7AA]">
                  Chargeable Support Service
                </span>
              </div>
              <p className="text-xs text-[#71717A] mt-0.5">
                Configuring voice agents & prompt behavior on behalf of{' '}
                <strong className="text-[#121214]">{organizationName}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-[#121214]">
          {notification && (
            <div
              className={`rounded-xl p-3.5 text-xs flex items-center gap-2.5 ${
                notification.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-800'
              }`}
            >
              {notification.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              )}
              <span>{notification.message}</span>
            </div>
          )}

          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <RotateCw className="h-7 w-7 animate-spin text-[#FF6A00]" />
                <p className="text-xs text-[#71717A]">Loading Organization Agents & Configuration...</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-6">
              {/* Agent Selector */}
              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Select Organization Agent to Configure:
                </label>
                <div className="flex flex-wrap gap-2">
                  {agents.map((ag) => (
                    <button
                      key={ag.id}
                      type="button"
                      onClick={() => handleSelectAgent(ag.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        selectedAgentId === ag.id
                          ? 'bg-[#FFF7ED] text-[#FF6A00] border border-[#FED7AA] shadow-xs'
                          : 'bg-[#F4F5F7] text-[#52525B] hover:bg-neutral-100 border border-[#E5E7EB]'
                      }`}
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>{ag.name}</span>
                      {ag.bolnaAgentId && (
                        <span className="text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.2 rounded">
                          Bolna Synced
                        </span>
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleSelectAgent('NEW')}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      selectedAgentId === 'NEW'
                        ? 'bg-[#FFF7ED] text-[#FF6A00] border border-[#FED7AA] shadow-xs'
                        : 'bg-white text-neutral-600 hover:bg-[#F4F5F7] border border-dashed border-[#E5E7EB]'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5 text-[#FF6A00]" />
                    <span>+ Create New Agent</span>
                  </button>
                </div>
              </div>

              {/* Template Presets Bar */}
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F4F5F7] p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
                    Quick Industry Prompt Presets
                  </span>
                  <span className="text-[10px] text-neutral-500">Click to autofill structured prompts</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PROMPT_PRESETS.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className="text-left p-2.5 rounded-lg bg-white border border-[#E5E7EB] hover:border-[#FF6A00] hover:bg-[#FFF7ED]/40 transition-all text-xs group"
                    >
                      <div className="font-semibold text-[#121214] group-hover:text-[#FF6A00] truncate">
                        {preset.title}
                      </div>
                      <div className="text-[10px] text-[#71717A] mt-0.5">{preset.badge}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Agent Basics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#121214] mb-1">Agent Name</label>
                  <input
                    type="text"
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                    placeholder="e.g. Sonal (EdTech Counsellor)"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#121214] mb-1">Primary Language</label>
                  <select
                    value={primaryLanguage}
                    onChange={(e) => setPrimaryLanguage(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                  >
                    <option value="hi-IN">Hindi (hi-IN) / Hinglish</option>
                    <option value="en-IN">Indian English (en-IN)</option>
                    <option value="mr-IN">Marathi (mr-IN)</option>
                    <option value="gu-IN">Gujarati (gu-IN)</option>
                    <option value="te-IN">Telugu (te-IN)</option>
                    <option value="ta-IN">Tamil (ta-IN)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#121214] mb-1">
                    Temperature ({temperature})
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-full mt-2 accent-[#FF6A00]"
                  />
                </div>
              </div>

              {/* First Welcome Greeting */}
              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">
                  Outbound & Inbound First Greeting (Welcome Message)
                </label>
                <textarea
                  rows={2}
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-white p-3 text-xs text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                  placeholder="Greeting spoken automatically when call connects..."
                />
              </div>

              {/* Full System Prompt Canvas */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#121214]">
                    System Prompt Instructions & Persona Guidelines
                  </label>
                  <span className="text-[10px] text-neutral-500">
                    Character Count: {prompt.length}
                  </span>
                </div>
                <textarea
                  rows={9}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="w-full font-mono rounded-xl border border-[#E5E7EB] bg-[#F4F5F7]/50 p-3.5 text-xs text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] leading-relaxed"
                  placeholder="Detailed persona, conversational flow, objection handling rules, pricing constraints, and qualification criteria..."
                  required
                />
              </div>

              {/* Chargeable Professional Support Billing Card */}
              <div className="rounded-2xl border border-[#FED7AA] bg-[#FFF7ED]/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <IndianRupee className="h-4 w-4 text-[#FF6A00]" />
                    <span className="text-xs font-bold text-[#121214]">
                      Bill Organization for Managed Configuration Support
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chargeSupport}
                      onChange={(e) => setChargeSupport(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF6A00]"></div>
                  </label>
                </div>
                <p className="text-[11px] text-[#71717A]">
                  Some organizations cannot configure advanced prompt logic or voice parameters independently.
                  Enabling this logs a professional support charge to the tenant&apos;s financial ledger.
                </p>

                {chargeSupport && (
                  <div className="space-y-3 pt-2 border-t border-[#FED7AA]/60">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#121214] mb-1.5">
                        Support Packages
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSupportFeeInr(500);
                            setSupportNotes('Quick Setup Support');
                          }}
                          className={`rounded-lg p-2 text-left text-xs border transition-all ${
                            supportFeeInr === 500
                              ? 'border-[#FF6A00] bg-white ring-1 ring-[#FF6A00]'
                              : 'border-[#E5E7EB] bg-white/70 hover:bg-white'
                          }`}
                        >
                          <div className="font-bold text-[#121214]">Quick Setup</div>
                          <div className="text-[11px] text-[#FF6A00] font-semibold">₹500</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSupportFeeInr(1500);
                            setSupportNotes('Standard Support');
                          }}
                          className={`rounded-lg p-2 text-left text-xs border transition-all ${
                            supportFeeInr === 1500
                              ? 'border-[#FF6A00] bg-white ring-1 ring-[#FF6A00]'
                              : 'border-[#E5E7EB] bg-white/70 hover:bg-white'
                          }`}
                        >
                          <div className="font-bold text-[#121214]">Standard</div>
                          <div className="text-[11px] text-[#FF6A00] font-semibold">₹1,500</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSupportFeeInr(3000);
                            setSupportNotes('Special Support');
                          }}
                          className={`rounded-lg p-2 text-left text-xs border transition-all ${
                            supportFeeInr === 3000
                              ? 'border-[#FF6A00] bg-white ring-1 ring-[#FF6A00]'
                              : 'border-[#E5E7EB] bg-white/70 hover:bg-white'
                          }`}
                        >
                          <div className="font-bold text-[#121214]">Special</div>
                          <div className="text-[11px] text-[#FF6A00] font-semibold">₹3,000</div>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#121214] mb-1">
                          Support Fee Amount (INR)
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-2 text-xs text-neutral-500">₹</span>
                          <input
                            type="number"
                            step="100"
                            min="0"
                            value={supportFeeInr}
                            onChange={(e) => setSupportFeeInr(parseFloat(e.target.value) || 0)}
                            className="w-full rounded-xl border border-[#E5E7EB] bg-white pl-7 pr-3 py-2 text-xs text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                            placeholder="1500"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#121214] mb-1">
                          Invoice Item / Ledger Description
                        </label>
                        <input
                          type="text"
                          value={supportNotes}
                          onChange={(e) => setSupportNotes(e.target.value)}
                          className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                          placeholder="Professional Prompt Engineering & Voice Agent Support"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#52525B] hover:bg-[#F4F5F7] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-[#FF6A00]/20 transition-all disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RotateCw className="h-4 w-4 animate-spin" />
                      Applying Configuration...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Save & Apply to Organization
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
