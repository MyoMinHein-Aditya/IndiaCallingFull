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
  ShieldCheck,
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

  const handleStartResume = async () => {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/campaigns/${campaignId}/start`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to start campaign');
      }
      toast.success('Campaign dispatch started');
      await fetchCampaign();
    } catch (err: any) {
      toast.error(`Error starting campaign: ${err.message}`);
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
      toast.error(`Error pausing campaign: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    const ok = await confirm({
      title: 'Cancel Campaign',
      message:
        'Are you sure you want to cancel this campaign? Pending contacts will not be called.',
      confirmText: 'Cancel Campaign',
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
      toast.error(`Error cancelling campaign: ${err.message}`);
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
      toast.success('Sequential queue & calls reconciled');
      await fetchCampaign();
    } catch (err: any) {
      toast.error(`Error reconciling campaign: ${err.message}`);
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
      <div className="p-6 max-w-4xl mx-auto space-y-4">
        <Link
          href="/dashboard/campaigns"
          className="hover:text-[#18181B] inline-flex items-center gap-1.5 text-xs text-[#71717A] transition-colors font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Campaigns</span>
        </Link>
        <Card padding="lg" className="border-[#FECACA] space-y-4">
          <div className="flex items-center gap-3 text-[#B91C1C] text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
            <span>{error || 'Campaign not found'}</span>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => fetchCampaign(true)}
            leftIcon={<RotateCw className="w-3.5 h-3.5" />}
          >
            Retry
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

  const statusBadge =
    campaign.status === 'RUNNING' ? (
      <Badge variant="orange" dot>
        {campaign.status}
      </Badge>
    ) : campaign.status === 'COMPLETED' ? (
      <Badge variant="success" dot>
        {campaign.status}
      </Badge>
    ) : campaign.status === 'PAUSED' ? (
      <Badge variant="warning" dot>
        {campaign.status}
      </Badge>
    ) : campaign.status === 'CANCELLED' ? (
      <Badge variant="error" dot>
        {campaign.status}
      </Badge>
    ) : (
      <Badge variant="neutral" dot>
        {campaign.status}
      </Badge>
    );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title={campaign.name}
        subtitle={`Assigned AI Agent: ${campaign.agent_name || 'Default Agent'}`}
        breadcrumbs={[
          { label: 'Campaigns', href: '/dashboard/campaigns' },
          { label: campaign.name },
        ]}
        badge={statusBadge}
        actions={
          <>
            {campaign.status === 'RUNNING' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={handlePause}
                loading={actionLoading}
                className="border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]"
                leftIcon={<Pause className="w-3.5 h-3.5" />}
              >
                Pause Campaign
              </Button>
            ) : campaign.status !== 'COMPLETED' && campaign.status !== 'CANCELLED' ? (
              <Button
                variant="primary"
                size="sm"
                onClick={handleStartResume}
                loading={actionLoading}
                leftIcon={<Play className="w-3.5 h-3.5" />}
              >
                Start / Resume
              </Button>
            ) : null}

            {campaign.status !== 'COMPLETED' && campaign.status !== 'CANCELLED' && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleCancel}
                disabled={actionLoading}
                leftIcon={<XCircle className="w-3.5 h-3.5 text-[#DC2626]" />}
              >
                Cancel
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={handleReconcile}
              loading={reconciling}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Reconcile
            </Button>

            <a
              href={`/api/campaigns/${campaignId}/leads/export/xlsx`}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-xs font-medium text-[#18181B]"
            >
              <Download className="w-3.5 h-3.5 text-[#16A34A]" />
              XLSX
            </a>
            <a
              href={`/api/campaigns/${campaignId}/leads/export/json`}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-[10px] border border-[#E4E4E7] bg-white hover:bg-[#F4F4F5] text-xs font-medium text-[#18181B]"
            >
              <FileJson className="w-3.5 h-3.5 text-[#2563EB]" />
              JSON
            </a>
          </>
        }
      />

      {/* Campaign Summary & Compliance Bar */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <Badge
              variant={scheduleStatus?.isPermittedNow ? 'success' : 'warning'}
              icon={<Clock className="w-3 h-3" />}
            >
              {scheduleStatus?.isPermittedNow
                ? `TRAI Window Open (${campaign.daily_start_time || '09:00'} - ${campaign.daily_end_time || '21:00'} IST)`
                : `TRAI Window Closed (${scheduleStatus?.currentIstTime || 'Outside hours'})`}
            </Badge>

            <Badge variant="neutral" icon={<ShieldCheck className="w-3 h-3 text-[#16A34A]" />}>
              Max Concurrent: {campaign.concurrency_limit || 5}
            </Badge>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#71717A]">Completion:</span>
            <span className="font-mono font-bold text-[#18181B]">{pct}%</span>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-[#F4F4F5] overflow-hidden border border-[#E4E4E7]/60">
          <div
            className="h-full rounded-full bg-[#EA580C] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        {scheduleStatus && !scheduleStatus.isPermittedNow && (
          <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#D97706]" />
            <span>
              {scheduleStatus.reason ||
                'Outbound calling is restricted outside statutory TRAI hours (09:00 - 21:00 IST).'}
            </span>
          </div>
        )}
      </Card>

      <Tabs
        value={activeTab}
        onChange={(id) => setActiveTab(id as CampaignTab)}
        items={[
          {
            id: 'overview',
            label: 'Performance Overview',
            icon: <TrendingUp className="w-3.5 h-3.5" />,
          },
          {
            id: 'leads',
            label: 'Campaign Leads & Import',
            icon: <Users className="w-3.5 h-3.5" />,
          },
          {
            id: 'calls',
            label: 'Call Logs & Dispatches',
            icon: <PhoneCall className="w-3.5 h-3.5" />,
          },
        ]}
      />

      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Sequential Queue Engine Tracker */}
          <Card padding="md" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4E4E7] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 rounded-full bg-[#16A34A] animate-pulse" />
                <span className="text-xs font-semibold text-[#18181B] uppercase tracking-wider">
                  Sequential Engine Tracker
                </span>
                <Badge variant="success">Strictly 1 Active Call at a Time</Badge>
              </div>
              <span className="text-[11px] text-[#71717A]">
                Max Campaign Limit: <strong className="text-[#18181B]">100 Contacts</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-1">
                <div className="text-[10px] font-semibold text-[#71717A] uppercase">
                  Currently Processing
                </div>
                {seqQueue?.activeCall ? (
                  <div>
                    <div className="font-semibold text-[#18181B] flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#16A34A] animate-ping" />
                      <span>{seqQueue.activeCall.leadName}</span>
                      <span className="text-[11px] font-mono font-normal text-[#71717A]">
                        ({seqQueue.activeCall.phone})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#15803D] font-semibold mt-1">
                      Status: {seqQueue.activeCall.status}
                    </div>
                  </div>
                ) : (
                  <div className="text-[#71717A] italic">
                    No call currently active (idle)
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-1">
                <div className="text-[10px] font-semibold text-[#71717A] uppercase">
                  Last Completed Outcome
                </div>
                {seqQueue?.lastCompletedCall ? (
                  <div>
                    <div className="font-semibold text-[#18181B]">
                      {seqQueue.lastCompletedCall.leadName}{' '}
                      <span className="text-[11px] font-mono font-normal text-[#71717A]">
                        ({seqQueue.lastCompletedCall.phone})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#71717A] mt-1">
                      Outcome:{' '}
                      <strong
                        className={`font-semibold ${
                          seqQueue.lastCompletedCall.status === 'COMPLETED'
                            ? 'text-[#16A34A]'
                            : 'text-[#D97706]'
                        }`}
                      >
                        {seqQueue.lastCompletedCall.status}
                      </strong>{' '}
                      ({seqQueue.lastCompletedCall.durationSeconds}s)
                    </div>
                  </div>
                ) : (
                  <div className="text-[#71717A] italic">
                    No prior completed calls yet
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-1">
                <div className="text-[10px] font-semibold text-[#71717A] uppercase">
                  Next Eligible Contact
                </div>
                {seqQueue?.nextEligibleLead ? (
                  <div>
                    <div className="font-semibold text-[#18181B]">
                      {seqQueue.nextEligibleLead.leadName}
                    </div>
                    <div className="text-[11px] font-mono text-[#71717A] mt-1">
                      {seqQueue.nextEligibleLead.phone} (Attempt{' '}
                      {seqQueue.nextEligibleLead.attempt})
                    </div>
                  </div>
                ) : (
                  <div className="text-[#16A34A] font-medium italic">
                    Queue completed (no pending leads)
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Database-Backed Progress Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <Card padding="sm" className="space-y-1">
              <div className="text-[10px] text-[#71717A] font-semibold uppercase">
                Total Contacts
              </div>
              <div className="text-xl font-bold text-[#18181B] font-mono">
                {totalContacts}
                <span className="text-[10px] text-[#71717A] font-normal ml-1">
                  / 100 max
                </span>
              </div>
            </Card>

            <Card padding="sm" className="space-y-1">
              <div className="text-[10px] text-[#71717A] font-semibold uppercase">
                Completed
              </div>
              <div className="text-xl font-bold text-[#16A34A] font-mono">
                {completedContacts}
              </div>
            </Card>

            <Card padding="sm" className="space-y-1">
              <div className="text-[10px] text-[#71717A] font-semibold uppercase">
                Currently Calling
              </div>
              <div className="text-xl font-bold text-[#EA580C] font-mono flex items-center gap-1.5">
                <span>
                  {seqQueue?.inFlightContacts ?? (metrics?.inFlightCalls ? 1 : 0)}
                </span>
                <span className="text-[10px] text-[#71717A] font-normal font-sans">
                  (Max 1)
                </span>
              </div>
            </Card>

            <Card padding="sm" className="space-y-1">
              <div className="text-[10px] text-[#71717A] font-semibold uppercase">
                Pending Queue
              </div>
              <div className="text-xl font-bold text-[#D97706] font-mono">
                {seqQueue?.pendingContacts ?? metrics?.pendingLeads ?? 0}
              </div>
            </Card>

            <Card padding="sm" className="space-y-1">
              <div className="text-[10px] text-[#71717A] font-semibold uppercase">
                Failed / Review
              </div>
              <div className="text-xl font-bold text-[#DC2626] font-mono">
                {seqQueue?.failedContacts ?? metrics?.failedCalls ?? 0}
              </div>
            </Card>
          </div>

          {/* Quick Contextual Call Log Preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#18181B]">
              <span>Sequential Call Dispatches (Chronological)</span>
              <button
                type="button"
                onClick={() => setActiveTab('calls')}
                className="text-[#EA580C] hover:text-[#C2410C] hover:underline font-semibold"
              >
                View full logs &rarr;
              </button>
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
