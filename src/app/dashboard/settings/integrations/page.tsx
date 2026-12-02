'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Bot,
  Webhook,
  RotateCw,
  Copy,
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
import { useAuth } from '@/components/auth/AuthProvider';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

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
  const { membership } = useAuth();
  // Mirrors the API: saving or toggling the CRM webhook requires org:manage_profile.
  const canManageCrm = membership
    ? rolePolicy.hasPermission(membership.role, PERMISSIONS.ORG_MANAGE_PROFILE, membership.permissions || [])
    : false;

  // Inbound Telephony Gateway State
  const [maskedKey, setMaskedKey] = useState<string>('');
  const [gatewayConfigured, setGatewayConfigured] = useState(false);
  const [gatewayLoading, setGatewayLoading] = useState(true);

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
          setGatewayConfigured(Boolean(d.isConfigured));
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
        setGatewayLoading(false);
      }
    }
    loadData();
  }, []);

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
        title="Integrations"
        subtitle="Send call and lead events to your CRM, and see the status of the voice platform that places your calls."
        breadcrumbs={[
          { label: 'Settings', href: '/dashboard/settings' },
          { label: 'Integrations' },
        ]}
      />

      {/* MODULE 1: CUSTOMER CRM OUTGOING WEBHOOK */}
      <Card>
        <CardHeader className="flex-col sm:flex-row">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
              CRM webhook
            </CardTitle>
            <CardDescription>
              Sends signed events to your CRM or any HTTPS endpoint (for example HubSpot, Salesforce, Zoho,
              LeadSquared or Zapier) as calls and appointments happen.
            </CardDescription>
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
                  disabled={!canManageCrm}
                  leftIcon={
                    <Power
                      className={`w-3.5 h-3.5 ${
                        crmConfig.isActive ? 'text-[#138A4B]' : 'text-[#6E6556]'
                      }`}
                    />
                  }
                >
                  {crmConfig.isActive ? 'On, click to turn off' : 'Off, click to turn on'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openHistoryDrawer}
                  leftIcon={<History className="w-3.5 h-3.5" />}
                >
                  Delivery log
                </Button>
              </>
            ) : (
              <Badge variant="neutral">Not set up</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {crmConfig && !isEditingCrm && (
            <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="text-[#6E6556] block text-xs font-medium">
                    Destination
                  </span>
                  <div
                    className="font-mono text-[#17150F] font-semibold mt-0.5 truncate"
                    title={crmConfig.url}
                  >
                    {crmConfig.url}
                  </div>
                </div>

                <div>
                  <span className="text-[#6E6556] block text-xs font-medium">
                    Signing secret
                  </span>
                  <div className="font-mono text-[#17150F] mt-0.5 flex items-center gap-2">
                    <span>{crmConfig.secretPrefix}</span>
                    <span className="text-[11px] text-[#6E6556] font-sans">
                      (stored encrypted)
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6DFD1]">
                <span className="text-[#6E6556] block text-xs font-medium mb-1.5">
                  Events sent
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {crmConfig.events.map((evt) => (
                    <Badge key={evt} variant="neutral" icon={<Check className="w-3 h-3 text-[#138A4B]" />}>
                      {evt}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6DFD1] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#6E6556]">
                  <span>
                    Rate limit: <strong className="text-[#17150F]">{crmConfig.rateLimitPerMinute} req/min</strong>
                  </span>
                  <span>
                    Last delivery:{' '}
                    <strong className="text-[#17150F]">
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
                    disabled={!crmConfig.isActive || !canManageCrm}
                    loading={testingCrm}
                    leftIcon={!testingCrm ? <Send className="w-3.5 h-3.5" /> : undefined}
                  >
                    {testingCrm ? 'Sending...' : 'Send test event'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsEditingCrm(true)}
                    disabled={!canManageCrm}
                  >
                    Edit webhook
                  </Button>
                </div>
              </div>
            </div>
          )}

          {revealedSecret && (
            <div className="p-4 rounded-xl bg-[#FFF7E6] border border-[#F2D9A6] text-xs space-y-2">
              <div className="font-semibold text-[#8F5300] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#B26A00]" />
                Copy your signing secret now
              </div>
              <p className="text-[#8F5300] text-xs">
                This signing secret is used to verify the{' '}
                <code className="font-mono">x-indiacalling-signature</code> header on each request. It
                is shown only once.
              </p>
              <div className="p-2.5 rounded-lg bg-[#FFFDF8] border border-[#F2D9A6] font-mono text-[#17150F] flex items-center justify-between gap-2">
                <span className="truncate">{revealedSecret}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copySigningSecret(revealedSecret)}
                  leftIcon={<Copy className="w-3 h-3" />}
                >
                  {copiedSecret ? 'Copied' : 'Copy secret'}
                </Button>
              </div>
            </div>
          )}

          {!canManageCrm && !loadingCrm && (
            <p className="text-xs text-[#6E6556]">
              Only owners and admins can set up or change the CRM webhook.
              {!crmConfig ? ' No webhook has been set up for this workspace yet.' : ''}
            </p>
          )}

          {(isEditingCrm || !crmConfig) && !loadingCrm && canManageCrm && (
            <form onSubmit={handleSaveCrmWebhook} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField label="Name">
                  <Input
                    type="text"
                    value={crmName}
                    onChange={(e) => setCrmName(e.target.value)}
                    placeholder="e.g. Production Salesforce Webhook"
                  />
                </FormField>

                <div className="md:col-span-2">
                  <FormField
                    label="Destination URL"
                    required
                    hint="Must start with https://. Private network addresses, localhost and cloud metadata addresses are blocked."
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
                <span className="block text-xs font-medium text-[#17150F] mb-2">
                  Events to send
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {allAvailableEvents.map((evt) => {
                    const isChecked = crmEvents.includes(evt.id);
                    return (
                      <label
                        key={evt.id}
                        className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-[#FFF4E8] border-[#FCD9B6]'
                            : 'bg-[#FFFDF8] border-[#E6DFD1] hover:bg-[#FAF7F0]'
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
                          className="mt-0.5 rounded accent-[#E65C00]"
                        />
                        <div>
                          <span className="font-semibold text-[#17150F] block font-mono text-xs">
                            {evt.id}
                          </span>
                          <span className="text-[11px] text-[#6E6556]">{evt.desc}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {crmSaveError && (
                <div className="p-3 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-xs flex items-center gap-2">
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
                  Save webhook
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Voice platform: platform-managed, read-only for workspace users */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
              Voice calling platform
            </CardTitle>
            <CardDescription>Places calls, runs speech recognition and voices your agents.</CardDescription>
          </div>
          {gatewayLoading ? (
            <Badge variant="neutral">Checking</Badge>
          ) : gatewayConfigured ? (
            <Badge variant="success" dot>
              Connected
            </Badge>
          ) : (
            <Badge variant="warning" dot>
              Not connected
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            <div>
              <dt className="text-xs text-[#6E6556]">Managed by</dt>
              <dd className="mt-0.5 text-[#17150F]">IndiaCalling</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E6556]">API key</dt>
              <dd className="mt-0.5 font-mono text-xs text-[#17150F] truncate">
                {gatewayLoading ? 'Loading...' : maskedKey || 'Not set'}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-[#6E6556] leading-relaxed">
            The voice platform key is shared by every workspace, so only IndiaCalling platform administrators can
            change it. {gatewayConfigured
              ? 'Calls from your agents and campaigns go through this connection.'
              : 'Until it is connected, calls cannot be placed. Contact IndiaCalling support.'}
          </p>
        </CardContent>
      </Card>

      {/* DELIVERY HISTORY MODAL */}
      <Modal
        open={historyDrawerOpen}
        onClose={() => setHistoryDrawerOpen(false)}
        size="lg"
        title={
          <span className="inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[#E65C00]" />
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
                className="p-4 rounded-xl border border-[#E6DFD1] bg-[#FFFDF8] hover:border-[#FCD9B6] space-y-2 transition-colors text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-semibold text-[#17150F] truncate">
                      {del.eventType}
                    </span>
                    <span className="text-[11px] text-[#6E6556] font-mono shrink-0">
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

                <div className="flex items-center justify-between text-[11px] text-[#6E6556] gap-2">
                  <span className="truncate font-mono">{del.destinationUrl}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {del.responseStatus && (
                      <span
                        className={`font-mono font-semibold ${
                          del.responseStatus >= 200 && del.responseStatus < 300
                            ? 'text-[#138A4B]'
                            : 'text-[#C62828]'
                        }`}
                      >
                        HTTP {del.responseStatus}
                      </span>
                    )}
                    {del.durationMs !== undefined && del.durationMs !== null && (
                      <span className="text-[#6E6556] font-mono">{del.durationMs}ms</span>
                    )}
                  </div>
                </div>

                {del.errorMessage && (
                  <p className="text-[11px] text-[#A61F1F] bg-[#FDF1EF] border border-[#F3C9C2] p-2 rounded-lg font-mono">
                    {del.errorMessage}
                  </p>
                )}

                <div className="pt-2 border-t border-[#E6DFD1] flex items-center justify-between text-[11px]">
                  <span className="text-[#6E6556]">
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
                            <RefreshCw className="w-3 h-3 text-[#E65C00]" />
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
              <span className="text-[#6E6556] text-[10px] uppercase font-semibold block mb-1">
                Event Metadata
              </span>
              <div className="p-3 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-1 font-mono text-[11px] text-[#17150F]">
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
                <span className="text-[#6E6556] text-[10px] uppercase font-semibold block mb-1">
                  Receiver Response Body
                </span>
                <pre className="p-3 rounded-xl bg-[#17150F] text-[#4ADE80] font-mono text-[11px] overflow-x-auto max-h-48">
                  {inspectingDelivery.responseBody}
                </pre>
              </div>
            )}

            <div className="pt-2 flex justify-end border-t border-[#E6DFD1]">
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
