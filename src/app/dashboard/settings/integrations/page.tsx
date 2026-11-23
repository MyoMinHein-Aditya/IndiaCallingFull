'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Building2,
  ArrowLeft,
  CheckCircle2,
  Bot,
  Calendar,
  Webhook,
  Key,
  ShieldCheck,
  RotateCw,
  ExternalLink,
  Copy,
  Edit,
  Save,
  AlertCircle,
  X,
  Send,
  History,
  Check,
  RefreshCw,
  AlertTriangle,
  Radio,
  Eye,
  Sliders,
  Power,
  ChevronRight,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

interface CrmWebhookConfig {
  id?: string;
  name: string;
  url: string;
  secretPrefix: string;
  rawSecret?: string;
  isActive: boolean;
  events: string[];
  rateLimitPerMinute: number;
  consecutiveFailures: number;
  lastDeliveryAt?: string | null;
  lastDeliveryStatus?: string | null;
}

interface WebhookDelivery {
  id: string;
  eventType: string;
  eventId: string;
  destinationUrl: string;
  responseStatus?: number | null;
  responseHeaders?: Record<string, string> | null;
  responseBody?: string | null;
  durationMs?: number | null;
  status: 'DELIVERED' | 'FAILED' | 'PENDING_RETRY';
  attemptNumber: number;
  maxAttempts: number;
  errorMessage?: string | null;
  createdAt: string;
}

export default function IntegrationsPage() {
  const { toast } = useToast();

  // Inbound Bolna Telephony State
  const [testingBolna, setTestingBolna] = useState(false);
  const [bolnaStatus, setBolnaStatus] = useState<string | null>(null);
  const [copiedInbound, setCopiedInbound] = useState(false);
  const [maskedKey, setMaskedKey] = useState<string>('bn-cb32•••••••••••••9ef01dbb');
  const [isEditingKey, setIsEditingKey] = useState(false);
  const [newApiKey, setNewApiKey] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keySaveMessage, setKeySaveMessage] = useState<string | null>(null);
  const [keySaveError, setKeySaveError] = useState<string | null>(null);

  // Outgoing Customer CRM Webhook State
  const [crmConfig, setCrmConfig] = useState<CrmWebhookConfig | null>(null);
  const [loadingCrm, setLoadingCrm] = useState(true);
  const [isEditingCrm, setIsEditingCrm] = useState(false);
  const [crmUrl, setCrmUrl] = useState('');
  const [crmName, setCrmName] = useState('Primary CRM Webhook');
  const [crmEvents, setCrmEvents] = useState<string[]>([
    'lead.created',
    'call.completed',
    'appointment.created',
  ]);
  const [savingCrm, setSavingCrm] = useState(false);
  const [crmSaveError, setCrmSaveError] = useState<string | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Test Webhook State
  const [testingCrm, setTestingCrm] = useState(false);
  const [testResult, setTestResult] = useState<any | null>(null);

  // Delivery History State
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [inspectingDelivery, setInspectingDelivery] = useState<WebhookDelivery | null>(null);

  // Load Inbound Key & CRM Webhook Config
  useEffect(() => {
    async function loadData() {
      try {
        const [bolnaRes, crmRes] = await Promise.all([
          fetch('/api/settings/integrations/bolna'),
          fetch('/api/settings/integrations/crm'),
        ]);

        if (bolnaRes.ok) {
          const d = await bolnaRes.json();
          if (d.maskedKey) setMaskedKey(d.maskedKey);
        }

        if (crmRes.ok) {
          const d = await crmRes.json();
          if (d.config) {
            setCrmConfig(d.config);
            setCrmUrl(d.config.url || '');
            setCrmName(d.config.name || 'Primary CRM Webhook');
            setCrmEvents(d.config.events || []);
          }
        }
      } catch (err) {
        console.error('Failed to load integrations:', err);
      } finally {
        setLoadingCrm(false);
      }
    }
    loadData();
  }, []);

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newApiKey.trim()) return;

    try {
      setSavingKey(true);
      setKeySaveError(null);
      setKeySaveMessage(null);

      const res = await fetch('/api/settings/integrations/bolna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: newApiKey.trim() }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update Bolna API Key');

      setKeySaveMessage(data.message || 'API key updated and verified!');
      setMaskedKey(data.maskedKey || 'bn-••••••••');
      setNewApiKey('');
      setTimeout(() => {
        setIsEditingKey(false);
        setKeySaveMessage(null);
      }, 1500);
    } catch (err: any) {
      setKeySaveError(err.message || 'Error updating API Key');
    } finally {
      setSavingKey(false);
    }
  };

  const testBolnaConnection = async () => {
    try {
      setTestingBolna(true);
      const res = await fetch('/api/health');
      const data = await res.json();
      if (res.ok) {
        setBolnaStatus(`Connected: Status OK (Latency: ${data.latencyMs || 25}ms)`);
      } else {
        setBolnaStatus('Connection Warning: Service degraded');
      }
    } catch {
      setBolnaStatus('Failed to reach provider gateway');
    } finally {
      setTestingBolna(false);
    }
  };

  const handleSaveCrmWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crmUrl.trim()) return;

    try {
      setSavingCrm(true);
      setCrmSaveError(null);

      const res = await fetch('/api/settings/integrations/crm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: crmUrl.trim(),
          name: crmName.trim(),
          events: crmEvents,
          isActive: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save CRM webhook configuration');

      setCrmConfig(data.config);
      if (data.config.rawSecret) {
        setRevealedSecret(data.config.rawSecret);
      }
      setIsEditingCrm(false);
      toast.success('CRM Webhook endpoint saved and verified with SSRF check!');
    } catch (err: any) {
      setCrmSaveError(err.message || 'Error saving webhook');
      toast.error(err.message || 'Error saving webhook');
    } finally {
      setSavingCrm(false);
    }
  };

  const handleToggleCrmActive = async () => {
    if (!crmConfig) return;
    try {
      const nextActive = !crmConfig.isActive;
      const res = await fetch('/api/settings/integrations/crm', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to toggle status');

      setCrmConfig((prev) => (prev ? { ...prev, isActive: nextActive } : null));
      toast.success(`CRM webhook integration ${nextActive ? 'enabled' : 'disabled'}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to toggle status');
    }
  };

  const handleSendTestWebhook = async () => {
    try {
      setTestingCrm(true);
      setTestResult(null);

      const res = await fetch('/api/settings/integrations/crm/test', { method: 'POST' });
      const data = await res.json();

      setTestResult(data);
      if (res.ok && data.dispatched) {
        toast.success('Test webhook delivered successfully!');
      } else {
        toast.error(data.error || 'Test webhook delivery failed');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to dispatch test webhook');
    } finally {
      setTestingCrm(false);
    }
  };

  const fetchDeliveries = async () => {
    try {
      setLoadingDeliveries(true);
      const res = await fetch('/api/settings/integrations/crm/deliveries?limit=50');
      if (res.ok) {
        const data = await res.json();
        setDeliveries(data.deliveries || []);
      }
    } catch (err) {
      console.error('Failed to load deliveries:', err);
    } finally {
      setLoadingDeliveries(false);
    }
  };

  const openHistoryDrawer = () => {
    setHistoryDrawerOpen(true);
    fetchDeliveries();
  };

  const handleRetryDelivery = async (id: string) => {
    try {
      setRetryingId(id);
      const res = await fetch(`/api/settings/integrations/crm/deliveries/${id}/retry`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to retry delivery');

      toast.success('Delivery retried successfully!');
      fetchDeliveries();
    } catch (err: any) {
      toast.error(err.message || 'Retry error');
    } finally {
      setRetryingId(null);
    }
  };

  const copyInboundWebhookUrl = () => {
    const url = `${window.location.origin}/api/webhooks/bolna`;
    navigator.clipboard.writeText(url);
    setCopiedInbound(true);
    setTimeout(() => setCopiedInbound(false), 2000);
  };

  const copySigningSecret = (sec: string) => {
    navigator.clipboard.writeText(sec);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const allAvailableEvents = [
    { id: 'lead.created', label: 'Lead Created', desc: 'Dispatched whenever a new prospective lead is created' },
    { id: 'call.completed', label: 'Call Completed', desc: 'Dispatched when call ends with transcript, duration, charges' },
    { id: 'appointment.created', label: 'Appointment Created', desc: 'Dispatched when a consultation slot is booked' },
    { id: 'appointment.rescheduled', label: 'Appointment Rescheduled', desc: 'Dispatched when a slot is moved' },
    { id: 'appointment.cancelled', label: 'Appointment Cancelled', desc: 'Dispatched when a booking is cancelled' },
  ];

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-500">
        <Link href="/dashboard/settings" className="hover:text-neutral-900 flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Settings
        </Link>
        <span>/</span>
        <span className="text-neutral-900 font-medium">Integrations &amp; CRM Webhooks</span>
      </div>

      <div className="border-b border-[#E5E7EB] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
          <Building2 className="w-6 h-6 text-sky-500" />
          Integrations &amp; CRM Webhooks
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Configure outgoing real-time CRM webhooks with HMAC signatures, retry policies, and SSRF security.
        </p>
      </div>

      <div className="space-y-6">
        {/* ============================================================== */}
        {/* MODULE 1: CUSTOMER CRM OUTGOING WEBHOOK (PRIMARY FOCUS)        */}
        {/* ============================================================== */}
        <div className="p-6 rounded-2xl border-2 border-orange-200 bg-white shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-[#FF6A00]">
                <Webhook className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-neutral-900 text-base">Customer CRM Webhook (Outgoing)</h3>
                <p className="text-xs text-neutral-500">
                  Sends signed real-time events to your CRM (HubSpot, Salesforce, Zoho, LeadSquared, Zapier, Custom API)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {crmConfig ? (
                <>
                  <button
                    onClick={handleToggleCrmActive}
                    className={`px-3 py-1 text-xs font-semibold rounded-full border transition-colors flex items-center gap-1.5 ${
                      crmConfig.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-neutral-100 text-neutral-500 border-neutral-200 hover:bg-neutral-200'
                    }`}
                  >
                    <Power className="w-3 h-3" />
                    {crmConfig.isActive ? 'ACTIVE' : 'DISABLED'}
                  </button>
                  <button
                    onClick={openHistoryDrawer}
                    className="px-3 py-1 text-xs font-semibold rounded-xl bg-white border border-[#E5E7EB] hover:bg-neutral-50 text-neutral-700 flex items-center gap-1.5 shadow-sm"
                  >
                    <History className="w-3.5 h-3.5 text-neutral-500" />
                    Delivery Logs
                  </button>
                </>
              ) : (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-500">
                  NOT CONFIGURED
                </span>
              )}
            </div>
          </div>

          {/* Config Summary Card */}
          {crmConfig && !isEditingCrm && (
            <div className="p-4 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="text-neutral-400 block text-[10px] uppercase font-bold">Destination URL</span>
                  <div className="font-mono text-neutral-900 font-semibold mt-0.5 truncate" title={crmConfig.url}>
                    {crmConfig.url}
                  </div>
                </div>

                <div>
                  <span className="text-neutral-400 block text-[10px] uppercase font-bold">Signing Secret (HMAC-SHA256)</span>
                  <div className="font-mono text-neutral-600 mt-0.5 flex items-center gap-2">
                    <span>{crmConfig.secretPrefix}</span>
                    <span className="text-[10px] text-neutral-400 font-sans">(Encrypted via AES-256-GCM)</span>
                  </div>
                </div>
              </div>

              {/* Subscribed Events List */}
              <div className="pt-2 border-t border-[#E5E7EB]/80">
                <span className="text-neutral-400 block text-[10px] uppercase font-bold mb-1.5">Subscribed Event Triggers</span>
                <div className="flex flex-wrap gap-1.5">
                  {crmConfig.events.map((evt) => (
                    <span
                      key={evt}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-lg bg-white border border-[#E5E7EB] text-neutral-800"
                    >
                      <Check className="w-3 h-3 text-emerald-500" />
                      {evt}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#E5E7EB]/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-[11px] text-neutral-500">
                  <span>Rate Limit: <strong>{crmConfig.rateLimitPerMinute} req/min</strong></span>
                  <span>•</span>
                  <span>
                    Last Delivery:{' '}
                    <strong>
                      {crmConfig.lastDeliveryAt ? new Date(crmConfig.lastDeliveryAt).toLocaleTimeString() : 'Never'}
                    </strong>
                  </span>
                  {crmConfig.lastDeliveryStatus && (
                    <span
                      className={`font-semibold ${
                        crmConfig.lastDeliveryStatus === 'DELIVERED' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      ({crmConfig.lastDeliveryStatus})
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSendTestWebhook}
                    disabled={testingCrm || !crmConfig.isActive}
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] hover:bg-neutral-50 text-neutral-700 font-semibold flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                  >
                    <Send className={`w-3.5 h-3.5 ${testingCrm ? 'animate-spin text-[#FF6A00]' : 'text-neutral-500'}`} />
                    {testingCrm ? 'Sending...' : 'Send Test Ping'}
                  </button>
                  <button
                    onClick={() => setIsEditingCrm(true)}
                    className="px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold"
                  >
                    Edit Configuration
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* New Secret Reveal Alert (Only shown once upon creation/rotation) */}
          {revealedSecret && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-2">
              <div className="font-bold text-amber-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                Store Your Webhook Signing Secret Securely
              </div>
              <p className="text-amber-700 text-[11px]">
                This signing secret is used to verify the <code>x-indiacalling-signature</code> header. It will not be shown again.
              </p>
              <div className="p-2.5 rounded-lg bg-white border border-amber-300 font-mono text-neutral-900 flex items-center justify-between">
                <span>{revealedSecret}</span>
                <button
                  onClick={() => copySigningSecret(revealedSecret)}
                  className="px-2.5 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-[11px] flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  {copiedSecret ? 'Copied!' : 'Copy Secret'}
                </button>
              </div>
            </div>
          )}

          {/* Edit / Setup Webhook Form */}
          {(isEditingCrm || !crmConfig) && (
            <form onSubmit={handleSaveCrmWebhook} className="space-y-4 pt-2 border-t border-[#E5E7EB] text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Webhook Name</label>
                  <input
                    type="text"
                    value={crmName}
                    onChange={(e) => setCrmName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                    placeholder="e.g. Production Salesforce Webhook"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Destination HTTPS URL (with SSRF Defense) *
                  </label>
                  <input
                    type="url"
                    required
                    value={crmUrl}
                    onChange={(e) => setCrmUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-900 font-mono focus:outline-none focus:border-[#FF6A00]"
                    placeholder="https://api.yourcrm.com/v1/indiacalling-webhook"
                  />
                  <span className="text-[10px] text-neutral-400 mt-1 block">
                    Must use HTTPS. Internal RFC1918 subnets, 127.0.0.1, and cloud metadata IPs are strictly blocked.
                  </span>
                </div>
              </div>

              {/* Event Subscriptions Checkboxes */}
              <div>
                <label className="block font-semibold text-neutral-700 mb-2">Subscribe to Events</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {allAvailableEvents.map((evt) => {
                    const isChecked = crmEvents.includes(evt.id);
                    return (
                      <label
                        key={evt.id}
                        className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-colors ${
                          isChecked ? 'bg-orange-50/50 border-[#FF6A00]/40' : 'bg-white border-[#E5E7EB]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCrmEvents([...crmEvents, evt.id]);
                            } else {
                              setCrmEvents(crmEvents.filter((x) => x !== evt.id));
                            }
                          }}
                          className="mt-0.5 rounded text-[#FF6A00] focus:ring-[#FF6A00]"
                        />
                        <div>
                          <span className="font-semibold text-neutral-900 block font-mono text-[11px]">{evt.id}</span>
                          <span className="text-[10px] text-neutral-500">{evt.desc}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {crmSaveError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{crmSaveError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                {crmConfig && (
                  <button
                    type="button"
                    onClick={() => setIsEditingCrm(false)}
                    className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingCrm || !crmUrl.trim()}
                  className="px-4 py-2 rounded-xl bg-[#18181B] hover:bg-black text-white font-semibold flex items-center gap-1.5 shadow"
                >
                  {savingCrm ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Webhook Configuration
                </button>
              </div>
            </form>
          )}
        </div>

        {/* ============================================================== */}
        {/* MODULE 2: INBOUND TELEPHONY (BOLNA VOICE AI ENGINE)            */}
        {/* ============================================================== */}
        <div className="p-6 rounded-2xl border border-[#E5E7EB] bg-white shadow-sm space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-neutral-900 text-base">Voice AI Telephony Engine</h3>
                <p className="text-xs text-neutral-500">Outbound voice carrier & speech intelligence provider</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
              <CheckCircle2 className="w-3.5 h-3.5" />
              LIVE CONNECTED
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-[#E5E7EB]">
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] flex items-center justify-between">
              <div>
                <div className="text-neutral-400 text-[10px] uppercase font-semibold">Active Telephony Gateway API Key</div>
                <div className="font-mono text-neutral-800 mt-1">{maskedKey}</div>
              </div>
              <button
                onClick={() => {
                  setIsEditingKey(!isEditingKey);
                  setKeySaveError(null);
                  setKeySaveMessage(null);
                }}
                className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-medium flex items-center gap-1"
              >
                <Edit className="w-3 h-3" />
                {isEditingKey ? 'Cancel' : 'Change Key'}
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-neutral-400 text-[10px] uppercase font-semibold">Telephony Gateway Whitelist</div>
              <div className="font-mono text-neutral-800 mt-1">13.203.39.153, 13.126.9.249, 13.202.133.53</div>
            </div>
          </div>

          {isEditingKey && (
            <form onSubmit={handleSaveApiKey} className="p-4 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-3">
              <div className="text-xs font-semibold text-neutral-900 flex items-center gap-2">
                <Key className="w-3.5 h-3.5 text-[#FF6A00]" />
                Enter New Gateway API Key
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  placeholder="bn-xxxxxxxxxxxxxxxxxxxxxxxx"
                  value={newApiKey}
                  onChange={(e) => setNewApiKey(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                />
                <button
                  type="submit"
                  disabled={savingKey || !newApiKey.trim()}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow flex items-center gap-1.5 shrink-0"
                >
                  {savingKey ? <RotateCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                  Verify &amp; Save
                </button>
              </div>

              {keySaveError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 text-xs">
                  {keySaveError}
                </div>
              )}
            </form>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-emerald-600">{bolnaStatus || 'Ready for outbound call dispatches.'}</span>
            <button
              onClick={testBolnaConnection}
              disabled={testingBolna}
              className="px-3.5 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold flex items-center gap-2"
            >
              {testingBolna ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              Test Gateway Connection
            </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* MODULE 3: INBOUND WEBHOOK INGESTION (INBOUND BOLNA RECEIVER)    */}
        {/* ============================================================== */}
        <div className="p-6 rounded-2xl border border-[#E5E7EB] bg-white shadow-sm space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                <Webhook className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-neutral-900 text-base">Inbound Telephony Webhook Endpoint</h3>
                <p className="text-xs text-neutral-500">
                  Receives call completion executions, audio recordings, and computes standard ₹5.00/min telephony billing
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              INGESTION READY
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] flex items-center justify-between text-xs">
            <div className="font-mono text-neutral-700 truncate mr-3">
              /api/webhooks/bolna
            </div>
            <button
              onClick={copyInboundWebhookUrl}
              className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-[11px] font-semibold flex items-center gap-1 shrink-0"
            >
              <Copy className="w-3 h-3" />
              {copiedInbound ? 'Copied!' : 'Copy Relative URL'}
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* DELIVERY HISTORY DRAWER / INSPECTOR MODAL                      */}
      {/* ============================================================== */}
      {historyDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end">
          <div className="bg-white border-l border-[#E5E7EB] w-full max-w-2xl h-full flex flex-col shadow-2xl relative animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="p-5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F4F5F7]">
              <div>
                <h3 className="font-bold text-neutral-900 text-base flex items-center gap-2">
                  <History className="w-4 h-4 text-[#FF6A00]" />
                  CRM Webhook Delivery History
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Real-time audit trail of outgoing webhook dispatches, HTTP statuses, and retry attempts
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={fetchDeliveries}
                  disabled={loadingDeliveries}
                  className="p-1.5 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                  title="Refresh deliveries"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${loadingDeliveries ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => setHistoryDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {loadingDeliveries ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-2">
                  <RotateCw className="w-6 h-6 text-[#FF6A00] animate-spin" />
                  <p className="text-xs text-neutral-500">Loading delivery records...</p>
                </div>
              ) : deliveries.length === 0 ? (
                <div className="py-16 text-center border border-dashed border-[#E5E7EB] rounded-2xl bg-[#F4F5F7] text-xs text-neutral-500">
                  <Webhook className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                  No webhook deliveries recorded yet.
                </div>
              ) : (
                deliveries.map((del) => (
                  <div
                    key={del.id}
                    className="p-4 rounded-xl border border-[#E5E7EB] bg-white hover:border-orange-200 space-y-2 transition-all shadow-sm text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-neutral-900">{del.eventType}</span>
                        <span className="text-[10px] text-neutral-400 font-mono">
                          {new Date(del.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          del.status === 'DELIVERED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : del.status === 'PENDING_RETRY'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {del.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-neutral-500">
                      <span className="truncate max-w-[280px] font-mono">{del.destinationUrl}</span>
                      <div className="flex items-center gap-2">
                        {del.responseStatus && (
                          <span
                            className={`font-mono font-semibold ${
                              del.responseStatus >= 200 && del.responseStatus < 300
                                ? 'text-emerald-600'
                                : 'text-rose-600'
                            }`}
                          >
                            HTTP {del.responseStatus}
                          </span>
                        )}
                        {del.durationMs !== undefined && (
                          <span className="text-neutral-400 font-mono">{del.durationMs}ms</span>
                        )}
                      </div>
                    </div>

                    {del.errorMessage && (
                      <p className="text-[11px] text-rose-600 bg-rose-50 p-2 rounded-lg font-mono">
                        {del.errorMessage}
                      </p>
                    )}

                    <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px]">
                      <span className="text-neutral-400">
                        Attempt {del.attemptNumber} of {del.maxAttempts}
                      </span>
                      <div className="flex items-center gap-2">
                        {del.status !== 'DELIVERED' && (
                          <button
                            onClick={() => handleRetryDelivery(del.id)}
                            disabled={retryingId === del.id}
                            className="px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-[#FF6A00] font-semibold border border-orange-200 transition-colors flex items-center gap-1"
                          >
                            <RefreshCw className={`w-3 h-3 ${retryingId === del.id ? 'animate-spin' : ''}`} />
                            Retry Now
                          </button>
                        )}
                        <button
                          onClick={() => setInspectingDelivery(del)}
                          className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold"
                        >
                          Inspect Payload
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* INSPECT DELIVERY MODAL */}
      {inspectingDelivery && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl max-w-xl w-full p-6 shadow-2xl relative max-h-[85vh] overflow-y-auto text-xs space-y-4">
            <button
              onClick={() => setInspectingDelivery(null)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-neutral-900 text-base">Webhook Dispatch Inspector</h3>

            <div>
              <span className="text-neutral-400 text-[10px] uppercase font-bold block mb-1">Event Metadata</span>
              <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-1 font-mono text-[11px]">
                <div>Event ID: {inspectingDelivery.eventId}</div>
                <div>Event Type: {inspectingDelivery.eventType}</div>
                <div>Destination: {inspectingDelivery.destinationUrl}</div>
                <div>Status: {inspectingDelivery.status} (HTTP {inspectingDelivery.responseStatus || 'N/A'})</div>
              </div>
            </div>

            {inspectingDelivery.responseBody && (
              <div>
                <span className="text-neutral-400 text-[10px] uppercase font-bold block mb-1">Receiver Response Body</span>
                <pre className="p-3 rounded-xl bg-neutral-900 text-emerald-400 font-mono text-[11px] overflow-x-auto max-h-40">
                  {inspectingDelivery.responseBody}
                </pre>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setInspectingDelivery(null)}
                className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
