'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  RotateCw,
  AlertCircle,
  Play,
  Pause,
  PhoneCall,
  TrendingUp,
  Clock,
  RefreshCw,
  Download,
  FileJson,
  XCircle,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  Tabs,
  DetailPanelSkeleton,
  useToast,
  useConfirm,
} from '@/components/ui';
import { ContextualCallLogs } from '@/components/contextual/ContextualCallLogs';
import { ContextualLeadsView } from '@/components/contextual/ContextualLeadsView';
import { describeCadence } from '@/components/calling/campaignCadence';

type CampaignTab = 'overview' | 'leads' | 'calls';

export default function CampaignDetailPage() {
  const params = useParams();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const campaignId = params?.id as string;

  const [campaign, setCampaign] = useState<any | null>(null);
  const [metrics, setMetrics] = useState<any | null>(null);
  const [scheduleStatus, setScheduleStatus] = useState<any | null>(null);
  const [seqQueue, setSeqQueue] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CampaignTab>('overview');
  const [actionLoading, setActionLoading] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  const fetchCampaign = useCallback(
    async (isInitial = false) => {
      if (!campaignId) return;
      try {
        if (isInitial) setLoading(true);
        setError(null);
        const res = await fetch(`/api/campaigns/${campaignId}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            errData.error || `Failed to load campaign (${res.status})`
          );
        }
        const data = await res.json();
        setCampaign(data.campaign || data);
        setMetrics(data.stats || data.metrics || null);
        setScheduleStatus(data.scheduleStatus || null);
        setSeqQueue(data.sequentialQueue || null);
      } catch (err: any) {
        if (isInitial) setError(err.message || 'Error loading campaign');
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [campaignId]
  );

  useEffect(() => {
    fetchCampaign(true);
  }, [fetchCampaign]);

  // Background polling for running campaigns
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (campaign?.status === 'RUNNING') {
      interval = setInterval(() => {
        fetchCampaign(false);
      }, 3500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [fetchCampaign, campaign?.status]);

  // Keep a running campaign moving while this page is open. When the provider's result
  // callback cannot reach this server (for example local development), nothing else tells
  // the queue that a call has finished, so ask it to reconcile and dial the next contact.
  useEffect(() => {
    if (campaign?.status !== 'RUNNING') return;
    let cancelled = false;
    const tick = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        await fetch(`/api/campaigns/${campaignId}/reconcile`, { method: 'POST' });
        if (!cancelled) await fetchCampaign(false);
      } catch {
        // The next tick will try again.
      }
    };
    const interval = setInterval(tick, 20000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [campaignId, campaign?.status, fetchCampaign]);

  const handleStartResume = async () => {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/campaigns/${campaignId}/start`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Failed to start campaign');
      }
      if (data.success === false) {
        // Refused by the server, e.g. outside the TRAI window (09:00 to 21:00 IST).
        toast.error(
          data.action === 'RESTRICTED'
            ? `${data.message || 'Outside the permitted calling window.'} Calls can be placed between 09:00 and 21:00 IST.`
            : data.message || 'The campaign could not start'
        );
        await fetchCampaign();
        return;
      }
      toast.success(data.message || 'Campaign started');
      await fetchCampaign();
    } catch (err: any) {
      toast.error(err.message || 'The campaign could not start');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePause = async () => {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/campaigns/${campaignId}/pause`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to pause campaign');
      }
      toast.success('Campaign paused');
      await fetchCampaign();
    } catch (err: any) {
      toast.error(err.message || 'The campaign could not be paused');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    const ok = await confirm({
      title: 'Cancel this campaign?',
      message:
        'Contacts still in the queue will not be called. Completed calls and their records are kept. A cancelled campaign cannot be restarted.',
      confirmText: 'Cancel campaign',
      variant: 'warning',
    });
    if (!ok) return;

    try {
      setActionLoading(true);
      const res = await fetch(`/api/campaigns/${campaignId}/cancel`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to cancel campaign');
      }
      toast.success('Campaign cancelled');
      await fetchCampaign();
    } catch (err: any) {
      toast.error(err.message || 'The campaign could not be cancelled');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReconcile = async () => {
    try {
      setReconciling(true);
      const res = await fetch(`/api/campaigns/${campaignId}/reconcile`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to reconcile campaign');
      }
      toast.success('Call statuses reconciled');
      await fetchCampaign();
    } catch (err: any) {
      toast.error(err.message || 'Call statuses could not be reconciled');
    } finally {
      setReconciling(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
        <DetailPanelSkeleton />
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-4">
        <Link
          href="/dashboard/campaigns"
          className="hover:text-[#17150F] inline-flex items-center gap-1.5 text-xs text-[#6E6556] transition-colors font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to campaigns</span>
        </Link>
        <Card padding="lg" className="space-y-4">
          <div role="alert" className="flex items-center gap-3 text-[#A61F1F] text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error || 'We couldn’t find this campaign. It may have been deleted.'}</span>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => fetchCampaign(true)}
            leftIcon={<RotateCw className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const totalContacts =
    seqQueue?.totalContacts ?? metrics?.totalLeads ?? campaign.total_leads ?? 0;
  const completedContacts =
    seqQueue?.completedContacts ??
    metrics?.completedLeads ??
    campaign.completed_leads ??
    0;
  const pct =
    totalContacts > 0
      ? Math.min(100, Math.round((completedContacts / totalContacts) * 100))
      : 0;

  const statusLabel: Record<string, string> = {
    RUNNING: 'Running',
    COMPLETED: 'Completed',
    PAUSED: 'Paused',
    CANCELLED: 'Cancelled',
    DRAFT: 'Draft',
    SCHEDULED: 'Scheduled',
  };
  const statusVariant =
    campaign.status === 'RUNNING'
      ? 'orange'
      : campaign.status === 'COMPLETED'
      ? 'success'
      : campaign.status === 'PAUSED'
      ? 'warning'
      : campaign.status === 'CANCELLED'
      ? 'error'
      : 'neutral';
  const statusBadge = (
    <Badge variant={statusVariant as any} dot>
      {statusLabel[campaign.status] || campaign.status}
    </Badge>
  );

  const isClosed = campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED';
  const windowOpen = scheduleStatus ? Boolean(scheduleStatus.isPermittedNow) : null;
  const cadence = describeCadence({
    maxAttempts: campaign.max_attempts_per_lead ?? campaign.retry_limit,
    retryDelayMinutes: campaign.retry_delay_minutes,
    start: campaign.daily_start_time,
    end: campaign.daily_end_time,
    retryOnUnanswered: campaign.retry_on_unanswered,
    retryOnBusy: campaign.retry_on_busy,
    days: campaign.calling_days,
  });

  const quietLink =
    'h-8 px-3 inline-flex items-center gap-1.5 rounded-[10px] text-xs font-medium text-[#6E6556] hover:text-[#17150F] hover:bg-[#EDE6D8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title={campaign.name}
        subtitle={`Called by ${campaign.agent_name || 'the default agent'}.`}
        breadcrumbs={[
          { label: 'Campaigns', href: '/dashboard/campaigns' },
          { label: campaign.name },
        ]}
        badge={statusBadge}
        actions={
          <>
            <a href={`/api/campaigns/${campaignId}/leads/export/xlsx`} className={quietLink} title="Export contacts as Excel">
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Excel
            </a>
            <a href={`/api/campaigns/${campaignId}/leads/export/json`} className={quietLink} title="Export contacts as JSON">
              <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
              JSON
            </a>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReconcile}
              loading={reconciling}
              leftIcon={!reconciling ? <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
              title="Re-check the status of every dispatched call"
            >
              Reconcile
            </Button>
            {!isClosed && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleCancel}
                disabled={actionLoading}
                leftIcon={<XCircle className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Cancel
              </Button>
            )}
            {campaign.status === 'RUNNING' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={handlePause}
                loading={actionLoading}
                leftIcon={<Pause className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Pause
              </Button>
            ) : !isClosed ? (
              <Button
                variant="primary"
                size="sm"
                onClick={handleStartResume}
                loading={actionLoading}
                leftIcon={<Play className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                {campaign.status === 'PAUSED' ? 'Resume campaign' : 'Start campaign'}
              </Button>
            ) : null}
          </>
        }
      />

      {/* Progress, cadence and calling window */}
      <Card padding="lg" className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6">
          <div className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-[#6E6556]">Progress</p>
                <p className="font-display text-3xl text-[#17150F] tabular-nums leading-tight">{pct}%</p>
              </div>
              <p className="text-sm text-[#6E6556] tabular-nums">
                {completedContacts} of {totalContacts} contacts called
              </p>
            </div>
            <div
              className="w-full h-1.5 rounded-full bg-[#EDE6D8] overflow-hidden"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Campaign progress"
            >
              <div
                className="h-full rounded-full bg-[#E65C00] motion-safe:transition-[width] motion-safe:duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#6E6556]">Cadence</dt>
              <dd className="text-[#17150F] leading-relaxed">{cadence}.</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E6556]">Calls at a time</dt>
              <dd className="text-[#17150F] tabular-nums">{campaign.concurrency_limit || 1}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E6556]">Calling window</dt>
              <dd className="flex items-center gap-1.5 text-[#17150F]">
                <Clock className="w-3.5 h-3.5 text-[#6E6556]" aria-hidden="true" />
                {windowOpen === null
                  ? 'Unknown'
                  : windowOpen
                  ? `Open now${scheduleStatus?.currentIstTime ? `, ${scheduleStatus.currentIstTime}` : ''}`
                  : `Closed${scheduleStatus?.currentIstTime ? `, ${scheduleStatus.currentIstTime}` : ''}`}
              </dd>
            </div>
          </dl>
        </div>

        {windowOpen === false && (
          <div
            role="status"
            className="px-4 py-3 rounded-xl bg-[#FDF6EA] border border-[#EFD9B4] text-[#8A5200] text-sm flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="leading-relaxed">
              {scheduleStatus?.reason ||
                'Calls can be placed between 09:00 and 21:00 IST. This campaign will resume in the next window.'}
            </span>
          </div>
        )}
        {campaign.status === 'PAUSED' && campaign.config?.pause_reason && (
          <p className="text-sm text-[#8A5200]">Paused: {campaign.config.pause_reason}</p>
        )}
      </Card>

      <Tabs
        value={activeTab}
        onChange={(id) => setActiveTab(id as CampaignTab)}
        items={[
          { id: 'overview', label: 'Overview', icon: <TrendingUp className="w-3.5 h-3.5" /> },
          { id: 'leads', label: 'Contacts', icon: <Users className="w-3.5 h-3.5" /> },
          { id: 'calls', label: 'Calls', icon: <PhoneCall className="w-3.5 h-3.5" /> },
        ]}
      />

      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Counts */}
          <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Contacts', value: totalContacts, note: 'of 100 allowed per campaign' },
              { label: 'Completed', value: completedContacts },
              {
                label: 'Calling now',
                value: seqQueue?.inFlightContacts ?? (metrics?.inFlightCalls ? 1 : 0),
                note: 'One call at a time',
              },
              { label: 'Waiting', value: seqQueue?.pendingContacts ?? metrics?.pendingLeads ?? 0 },
              { label: 'Failed or needs review', value: seqQueue?.failedContacts ?? metrics?.failedCalls ?? 0 },
            ].map((m) => (
              <Card key={m.label} padding="sm">
                <dt className="text-xs text-[#6E6556]">{m.label}</dt>
                <dd className="font-display text-2xl text-[#17150F] tabular-nums mt-0.5">{m.value}</dd>
                {m.note && <dd className="text-xs text-[#A3998A] mt-0.5">{m.note}</dd>}
              </Card>
            ))}
          </dl>

          {/* Sequential queue */}
          <Card>
            <div className="px-5 py-4 border-b border-[#E6DFD1] flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#17150F] flex items-center gap-2">
                {campaign.status === 'RUNNING' && (
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#00C853] motion-safe:animate-pulse" />
                )}
                Queue
              </h2>
              <span className="text-xs text-[#6E6556]">Contacts are called one after another</span>
            </div>
            <dl className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E6DFD1] text-sm">
              <div className="px-5 py-4">
                <dt className="text-xs text-[#6E6556]">On the line</dt>
                <dd className="mt-1">
                  {seqQueue?.activeCall ? (
                    <>
                      <span className="text-[#17150F]">{seqQueue.activeCall.leadName}</span>{' '}
                      <span className="text-xs font-mono text-[#6E6556]">{seqQueue.activeCall.phone}</span>
                      <span className="block text-xs text-[#6E6556] mt-0.5">
                        {String(seqQueue.activeCall.status || '').toLowerCase().replace(/_/g, ' ')}
                      </span>
                    </>
                  ) : (
                    <span className="text-[#6E6556]">No call in progress</span>
                  )}
                </dd>
              </div>
              <div className="px-5 py-4">
                <dt className="text-xs text-[#6E6556]">Last finished</dt>
                <dd className="mt-1">
                  {seqQueue?.lastCompletedCall ? (
                    <>
                      <span className="text-[#17150F]">{seqQueue.lastCompletedCall.leadName}</span>{' '}
                      <span className="text-xs font-mono text-[#6E6556]">{seqQueue.lastCompletedCall.phone}</span>
                      <span className="block text-xs text-[#6E6556] mt-0.5 tabular-nums">
                        {String(seqQueue.lastCompletedCall.status || '').toLowerCase().replace(/_/g, ' ')},{' '}
                        {seqQueue.lastCompletedCall.durationSeconds}s
                      </span>
                    </>
                  ) : (
                    <span className="text-[#6E6556]">No finished calls yet</span>
                  )}
                </dd>
              </div>
              <div className="px-5 py-4">
                <dt className="text-xs text-[#6E6556]">Up next</dt>
                <dd className="mt-1">
                  {seqQueue?.nextEligibleLead ? (
                    <>
                      <span className="text-[#17150F]">{seqQueue.nextEligibleLead.leadName}</span>{' '}
                      <span className="text-xs font-mono text-[#6E6556]">{seqQueue.nextEligibleLead.phone}</span>
                      <span className="block text-xs text-[#6E6556] mt-0.5 tabular-nums">
                        Attempt {seqQueue.nextEligibleLead.attempt}
                      </span>
                    </>
                  ) : (
                    <span className="text-[#6E6556]">
                      {totalContacts === 0 ? 'No contacts yet. Import them in the Contacts tab.' : 'Nobody waiting'}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          {/* Recent calls */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#17150F]">Recent calls</h2>
              <Button variant="ghost" size="sm" onClick={() => setActiveTab('calls')}>
                All calls
              </Button>
            </div>
            <ContextualCallLogs campaignId={campaignId} />
          </div>
        </div>
      )}

      {activeTab === 'leads' && <ContextualLeadsView campaignId={campaignId} />}

      {activeTab === 'calls' && <ContextualCallLogs campaignId={campaignId} />}
    </div>
  );
}
