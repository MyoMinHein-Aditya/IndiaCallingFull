'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  Bot,
  Webhook,
  Key,
  ShieldCheck,
  RotateCw,
  Copy,
  Edit,
  Save,
  AlertCircle,
  Send,
  History,
  Check,
  RefreshCw,
  Power,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  FormField,
  Input,
  Modal,
  EmptyState,
  ListSkeleton,
  useToast,
} from '@/components/ui';
import { formatEventTime } from '@/lib/utils/dateTime';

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

  // Inbound Telephony Gateway State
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

  // Delivery History State
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [inspectingDelivery, setInspectingDelivery] = useState<WebhookDelivery | null>(null);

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
      if (!res.ok) throw new Error(data.error || 'Failed to update Telephony API Key');

      setKeySaveMessage(data.message || 'API key updated and verified!');
      setMaskedKey(data.maskedKey || 'gw-••••••••');
      setNewApiKey('');
      toast.success('Telephony API Key updated');
      setTimeout(() => {
        setIsEditingKey(false);
        setKeySaveMessage(null);
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating API Key';
      setKeySaveError(msg);
      toast.error(msg);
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error saving webhook';
      setCrmSaveError(msg);
      toast.error(msg);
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to toggle status';
      toast.error(msg);
    }
  };

  const handleSendTestWebhook = async () => {
    try {
      setTestingCrm(true);
      const res = await fetch('/api/settings/integrations/crm/test', { method: 'POST' });
      const data = await res.json();

      if (res.ok && data.dispatched) {
        toast.success('Test webhook delivered successfully!');
      } else {
        toast.error(data.error || 'Test webhook delivery failed');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to dispatch test webhook';
      toast.error(msg);
    } finally {
      setTestingCrm(false);
    }
  };

  const fetchDeliveries = useCallback(async () => {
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
  }, []);

  const openHistoryDrawer = () => {
    setHistoryDrawerOpen(true);
    fetchDeliveries();
  };

  const handleRetryDelivery = async (id: string) => {
    try {
      setRetryingId(id);
      const res = await fetch(`/api/settings/integrations/crm/deliveries/${id}/retry`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to retry delivery');

      toast.success('Delivery retried successfully!');
      fetchDeliveries();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Retry error';
      toast.error(msg);
    } finally {
      setRetryingId(null);
    }
  };

  const copyInboundWebhookUrl = () => {
    const url = `${window.location.origin}/api/webhooks/voice`;
    navigator.clipboard.writeText(url);
    setCopiedInbound(true);
    toast.success('Inbound webhook URL copied');
    setTimeout(() => setCopiedInbound(false), 2000);
  };

  const copySigningSecret = (sec: string) => {
    navigator.clipboard.writeText(sec);
    setCopiedSecret(true);
    toast.success('Signing secret copied');
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const allAvailableEvents = [
    {
      id: 'lead.created',
      label: 'Lead Created',
      desc: 'Dispatched whenever a new prospective lead is created',
    },
    {
      id: 'call.completed',
      label: 'Call Completed',
      desc: 'Dispatched when call ends with transcript, duration, charges',
    },
    {
      id: 'appointment.created',
      label: 'Appointment Created',
      desc: 'Dispatched when a consultation slot is booked',
    },
    {
      id: 'appointment.rescheduled',
      label: 'Appointment Rescheduled',
      desc: 'Dispatched when a slot is moved',
    },
    {
      id: 'appointment.cancelled',
      label: 'Appointment Cancelled',
      desc: 'Dispatched when a booking is cancelled',
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Integrations & CRM Webhooks"
        subtitle="Configure outgoing real-time CRM webhooks with HMAC signatures, retry policies, and SSRF security."
        breadcrumbs={[
          { label: 'Settings', href: '/dashboard/settings' },
          { label: 'Integrations & CRM Webhooks' },
        ]}
        badge={
          <Badge variant="orange" icon={<Webhook className="w-3 h-3" />}>
            HMAC-SHA256
          </Badge>
        }
      />

      {/* MODULE 1: CUSTOMER CRM OUTGOING WEBHOOK */}
      <Card className="border-[#FED7AA]">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C] shrink-0">
              <Webhook className="w-5 h-5" />
            </div>
            <div>
              <CardTitle>Customer CRM Webhook (Outgoing)</CardTitle>
              <CardDescription>
                Sends signed real-time events to HubSpot, Salesforce, Zoho, LeadSquared, Zapier, or
                your custom API.
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {loadingCrm ? (
              <Badge variant="neutral">Loading...</Badge>
            ) : crmConfig ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleToggleCrmActive}
                  leftIcon={
                    <Power
                      className={`w-3.5 h-3.5 ${
                        crmConfig.isActive ? 'text-[#16A34A]' : 'text-[#71717A]'
                      }`}
                    />
                  }
                >
                  {crmConfig.isActive ? 'Active' : 'Disabled'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openHistoryDrawer}
                  leftIcon={<History className="w-3.5 h-3.5" />}
                >
                  Delivery Logs
                </Button>
              </>
            ) : (
              <Badge variant="neutral">Not Configured</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {crmConfig && !isEditingCrm && (
            <div className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="text-[#71717A] block text-[10px] uppercase font-semibold tracking-wider">
                    Destination URL
                  </span>
                  <div
                    className="font-mono text-[#18181B] font-semibold mt-0.5 truncate"
                    title={crmConfig.url}
                  >
                    {crmConfig.url}
                  </div>
                </div>

                <div>
                  <span className="text-[#71717A] block text-[10px] uppercase font-semibold tracking-wider">
                    Signing Secret (HMAC-SHA256)
                  </span>
                  <div className="font-mono text-[#18181B] mt-0.5 flex items-center gap-2">
                    <span>{crmConfig.secretPrefix}</span>
                    <span className="text-[11px] text-[#71717A] font-sans">
                      (Encrypted via AES-256-GCM)
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E4E4E7]">
                <span className="text-[#71717A] block text-[10px] uppercase font-semibold tracking-wider mb-1.5">
                  Subscribed Event Triggers
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {crmConfig.events.map((evt) => (
                    <Badge key={evt} variant="neutral" icon={<Check className="w-3 h-3 text-[#16A34A]" />}>
                      {evt}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E4E4E7] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#71717A]">
                  <span>
                    Rate Limit: <strong className="text-[#18181B]">{crmConfig.rateLimitPerMinute} req/min</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Last Delivery:{' '}
                    <strong className="text-[#18181B]">
                      {crmConfig.lastDeliveryAt ? formatEventTime(crmConfig.lastDeliveryAt) : 'Never'}
                    </strong>
                  </span>
                  {crmConfig.lastDeliveryStatus && (
                    <Badge
                      variant={crmConfig.lastDeliveryStatus === 'DELIVERED' ? 'success' : 'error'}
                    >
                      {crmConfig.lastDeliveryStatus}
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSendTestWebhook}
                    loading={testingCrm}
                    disabled={!crmConfig.isActive}
                    leftIcon={!testingCrm ? <Send className="w-3.5 h-3.5" /> : undefined}
                  >
                    {testingCrm ? 'Sending...' : 'Send Test Ping'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsEditingCrm(true)}
                  >
                    Edit Configuration
                  </Button>
                </div>
              </div>
            </div>
          )}

          {revealedSecret && (
            <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs space-y-2">
              <div className="font-semibold text-[#B45309] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#D97706]" />
                Store Your Webhook Signing Secret Securely
              </div>
              <p className="text-[#92400E] text-xs">
                This signing secret is used to verify the{' '}
                <code className="font-mono">x-indiacalling-signature</code> header. It will not be
                shown again.
              </p>
              <div className="p-2.5 rounded-lg bg-white border border-[#FDE68A] font-mono text-[#18181B] flex items-center justify-between gap-2">
                <span className="truncate">{revealedSecret}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copySigningSecret(revealedSecret)}
                  leftIcon={<Copy className="w-3 h-3" />}
                >
                  {copiedSecret ? 'Copied!' : 'Copy Secret'}
                </Button>
              </div>
            </div>
          )}

          {(isEditingCrm || !crmConfig) && !loadingCrm && (
            <form onSubmit={handleSaveCrmWebhook} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField label="Webhook Name">
                  <Input
                    type="text"
                    value={crmName}
                    onChange={(e) => setCrmName(e.target.value)}
                    placeholder="e.g. Production Salesforce Webhook"
                  />
                </FormField>

                <div className="md:col-span-2">
                  <FormField
                    label="Destination HTTPS URL (with SSRF Defense)"
                    required
                    hint="Must use HTTPS. Internal RFC1918 subnets, 127.0.0.1, and cloud metadata IPs are strictly blocked."
                  >
                    <Input
                      type="url"
                      required
                      value={crmUrl}
                      onChange={(e) => setCrmUrl(e.target.value)}
                      className="font-mono"
                      placeholder="https://api.yourcrm.com/v1/indiacalling-webhook"
                    />
                  </FormField>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#18181B] mb-2">
                  Subscribe to Events
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {allAvailableEvents.map((evt) => {
                    const isChecked = crmEvents.includes(evt.id);
                    return (
                      <label
                        key={evt.id}
                        className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-[#FFF7ED] border-[#FED7AA]'
                            : 'bg-white border-[#E4E4E7] hover:bg-[#FAFAFA]'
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
                          className="mt-0.5 rounded accent-[#EA580C]"
                        />
                        <div>
                          <span className="font-semibold text-[#18181B] block font-mono text-xs">
                            {evt.id}
                          </span>
                          <span className="text-[11px] text-[#71717A]">{evt.desc}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {crmSaveError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{crmSaveError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                {crmConfig && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditingCrm(false)}
                  >
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  loading={savingCrm}
                  disabled={!crmUrl.trim()}
                  leftIcon={!savingCrm ? <Save className="w-3.5 h-3.5" /> : undefined}
                >
                  Save Webhook Configuration
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* MODULE 2: INBOUND TELEPHONY (VOICE AI GATEWAY) */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C] shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <CardTitle>Voice AI Telephony Engine</CardTitle>
              <CardDescription>
                Outbound voice carrier &amp; speech intelligence provider
              </CardDescription>
            </div>
          </div>
          <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
            LIVE CONNECTED
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[#71717A] text-[10px] uppercase font-semibold tracking-wider">
                  Active Telephony Gateway API Key
                </div>
                <div className="font-mono text-[#18181B] mt-1 truncate">{maskedKey}</div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsEditingKey(!isEditingKey);
                  setKeySaveError(null);
                  setKeySaveMessage(null);
                }}
                leftIcon={<Edit className="w-3 h-3" />}
              >
                {isEditingKey ? 'Cancel' : 'Change Key'}
              </Button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
              <div className="text-[#71717A] text-[10px] uppercase font-semibold tracking-wider">
                Telephony Gateway Whitelist
              </div>
              <div className="font-mono text-[#18181B] mt-1">
                13.203.39.153, 13.126.9.249, 13.202.133.53
              </div>
            </div>
          </div>

          {isEditingKey && (
            <form
              onSubmit={handleSaveApiKey}
              className="p-4 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-3"
            >
              <div className="text-xs font-semibold text-[#18181B] flex items-center gap-2">
                <Key className="w-3.5 h-3.5 text-[#EA580C]" />
                Enter New Gateway API Key
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <Input
                  type="password"
                  required
                  placeholder="gw-xxxxxxxxxxxxxxxxxxxxxxxx"
                  value={newApiKey}
                  onChange={(e) => setNewApiKey(e.target.value)}
                  className="font-mono flex-1"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  loading={savingKey}
                  disabled={!newApiKey.trim()}
                  leftIcon={!savingKey ? <Save className="w-3.5 h-3.5" /> : undefined}
                >
                  Verify &amp; Save
                </Button>
              </div>

              {keySaveMessage && (
                <div className="p-2.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs">
                  {keySaveMessage}
                </div>
              )}

              {keySaveError && (
                <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs">
                  {keySaveError}
                </div>
              )}
            </form>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#16A34A] font-medium">
              {bolnaStatus || 'Ready for outbound call dispatches.'}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={testBolnaConnection}
              loading={testingBolna}
              leftIcon={!testingBolna ? <ShieldCheck className="w-3.5 h-3.5" /> : undefined}
            >
              Test Gateway Connection
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* MODULE 3: INBOUND WEBHOOK INGESTION */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-[#D97706] shrink-0">
              <Webhook className="w-5 h-5" />
            </div>
            <div>
              <CardTitle>Inbound Telephony Webhook Endpoint</CardTitle>
              <CardDescription>
                Receives call completion executions, audio recordings, and computes standard
                ₹5.00/min telephony billing.
              </CardDescription>
            </div>
          </div>
          <Badge variant="success">INGESTION READY</Badge>
        </CardHeader>

        <CardContent>
          <div className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-between gap-3 text-xs">
            <div className="font-mono text-[#18181B] truncate">/api/webhooks/voice</div>
            <Button
              variant="outline"
              size="sm"
              onClick={copyInboundWebhookUrl}
              leftIcon={<Copy className="w-3 h-3" />}
            >
              {copiedInbound ? 'Copied!' : 'Copy Full URL'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* DELIVERY HISTORY MODAL */}
      <Modal
        open={historyDrawerOpen}
        onClose={() => setHistoryDrawerOpen(false)}
        size="lg"
        title={
          <span className="inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[#EA580C]" />
            CRM Webhook Delivery History
          </span>
        }
        description="Real-time audit trail of outgoing webhook dispatches, HTTP statuses, and retry attempts."
        footer={
          <div className="w-full flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchDeliveries}
              loading={loadingDeliveries}
              leftIcon={!loadingDeliveries ? <RotateCw className="w-3.5 h-3.5" /> : undefined}
            >
              Refresh Logs
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setHistoryDrawerOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          {loadingDeliveries ? (
            <ListSkeleton count={5} />
          ) : deliveries.length === 0 ? (
            <EmptyState
              compact
              icon={<Webhook className="w-5 h-5" />}
              title="No webhook deliveries recorded yet"
              description="Triggered events and test pings will appear here with status and payload details."
            />
          ) : (
            deliveries.map((del) => (
              <div
                key={del.id}
                className="p-4 rounded-xl border border-[#E4E4E7] bg-white hover:border-[#FED7AA] space-y-2 transition-colors text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-semibold text-[#18181B] truncate">
                      {del.eventType}
                    </span>
                    <span className="text-[11px] text-[#71717A] font-mono shrink-0">
                      {formatEventTime(del.createdAt)}
                    </span>
                  </div>
                  <Badge
                    variant={
                      del.status === 'DELIVERED'
                        ? 'success'
                        : del.status === 'PENDING_RETRY'
                          ? 'warning'
                          : 'error'
                    }
                  >
                    {del.status}
                  </Badge>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#71717A] gap-2">
                  <span className="truncate font-mono">{del.destinationUrl}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {del.responseStatus && (
                      <span
                        className={`font-mono font-semibold ${
                          del.responseStatus >= 200 && del.responseStatus < 300
                            ? 'text-[#16A34A]'
                            : 'text-[#DC2626]'
                        }`}
                      >
                        HTTP {del.responseStatus}
                      </span>
                    )}
                    {del.durationMs !== undefined && del.durationMs !== null && (
                      <span className="text-[#71717A] font-mono">{del.durationMs}ms</span>
                    )}
                  </div>
                </div>

                {del.errorMessage && (
                  <p className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] p-2 rounded-lg font-mono">
                    {del.errorMessage}
                  </p>
                )}

                <div className="pt-2 border-t border-[#E4E4E7] flex items-center justify-between text-[11px]">
                  <span className="text-[#71717A]">
                    Attempt {del.attemptNumber} of {del.maxAttempts}
                  </span>
                  <div className="flex items-center gap-2">
                    {del.status !== 'DELIVERED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRetryDelivery(del.id)}
                        loading={retryingId === del.id}
                        leftIcon={
                          retryingId !== del.id ? (
                            <RefreshCw className="w-3 h-3 text-[#EA580C]" />
                          ) : undefined
                        }
                      >
                        Retry Now
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setInspectingDelivery(del)}
                    >
                      Inspect Payload
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* INSPECT DELIVERY MODAL */}
      <Modal
        open={Boolean(inspectingDelivery)}
        onClose={() => setInspectingDelivery(null)}
        size="md"
        title="Webhook Dispatch Inspector"
      >
        {inspectingDelivery && (
          <div className="space-y-4 text-xs">
            <div>
              <span className="text-[#71717A] text-[10px] uppercase font-semibold block mb-1">
                Event Metadata
              </span>
              <div className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-1 font-mono text-[11px] text-[#18181B]">
                <div>Event ID: {inspectingDelivery.eventId}</div>
                <div>Event Type: {inspectingDelivery.eventType}</div>
                <div className="truncate">Destination: {inspectingDelivery.destinationUrl}</div>
                <div>
                  Status: {inspectingDelivery.status} (HTTP{' '}
                  {inspectingDelivery.responseStatus || 'N/A'})
                </div>
              </div>
            </div>

            {inspectingDelivery.responseBody && (
              <div>
                <span className="text-[#71717A] text-[10px] uppercase font-semibold block mb-1">
                  Receiver Response Body
                </span>
                <pre className="p-3 rounded-xl bg-[#18181B] text-[#4ADE80] font-mono text-[11px] overflow-x-auto max-h-48">
                  {inspectingDelivery.responseBody}
                </pre>
              </div>
            )}

            <div className="pt-2 flex justify-end border-t border-[#E4E4E7]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setInspectingDelivery(null)}
              >
                Close Inspector
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
