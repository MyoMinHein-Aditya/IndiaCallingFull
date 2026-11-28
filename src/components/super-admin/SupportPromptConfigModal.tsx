'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Bot,
  Save,
  CheckCircle2,
  AlertCircle,
  Plus,
  RotateCw,
  IndianRupee,
} from 'lucide-react';
import {
  Modal,
  Button,
  Badge,
  FormField,
  Input,
  Textarea,
  Select,
} from '@/components/ui';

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
    welcome:
      'नमस्कार! मैं भारत कॉलिंग एडुटेक से बात कर रही हूँ। क्या आप हमारे डेटा साइंस और फुल स्टैक कोर्सेज की जानकारी लेना चाहते हैं?',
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
    welcome:
      'नमस्कार जी! अलास्का सिटी की तरफ़ से बात कर रही हूँ। इंदौर में हमारा residential plots का नया प्रोजेक्ट लॉन्च हुआ है। क्या आप अपने लिए प्लॉट देख रहे हैं या investment के लिए?',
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
  const [supportNotes, setSupportNotes] = useState(
    'Professional AI Prompt Engineering & Voice Agent Configuration Support'
  );

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen || !organizationId) return;

    async function loadData() {
      try {
        setLoading(true);
        setNotification(null);
        const res = await fetch(
          `/api/super-admin/organizations/${organizationId}/support-config`
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to load organization agents');
        }
        const data = await res.json();
        setAgents(data.agents || []);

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
          setSelectedAgentId('NEW');
          setAgentName('Voice Assistant');
          setPrompt(PROMPT_PRESETS[0].prompt);
          setWelcomeMessage(PROMPT_PRESETS[0].welcome);
          setPrimaryLanguage('hi-IN');
          setVoiceId('21m00Tcm4TlvDq8ikWAM');
          setTemperature(0.7);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to load configuration';
        setNotification({ type: 'error', message: msg });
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

      const res = await fetch(
        `/api/super-admin/organizations/${organizationId}/support-config`,
        {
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
        }
      );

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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save configuration';
      setNotification({ type: 'error', message: msg });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="xl"
      title={
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#EA580C]" />
          <span>Managed Prompt &amp; Agent Studio</span>
          <Badge variant="orange">Chargeable Support Service</Badge>
        </div>
      }
      description={
        <span>
          Configuring voice agents &amp; prompt behavior on behalf of{' '}
          <strong className="text-[#18181B]">{organizationName}</strong>
        </span>
      }
    >
      <div className="space-y-5">
        {notification && (
          <div
            className={`rounded-xl p-3.5 text-xs flex items-center gap-2.5 border ${
              notification.type === 'success'
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <RotateCw className="h-6 w-6 animate-spin text-[#EA580C]" />
              <p className="text-xs text-[#71717A]">
                Loading Organization Agents &amp; Configuration...
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            {/* Agent Selector */}
            <div>
              <span className="block text-xs font-medium text-[#18181B] mb-2">
                Select Organization Agent to Configure
              </span>
              <div className="flex flex-wrap gap-2">
                {agents.map((ag) => {
                  const selected = selectedAgentId === ag.id;
                  return (
                    <button
                      key={ag.id}
                      type="button"
                      onClick={() => handleSelectAgent(ag.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors border ${
                        selected
                          ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                          : 'bg-[#F4F4F5] text-[#18181B] hover:bg-[#E4E4E7]/60 border-[#E4E4E7]'
                      }`}
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>{ag.name}</span>
                      {ag.bolnaAgentId && <Badge variant="success">Cloud Synced</Badge>}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleSelectAgent('NEW')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors border ${
                    selectedAgentId === 'NEW'
                      ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                      : 'bg-white text-[#71717A] hover:bg-[#F4F4F5] border-dashed border-[#E4E4E7]'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 text-[#EA580C]" />
                  <span>Create New Agent</span>
                </button>
              </div>
            </div>

            {/* Template Presets Bar */}
            <div className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Quick Industry Prompt Presets
                </span>
                <span className="text-[11px] text-[#71717A]">
                  Click to autofill structured prompts
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PROMPT_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="text-left p-2.5 rounded-xl bg-white border border-[#E4E4E7] hover:border-[#EA580C] hover:bg-[#FFF7ED]/40 transition-colors text-xs group"
                  >
                    <div className="font-semibold text-[#18181B] group-hover:text-[#EA580C] truncate">
                      {preset.title}
                    </div>
                    <div className="text-[11px] text-[#71717A] mt-0.5">{preset.badge}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Agent Basics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Agent Name" required>
                <Input
                  type="text"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="e.g. Sonal (EdTech Counsellor)"
                  required
                />
              </FormField>

              <FormField label="Primary Language">
                <Select
                  value={primaryLanguage}
                  onChange={(e) => setPrimaryLanguage(e.target.value)}
                  options={[
                    { value: 'hi-IN', label: 'Hindi (hi-IN) / Hinglish' },
                    { value: 'en-IN', label: 'Indian English (en-IN)' },
                    { value: 'mr-IN', label: 'Marathi (mr-IN)' },
                    { value: 'gu-IN', label: 'Gujarati (gu-IN)' },
                    { value: 'te-IN', label: 'Telugu (te-IN)' },
                    { value: 'ta-IN', label: 'Tamil (ta-IN)' },
                  ]}
                />
              </FormField>

              <FormField label={`Temperature (${temperature})`}>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full mt-2 accent-[#EA580C]"
                />
              </FormField>
            </div>

            {/* First Welcome Greeting */}
            <FormField label="Outbound & Inbound First Greeting (Welcome Message)">
              <Textarea
                rows={2}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                placeholder="Greeting spoken automatically when call connects..."
              />
            </FormField>

            {/* Full System Prompt Canvas */}
            <FormField
              label={
                <span className="flex items-center justify-between w-full">
                  <span>System Prompt Instructions &amp; Persona Guidelines</span>
                  <span className="text-[11px] font-normal text-[#71717A] font-mono">
                    {prompt.length} chars
                  </span>
                </span>
              }
              required
            >
              <Textarea
                rows={8}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="font-mono text-xs bg-[#FAFAFA]"
                placeholder="Detailed persona, conversational flow, objection handling rules, pricing constraints, and qualification criteria..."
                required
              />
            </FormField>

            {/* Chargeable Professional Support Billing Card */}
            <div className="rounded-2xl border border-[#FED7AA] bg-[#FFF7ED]/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <IndianRupee className="h-4 w-4 text-[#EA580C]" />
                  <span className="text-xs font-semibold text-[#18181B]">
                    Bill Organization for Managed Configuration Support
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={chargeSupport}
                    onChange={(e) => setChargeSupport(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-[#D4D4D8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#E4E4E7] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#EA580C]" />
                </label>
              </div>
              <p className="text-xs text-[#71717A]">
                Enabling this logs a professional support charge to the tenant&apos;s financial
                ledger.
              </p>

              {chargeSupport && (
                <div className="space-y-3 pt-3 border-t border-[#FED7AA]">
                  <div>
                    <span className="block text-xs font-medium text-[#18181B] mb-1.5">
                      Support Packages
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        {
                          fee: 500,
                          label: 'Quick Setup',
                          note: 'Quick Setup Support',
                        },
                        {
                          fee: 1500,
                          label: 'Standard',
                          note: 'Standard Support',
                        },
                        {
                          fee: 3000,
                          label: 'Special',
                          note: 'Special Support',
                        },
                      ].map((pkg) => (
                        <button
                          key={pkg.fee}
                          type="button"
                          onClick={() => {
                            setSupportFeeInr(pkg.fee);
                            setSupportNotes(pkg.note);
                          }}
                          className={`rounded-xl p-2.5 text-left text-xs border transition-colors ${
                            supportFeeInr === pkg.fee
                              ? 'border-[#EA580C] bg-white ring-1 ring-[#EA580C]'
                              : 'border-[#E4E4E7] bg-white/80 hover:bg-white'
                          }`}
                        >
                          <div className="font-semibold text-[#18181B]">{pkg.label}</div>
                          <div className="text-xs font-mono text-[#EA580C] font-semibold">
                            ₹{pkg.fee.toLocaleString('en-IN')}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField label="Support Fee Amount (INR)">
                      <Input
                        type="number"
                        step="100"
                        min="0"
                        value={supportFeeInr}
                        onChange={(e) => setSupportFeeInr(parseFloat(e.target.value) || 0)}
                        className="font-mono"
                        placeholder="1500"
                      />
                    </FormField>
                    <FormField label="Invoice Item / Ledger Description">
                      <Input
                        type="text"
                        value={supportNotes}
                        onChange={(e) => setSupportNotes(e.target.value)}
                        placeholder="Professional Prompt Engineering & Voice Agent Support"
                      />
                    </FormField>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7]">
              <Button type="button" variant="outline" size="sm" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={saving}
                leftIcon={!saving ? <Save className="w-3.5 h-3.5" /> : undefined}
              >
                {saving ? 'Applying Configuration...' : 'Save & Apply to Organization'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
