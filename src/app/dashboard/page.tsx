'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  Bot,
  Megaphone,
  Layers,
  Plus,
  RotateCw,
  ArrowRight,
  ArrowUpRight,
  LayoutGrid,
  List,
  AlertCircle,
  AlertTriangle,
  Mic,
  FileText,
  Sparkles,
  Trash2,
  Users,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useToast } from '@/components/ui/Toast';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Modal,
  PageHeader,
  EmptyState,
  DashboardSkeleton,
  Input,
  Select,
  FormField,
} from '@/components/ui';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { VolumeTrends } from '@/components/dashboard/VolumeTrends';
import { OutcomeChart } from '@/components/dashboard/OutcomeChart';
import { ConversionFunnel } from '@/components/dashboard/ConversionFunnel';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { formatEventTime } from '@/lib/utils/dateTime';

type DateRangeOption = 'today' | '7d' | '30d' | 'all';

const RANGE_OPTIONS: Array<{ id: DateRangeOption; label: string; long: string }> = [
  { id: 'today', label: 'Today', long: 'today' },
  { id: '7d', label: '7 days', long: 'in the last 7 days' },
  { id: '30d', label: '30 days', long: 'in the last 30 days' },
  { id: 'all', label: 'All time', long: 'all time' },
];

interface DashboardMetrics {
  totalCalls: number;
  totalMainAgents: number;
  totalAgents: number;
  activeAgents?: number;
  activeSubAgents: number;
  totalDuration: number;
  totalBillableDuration?: number;
  estimatedChargesInr: number;
  activeCalls: number;
  queuedCalls?: number;
  successfulCalls: number;
  failedCalls: number;
  noAnswer: number;
  totalLeads?: number;
  interestedLeads?: number;
  qualifiedLeads?: number;
  appointments?: number;
  callOutcomes?: Array<{ status: string; count: number }>;
  callVolumeTrends?: Array<{ date: string; calls: number; duration: number }>;
  recentActivity?: Array<{
    id: string;
    action: string;
    resource_type: string;
    resource_id?: string;
    created_at: string;
    user_name?: string;
    user_email?: string;
  }>;
  campaignSummaries?: Array<{
    id: string;
    name: string;
    status: string;
    total_leads?: number;
    completed_leads?: number;
    success_count?: number;
    agent_name?: string;
    created_at?: string;
  }>;
  sourcesCount?: number;
  campaignsCount?: number;
  recentCalls: Array<{
    id: string;
    call_sid?: string;
    status: string;
    duration_seconds: number;
    started_at?: string | null;
    call_started_at?: string | null;
    created_at: string;
    agent_name: string;
    project_name?: string;
    contact_name?: string;
    recipient_phone?: string;
    recording_url?: string | null;
    transcript_text?: string | null;
    has_transcript?: boolean;
    has_recording?: boolean;
    has_ai_analysis?: boolean;
    extraction_data?: unknown;
  }>;
}

interface BillingSnapshot {
  unbilledUsageInr: number;
  creditLimitInr: number;
  totalCalls: number;
  totalMinutes: number;
  billingMode: string | null;
  walletBalanceInr: number | null;
  callingSuspended: boolean;
  suspensionReason: string | null;
  overdueAmountInr: number;
}

// Link styled as a button, so we never nest <button> inside <a>.
const LINK_BTN_BASE =
  'inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-[10px] transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8]';
const LINK_BTN_PRIMARY = `${LINK_BTN_BASE} bg-[#0C0D11] text-[#FFFDF8] hover:bg-[#26231E]`;
const LINK_BTN_OUTLINE = `${LINK_BTN_BASE} bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] hover:bg-[#F5F1E8] hover:border-[#D6CCB9]`;
const TEXT_LINK =
  'inline-flex items-center gap-1 text-xs font-medium text-[#E65C00] hover:text-[#C24D00] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]';

function getIstGreeting(): string {
  try {
    const hourStr = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      hour12: false,
    }).format(new Date());
    const hour = parseInt(hourStr, 10);
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  } catch {
    return 'Welcome back';
  }
}

function humanizeStatus(status?: string): string {
  const s = (status || 'unknown').replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function getCallStatusBadgeVariant(
  status: string
): 'success' | 'error' | 'warning' | 'info' | 'neutral' {
  switch (status?.toUpperCase()) {
    case 'COMPLETED':
    case 'SUCCESS':
      return 'success';
    case 'FAILED':
    case 'ERROR':
      return 'error';
    case 'NO_ANSWER':
    case 'UNANSWERED':
    case 'BUSY':
      return 'warning';
    case 'IN_PROGRESS':
    case 'CONNECTED':
    case 'RINGING':
    case 'INITIATED':
    case 'QUEUED':
      return 'info';
    default:
      return 'neutral';
  }
}

function getCampaignStatusBadgeVariant(
  status: string
): 'success' | 'error' | 'warning' | 'info' | 'orange' | 'neutral' {
  switch (status?.toUpperCase()) {
    case 'RUNNING':
    case 'ACTIVE':
      return 'orange';
    case 'COMPLETED':
      return 'success';
    case 'PAUSED':
      return 'warning';
    case 'FAILED':
    case 'CANCELLED':
      return 'error';
    case 'SCHEDULED':
      return 'info';
    default:
      return 'neutral';
  }
}

const formatInr = (value: number, fractionDigits = 0) =>
  `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}`;

export default function DashboardPage() {
  const { user, organization } = useAuth();
  const { toast } = useToast();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [sourcesCount, setSourcesCount] = useState<number>(0);
  const [campaignsCount, setCampaignsCount] = useState<number>(0);
  const [billingInfo, setBillingInfo] = useState<BillingSnapshot | null>(null);

  const [dateRange, setDateRange] = useState<DateRangeOption>('30d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filter for Tasks for Review
  const [taskFilter, setTaskFilter] = useState<'today' | 'this_week' | 'all'>('this_week');

  // Custom User Tasks
  const [customTasks, setCustomTasks] = useState<
    Array<{ id: string; title: string; category: string; count: number }>
  >([]);
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState('AI Agents');

  // Live Modules View Mode
  const [moduleViewMode, setModuleViewMode] = useState<'grid' | 'list'>('grid');

  const fetchDashboardData = useCallback(
    async (range: DateRangeOption = dateRange, refresh = false) => {
      try {
        if (refresh) setIsRefreshing(true);
        else setLoading(true);
        setError(null);

        const [metricsRes, billingRes] = await Promise.allSettled([
          fetch(`/api/dashboard/summary?range=${range}&refresh=${refresh}`),
          fetch('/api/billing'),
        ]);

        if (metricsRes.status === 'fulfilled' && metricsRes.value.ok) {
          const data = await metricsRes.value.json();
          setMetrics(data.metrics);

          if (typeof data.metrics?.sourcesCount === 'number') {
            setSourcesCount(data.metrics.sourcesCount);
          }
          if (typeof data.metrics?.campaignsCount === 'number') {
            setCampaignsCount(data.metrics.campaignsCount);
          } else if (data.metrics?.campaignSummaries) {
            setCampaignsCount(data.metrics.campaignSummaries.length);
          }
        } else {
          throw new Error('Failed to load core dashboard metrics');
        }

        if (billingRes.status === 'fulfilled' && billingRes.value.ok) {
          const bData = await billingRes.value.json();
          const num = (v: unknown, fallback: number) => {
            const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
            return Number.isFinite(n) ? n : fallback;
          };
          setBillingInfo({
            unbilledUsageInr: num(
              bData.organization?.unbilled_usage_inr ?? bData.unbilledUsage,
              0
            ),
            creditLimitInr: num(
              bData.organization?.credit_limit_inr ?? bData.creditLimit,
              25000
            ),
            totalCalls: bData.usageSummary?.totalCalls ?? bData.totalCalls ?? 0,
            totalMinutes: bData.usageSummary?.totalMinutes ?? bData.totalBillableMinutes ?? 0,
            billingMode: typeof bData.billingMode === 'string' ? bData.billingMode : null,
            walletBalanceInr: typeof bData.balance === 'number' ? bData.balance : null,
            callingSuspended: Boolean(bData.callingSuspended),
            suspensionReason: bData.suspensionReason || null,
            overdueAmountInr: num(bData.overdueAmount, 0),
          });
        }
      } catch (err: any) {
        setError(err.message || 'Error loading dashboard metrics');
        toast.error('Unable to fetch dashboard metrics');
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [dateRange, toast]
  );

  useEffect(() => {
    if (organization?.id) {
      fetchDashboardData(dateRange, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization?.id, dateRange]);

  const userFirstName = useMemo(() => {
    if (!user?.fullName) return 'there';
    return user.fullName.trim().split(' ')[0];
  }, [user?.fullName]);

  const greeting = useMemo(() => getIstGreeting(), []);

  const successRate = useMemo(() => {
    if (!metrics || !metrics.totalCalls || metrics.totalCalls <= 0) return '0.0%';
    const rate = (metrics.successfulCalls / metrics.totalCalls) * 100;
    return `${Math.min(100, Math.max(0, rate)).toFixed(1)}%`;
  }, [metrics]);

  const usagePercentage = useMemo(() => {
    if (!billingInfo || !billingInfo.creditLimitInr || billingInfo.creditLimitInr <= 0) {
      return 0;
    }
    const pct = Math.round((billingInfo.unbilledUsageInr / billingInfo.creditLimitInr) * 100);
    return Math.min(100, Math.max(0, pct));
  }, [billingInfo]);

  const handleAddCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setCustomTasks((prev) => [
      ...prev,
      {
        id: `task-${Date.now()}`,
        title: newTaskTitle.trim(),
        category: newTaskCategory,
        count: 1,
      },
    ]);
    setNewTaskTitle('');
    setShowAddTaskModal(false);
    toast.success('Task added to review list');
  };

  const handleRemoveCustomTask = (id: string) => {
    setCustomTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  };

  const maskPhone = (phone?: string) => {
    if (!phone) return '—';
    const clean = phone.trim();
    if (clean.length < 8) return clean;
    return clean.slice(0, 5) + '••••' + clean.slice(-2);
  };

  if (loading && !metrics) {
    return <DashboardSkeleton />;
  }

  const rangeMeta = RANGE_OPTIONS.find((r) => r.id === dateRange) ?? RANGE_OPTIONS[2];
  const pendingFailedCalls = metrics?.failedCalls || 0;
  const reviewTasksCount =
    (pendingFailedCalls > 0 ? 1 : 0) + (sourcesCount > 0 ? 1 : 0) + customTasks.length;

  const totalCalls = metrics?.totalCalls ?? 0;
  const connectedMinutes = Math.round((metrics?.totalDuration ?? 0) / 60);
  const billableMinutes = Math.round((metrics?.totalBillableDuration ?? 0) / 60);
  const failedAndNoAnswer = (metrics?.failedCalls ?? 0) + (metrics?.noAnswer ?? 0);
  const unbilledInr = billingInfo?.unbilledUsageInr ?? metrics?.estimatedChargesInr ?? 0;
  const creditLimitInr = billingInfo?.creditLimitInr ?? 25000;
  const isPrepaid = (billingInfo?.billingMode || '').toUpperCase() === 'PREPAID';
  const totalAgents = metrics?.totalAgents ?? metrics?.totalMainAgents ?? 0;
  const activeAgents = metrics?.activeAgents ?? totalAgents;
  const totalCampaigns = campaignsCount || (metrics?.campaignSummaries?.length ?? 0);
  const runningCampaigns = (metrics?.campaignSummaries || []).filter((c) =>
    ['RUNNING', 'ACTIVE'].includes((c.status || '').toUpperCase())
  ).length;
  const liveCalls = metrics?.activeCalls ?? 0;
  const recentCalls = metrics?.recentCalls || [];
  const isFreshWorkspace = totalAgents === 0 && totalCalls === 0 && recentCalls.length === 0;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title={`${greeting}, ${userFirstName}`}
        subtitle={`Overview of ${organization?.displayName || organization?.name || 'your workspace'}, ${rangeMeta.long}.`}
        badge={
          liveCalls > 0 ? (
            <Badge variant="success" dot size="md">
              {liveCalls} live {liveCalls > 1 ? 'calls' : 'call'}
            </Badge>
          ) : undefined
        }
        actions={
          <>
            <div
              className="inline-flex items-center bg-[#FFFDF8] border border-[#E6DFD1] rounded-[10px] p-0.5"
              role="group"
              aria-label="Date range"
            >
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateRange(opt.id)}
                  aria-pressed={dateRange === opt.id}
                  className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                    dateRange === opt.id
                      ? 'bg-[#17150F] text-[#FFFDF8]'
                      : 'text-[#6E6556] hover:text-[#17150F]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fetchDashboardData(dateRange, true)}
              disabled={isRefreshing || loading}
              aria-label="Refresh dashboard"
              leftIcon={
                <RotateCw
                  className={`w-3.5 h-3.5 ${isRefreshing ? 'motion-safe:animate-spin' : ''}`}
                  aria-hidden="true"
                />
              }
            >
              {isRefreshing ? 'Refreshing' : 'Refresh'}
            </Button>

            <Link href="/dashboard/campaigns" className={LINK_BTN_OUTLINE}>
              <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
              Start campaign
            </Link>

            <Link href="/dashboard/agents/create" className={LINK_BTN_PRIMARY}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New agent
            </Link>
          </>
        }
      />

      {/* Account status alerts */}
      {billingInfo?.callingSuspended && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#F3C9C2] bg-[#FDF1EF]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#C62828]" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-[#A61F1F]">Calling is paused for this workspace</p>
              <p className="text-xs text-[#A61F1F]/80 mt-0.5">
                {billingInfo.suspensionReason ||
                  'Outbound calls are on hold until the account is back in good standing.'}
              </p>
            </div>
          </div>
          <Link href="/dashboard/billing" className={LINK_BTN_OUTLINE}>
            Review billing
          </Link>
        </div>
      )}

      {!billingInfo?.callingSuspended && (billingInfo?.overdueAmountInr ?? 0) > 0 && (
        <div
          role="status"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#F2D9A6] bg-[#FFF7E6]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#B26A00]" aria-hidden="true" />
            <p className="text-sm text-[#8F5300]">
              {formatInr(billingInfo!.overdueAmountInr, 2)} is overdue. Settle it to avoid a pause in calling.
            </p>
          </div>
          <Link href="/dashboard/billing" className={LINK_BTN_OUTLINE}>
            View invoices
          </Link>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#F3C9C2] bg-[#FDF1EF] text-[#A61F1F]"
        >
          <div className="flex items-center gap-2.5 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>We couldn&apos;t load your dashboard. {error}.</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchDashboardData(dateRange, true)}>
            Try again
          </Button>
        </div>
      )}

      {/* Key metrics */}
      <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          title="Calls"
          value={totalCalls.toLocaleString('en-IN')}
          status={liveCalls > 0 ? 'live' : undefined}
          description={
            liveCalls > 0
              ? `${liveCalls} live now, ${metrics?.queuedCalls ?? 0} queued`
              : failedAndNoAnswer > 0
                ? `${failedAndNoAnswer.toLocaleString('en-IN')} failed or unanswered`
                : `${metrics?.queuedCalls ?? 0} queued`
          }
          href="/dashboard/call-history"
        />
        <MetricCard
          title="Connect rate"
          value={successRate}
          description={`${(metrics?.successfulCalls ?? 0).toLocaleString('en-IN')} calls completed`}
          href="/dashboard/reports"
        />
        <MetricCard
          title="Talk time"
          value={connectedMinutes.toLocaleString('en-IN')}
          unit="min"
          description={
            billableMinutes > 0
              ? `${billableMinutes.toLocaleString('en-IN')} billable minutes`
              : 'Connected minutes across all agents'
          }
        />
        {isPrepaid && billingInfo?.walletBalanceInr !== null && billingInfo?.walletBalanceInr !== undefined ? (
          <MetricCard
            title="Wallet balance"
            value={formatInr(billingInfo.walletBalanceInr)}
            status={billingInfo.walletBalanceInr <= 0 ? 'attention' : undefined}
            description={`${formatInr(unbilledInr, 2)} used this cycle`}
            href="/dashboard/billing"
          />
        ) : (
          <MetricCard
            title="Usage this cycle"
            value={formatInr(unbilledInr)}
            meter={usagePercentage}
            meterTone={usagePercentage >= 85 ? 'danger' : usagePercentage >= 60 ? 'warning' : 'accent'}
            description={`${usagePercentage}% of ${formatInr(creditLimitInr)} credit limit`}
            href="/dashboard/billing"
          />
        )}
      </section>

      {/* Getting started (only for a brand-new workspace) */}
      {isFreshWorkspace && (
        <Card padding="lg" className="space-y-5">
          <div>
            <h2 className="font-display text-xl text-[#17150F]">Set up your first calling flow</h2>
            <p className="text-sm text-[#6E6556] mt-1">
              Three steps and your agents will start filling this page with real activity.
            </p>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                n: 1,
                title: 'Create a voice agent',
                body: 'Choose a language, voice and script for the conversation.',
                href: '/dashboard/agents/create',
                cta: 'Create agent',
                icon: Bot,
              },
              {
                n: 2,
                title: 'Import your leads',
                body: 'Upload a CSV or add contacts you have consent to call.',
                href: '/dashboard/leads',
                cta: 'Import leads',
                icon: Users,
              },
              {
                n: 3,
                title: 'Start a campaign',
                body: 'Schedule calls within permitted hours and track outcomes.',
                href: '/dashboard/campaigns',
                cta: 'Start campaign',
                icon: Megaphone,
              },
            ].map((step) => (
              <li
                key={step.n}
                className="flex flex-col justify-between gap-4 p-4 rounded-xl border border-[#E6DFD1] bg-[#FAF7F0]"
              >
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full border border-[#D6CCB9] bg-[#FFFDF8] text-xs font-medium text-[#17150F] flex items-center justify-center shrink-0 tabular-nums">
                    {step.n}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-[#17150F]">{step.title}</p>
                    <p className="text-xs text-[#6E6556] mt-0.5 leading-relaxed">{step.body}</p>
                  </div>
                </div>
                <Link
                  href={step.href}
                  className={step.n === 1 ? LINK_BTN_PRIMARY + ' self-start' : LINK_BTN_OUTLINE + ' self-start'}
                >
                  <step.icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {step.cta}
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {/* Volume + outcomes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 xl:col-span-8">
          <VolumeTrends trends={metrics?.callVolumeTrends || []} />
        </div>
        <div className="lg:col-span-5 xl:col-span-4">
          <OutcomeChart outcomes={metrics?.callOutcomes || []} totalCalls={totalCalls} />
        </div>
      </div>

      {/* Recent calls + workspace status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 xl:col-span-8 flex flex-col min-w-0">
          <CardHeader className="items-center">
            <div className="min-w-0">
              <CardTitle>Recent calls</CardTitle>
              <CardDescription>The latest conversations across your agents</CardDescription>
            </div>
            <Link href="/dashboard/call-history" className={TEXT_LINK}>
              View call history
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>

          <CardContent className="p-0 flex-1">
            {recentCalls.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  compact
                  icon={<PhoneCall className="w-5 h-5" aria-hidden="true" />}
                  title="No calls yet"
                  description="When your agents place or receive calls, each one appears here with its status, duration, recording and transcript."
                  action={
                    totalAgents === 0 ? (
                      <Link href="/dashboard/agents/create" className={LINK_BTN_PRIMARY}>
                        Create an agent
                      </Link>
                    ) : (
                      <Link href="/dashboard/campaigns" className={LINK_BTN_OUTLINE}>
                        Start a campaign
                      </Link>
                    )
                  }
                  className="bg-transparent border-0"
                />
              </div>
            ) : (
              <>
                {/* Mobile list */}
                <ul className="sm:hidden divide-y divide-[#EDE6D8]">
                  {recentCalls.slice(0, 8).map((call) => (
                    <li key={call.id} className="px-4 py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#17150F] truncate">
                          {call.contact_name || maskPhone(call.recipient_phone)}
                        </p>
                        <p className="text-xs text-[#6E6556] truncate">
                          {call.agent_name || 'Default agent'}
                        </p>
                        <p className="text-xs text-[#A3998A] tabular-nums mt-0.5">
                          {formatEventTime(call.call_started_at || call.started_at || call.created_at)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <Badge variant={getCallStatusBadgeVariant(call.status)} dot>
                          {humanizeStatus(call.status)}
                        </Badge>
                        <span className="text-xs text-[#17150F] tabular-nums">
                          {formatDuration(call.duration_seconds)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E6DFD1] text-xs text-[#6E6556]">
                        <th scope="col" className="py-2.5 px-5 font-medium">Contact</th>
                        <th scope="col" className="py-2.5 px-3 font-medium">Agent</th>
                        <th scope="col" className="py-2.5 px-3 font-medium">Status</th>
                        <th scope="col" className="py-2.5 px-3 font-medium text-right">Duration</th>
                        <th scope="col" className="py-2.5 px-3 font-medium">Media</th>
                        <th scope="col" className="py-2.5 px-5 font-medium text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDE6D8]">
                      {recentCalls.slice(0, 8).map((call) => {
                        const hasRecording = Boolean(call.has_recording || call.recording_url);
                        const hasTranscript = Boolean(call.has_transcript || call.transcript_text);
                        const hasAi = Boolean(call.has_ai_analysis || call.extraction_data);

                        return (
                          <tr key={call.id} className="hover:bg-[#FAF7F0] transition-colors">
                            <td className="py-3 px-5">
                              <Link
                                href="/dashboard/call-history"
                                className="font-medium text-[#17150F] hover:text-[#E65C00] focus-visible:outline-none focus-visible:underline"
                              >
                                {call.contact_name || maskPhone(call.recipient_phone)}
                              </Link>
                              {call.contact_name && call.recipient_phone && (
                                <div className="text-xs text-[#A3998A] tabular-nums">
                                  {maskPhone(call.recipient_phone)}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-[#17150F] max-w-[180px] truncate">
                              {call.agent_name || 'Default agent'}
                            </td>
                            <td className="py-3 px-3">
                              <Badge variant={getCallStatusBadgeVariant(call.status)} dot>
                                {humanizeStatus(call.status)}
                              </Badge>
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[#17150F] whitespace-nowrap">
                              {formatDuration(call.duration_seconds)}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1">
                                {hasRecording && (
                                  <Link
                                    href="/dashboard/calls/recordings"
                                    aria-label="Recording available, open recordings"
                                    title="Recording"
                                    className="p-1 rounded-md text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                                  >
                                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                                  </Link>
                                )}
                                {hasTranscript && (
                                  <Link
                                    href="/dashboard/calls/transcripts"
                                    aria-label="Transcript available, open transcripts"
                                    title="Transcript"
                                    className="p-1 rounded-md text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                                  >
                                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                  </Link>
                                )}
                                {hasAi && (
                                  <span
                                    title="AI analysis available"
                                    className="p-1 text-[#E65C00]"
                                  >
                                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span className="sr-only">AI analysis available</span>
                                  </span>
                                )}
                                {!hasRecording && !hasTranscript && !hasAi && (
                                  <span className="text-[#A3998A]">—</span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-5 text-right text-xs text-[#6E6556] tabular-nums whitespace-nowrap">
                              {formatEventTime(call.call_started_at || call.started_at || call.created_at)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 xl:col-span-4 flex flex-col">
          <CardHeader className="border-b-0 pb-0">
            <div className="min-w-0">
              <CardTitle>Workspace</CardTitle>
              <CardDescription>What is set up and running</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-5">
            <ul className="divide-y divide-[#EDE6D8]">
              {[
                {
                  label: 'Active agents',
                  value: `${activeAgents.toLocaleString('en-IN')} of ${totalAgents.toLocaleString('en-IN')}`,
                  href: '/dashboard/agents',
                  icon: Bot,
                },
                {
                  label: 'Campaigns',
                  value:
                    runningCampaigns > 0
                      ? `${runningCampaigns} running of ${totalCampaigns}`
                      : totalCampaigns.toLocaleString('en-IN'),
                  href: '/dashboard/campaigns',
                  icon: Megaphone,
                },
                {
                  label: 'Knowledge sources',
                  value: sourcesCount.toLocaleString('en-IN'),
                  href: '/dashboard/knowledge',
                  icon: BookOpen,
                },
                {
                  label: 'Live and queued calls',
                  value: `${liveCalls} live, ${metrics?.queuedCalls ?? 0} queued`,
                  href: '/dashboard/call-history',
                  icon: PhoneCall,
                },
              ].map((row) => (
                <li key={row.label}>
                  <Link
                    href={row.href}
                    className="group flex items-center justify-between gap-3 py-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                  >
                    <span className="flex items-center gap-2.5 text-sm text-[#17150F]">
                      <row.icon className="w-4 h-4 text-[#A3998A]" aria-hidden="true" />
                      {row.label}
                    </span>
                    <span className="flex items-center gap-1.5 text-sm text-[#6E6556] tabular-nums">
                      {row.value}
                      <ArrowUpRight
                        className="w-3.5 h-3.5 text-[#D6CCB9] group-hover:text-[#E65C00] transition-colors"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            {!isPrepaid && (
              <div className="mt-auto pt-4 border-t border-[#EDE6D8] space-y-2">
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="text-[#6E6556]">Credit used this cycle</span>
                  <span className="text-[#17150F] tabular-nums">
                    {formatInr(unbilledInr, 2)} of {formatInr(creditLimitInr)}
                  </span>
                </div>
                <div
                  className="h-1.5 w-full bg-[#EDE6D8] rounded-full overflow-hidden"
                  role="meter"
                  aria-label="Credit used this cycle"
                  aria-valuenow={usagePercentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    style={{ width: `${usagePercentage}%` }}
                    className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300 ${
                      usagePercentage >= 85
                        ? 'bg-[#C62828]'
                        : usagePercentage >= 60
                          ? 'bg-[#B26A00]'
                          : 'bg-[#FF6A00]'
                    }`}
                  />
                </div>
                <Link href="/dashboard/billing" className={TEXT_LINK}>
                  Billing and usage
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Campaign progress + conversion */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 flex flex-col">
          <CardHeader className="items-center">
            <div className="min-w-0">
              <CardTitle>Campaign progress</CardTitle>
              <CardDescription>Leads called against each campaign&apos;s list</CardDescription>
            </div>
            <Link href="/dashboard/campaigns" className={TEXT_LINK}>
              All campaigns
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col">
            {!metrics?.campaignSummaries || metrics.campaignSummaries.length === 0 ? (
              <EmptyState
                compact
                icon={<Megaphone className="w-5 h-5" aria-hidden="true" />}
                title="No campaigns yet"
                description="Start an outbound campaign to track how many leads have been called and how many converted."
                action={
                  <Link href="/dashboard/campaigns" className={LINK_BTN_OUTLINE}>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Start campaign
                  </Link>
                }
                className="flex-1 bg-transparent border-0"
              />
            ) : (
              <ul className="divide-y divide-[#EDE6D8] -my-2">
                {metrics.campaignSummaries.map((cp) => {
                  const total = cp.total_leads ?? 0;
                  const completed = cp.completed_leads ?? 0;
                  const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

                  return (
                    <li key={cp.id}>
                      <Link
                        href={`/dashboard/campaigns/${cp.id}`}
                        className="py-3 flex items-center justify-between gap-4 -mx-2 px-2 rounded-xl hover:bg-[#FAF7F0] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-medium text-[#17150F] truncate">
                              {cp.name}
                            </span>
                            <Badge variant={getCampaignStatusBadgeVariant(cp.status)}>
                              {humanizeStatus(cp.status)}
                            </Badge>
                          </div>
                          <p className="text-xs text-[#6E6556] mt-0.5 truncate">
                            {cp.agent_name || 'No agent assigned'}
                          </p>
                        </div>

                        <div className="w-32 shrink-0 space-y-1.5">
                          <div className="flex items-baseline justify-between text-xs tabular-nums">
                            <span className="text-[#6E6556]">
                              {completed}/{total}
                            </span>
                            <span className="font-medium text-[#17150F]">{pct}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-[#EDE6D8] rounded-full overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full bg-[#FF6A00] rounded-full"
                            />
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-5">
          <ConversionFunnel
            totalLeads={metrics?.totalLeads || 0}
            interestedLeads={metrics?.interestedLeads || 0}
            qualifiedLeads={metrics?.qualifiedLeads || 0}
            appointments={metrics?.appointments || 0}
          />
        </div>
      </div>

      {/* Review tasks + activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 flex flex-col">
          <CardHeader className="items-center flex-wrap">
            <div className="min-w-0 flex items-center gap-2">
              <CardTitle>Needs review</CardTitle>
              <Badge variant={reviewTasksCount > 0 ? 'orange' : 'neutral'}>{reviewTasksCount}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="task-filter" className="sr-only">
                Review period
              </label>
              <select
                id="task-filter"
                value={taskFilter}
                onChange={(e) => setTaskFilter(e.target.value as 'today' | 'this_week' | 'all')}
                className="ic-select h-8 pl-2.5 pr-7 text-xs rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] text-[#17150F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
              >
                <option value="today">Today</option>
                <option value="this_week">This week</option>
                <option value="all">All</option>
              </select>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAddTaskModal(true)}
                leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Add task
              </Button>
            </div>
          </CardHeader>

          <CardContent className="flex-1 p-0">
            <ul className="divide-y divide-[#EDE6D8]">
              <li>
                <Link
                  href="/dashboard/call-history?status=FAILED"
                  className="group flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#FAF7F0] transition-colors focus-visible:outline-none focus-visible:bg-[#FAF7F0]"
                >
                  <span className="flex items-start gap-3 min-w-0">
                    <PhoneCall className="w-4 h-4 mt-0.5 text-[#A3998A] shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-sm text-[#17150F]">
                        {pendingFailedCalls > 0
                          ? `Review ${pendingFailedCalls} failed ${pendingFailedCalls === 1 ? 'call' : 'calls'}`
                          : 'No failed calls to review'}
                      </span>
                      <span className="block text-xs text-[#6E6556]">Call history</span>
                    </span>
                  </span>
                  <span className="flex items-center gap-2 shrink-0">
                    {pendingFailedCalls > 0 && <Badge variant="error">{pendingFailedCalls}</Badge>}
                    <ArrowRight className="w-4 h-4 text-[#D6CCB9] group-hover:text-[#E65C00] transition-colors" aria-hidden="true" />
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard/knowledge"
                  className="group flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#FAF7F0] transition-colors focus-visible:outline-none focus-visible:bg-[#FAF7F0]"
                >
                  <span className="flex items-start gap-3 min-w-0">
                    <Layers className="w-4 h-4 mt-0.5 text-[#A3998A] shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-sm text-[#17150F]">Keep the knowledge base current</span>
                      <span className="block text-xs text-[#6E6556]">
                        {sourcesCount} {sourcesCount === 1 ? 'source' : 'sources'}
                      </span>
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#D6CCB9] group-hover:text-[#E65C00] transition-colors shrink-0" aria-hidden="true" />
                </Link>
              </li>
              {customTasks.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <span className="min-w-0">
                    <span className="block text-sm text-[#17150F] truncate">{task.title}</span>
                    <span className="block text-xs text-[#6E6556]">{task.category}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomTask(task.id)}
                    className="p-1.5 rounded-lg text-[#A3998A] hover:text-[#C62828] hover:bg-[#FDF1EF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                    title="Remove task"
                    aria-label={`Remove task ${task.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="lg:col-span-5">
          <RecentActivity activities={metrics?.recentActivity || []} />
        </div>
      </div>

      {/* Shortcuts */}
      <section aria-labelledby="shortcuts-heading" className="space-y-4 pt-2">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="shortcuts-heading" className="font-display text-xl text-[#17150F]">
              Shortcuts
            </h2>
            <p className="text-sm text-[#6E6556]">
              Jump into agents, campaigns and the knowledge your agents rely on.
            </p>
          </div>
          <div
            className="flex items-center bg-[#FFFDF8] border border-[#E6DFD1] p-0.5 rounded-[10px] shrink-0"
            role="group"
            aria-label="Layout"
          >
            <button
              type="button"
              onClick={() => setModuleViewMode('grid')}
              aria-pressed={moduleViewMode === 'grid'}
              className={`p-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                moduleViewMode === 'grid' ? 'bg-[#17150F] text-[#FFFDF8]' : 'text-[#6E6556] hover:text-[#17150F]'
              }`}
              title="Grid view"
              aria-label="Grid view"
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setModuleViewMode('list')}
              aria-pressed={moduleViewMode === 'list'}
              className={`p-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                moduleViewMode === 'list' ? 'bg-[#17150F] text-[#FFFDF8]' : 'text-[#6E6556] hover:text-[#17150F]'
              }`}
              title="List view"
              aria-label="List view"
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={`grid ${moduleViewMode === 'grid' ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1'} gap-4`}>
          {[
            {
              href: '/dashboard/agents',
              title: 'Agents',
              body: 'Voices, Indic languages, prompts and call routing.',
              meta: `${totalAgents} ${totalAgents === 1 ? 'agent' : 'agents'}`,
              icon: Bot,
            },
            {
              href: '/dashboard/campaigns',
              title: 'Campaigns',
              body: 'Schedule and monitor TRAI-compliant outbound calling.',
              meta: `${totalCampaigns} ${totalCampaigns === 1 ? 'campaign' : 'campaigns'}`,
              icon: Megaphone,
            },
            {
              href: '/dashboard/knowledge',
              title: 'Knowledge base',
              body: 'Documents your agents use to answer accurately.',
              meta: `${sourcesCount} ${sourcesCount === 1 ? 'source' : 'sources'}`,
              icon: Layers,
            },
          ].map((mod) => (
            <Link
              key={mod.href}
              href={mod.href}
              className="block group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8]"
            >
              <Card
                padding="md"
                hoverable
                className={`h-full flex ${moduleViewMode === 'grid' ? 'flex-col justify-between gap-5' : 'items-center justify-between gap-4'}`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] flex items-center justify-center text-[#17150F] shrink-0">
                    <mod.icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#17150F]">{mod.title}</h3>
                    <p className="text-xs text-[#6E6556] mt-0.5 leading-relaxed">{mod.body}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 shrink-0">
                  <span className="text-xs text-[#6E6556] tabular-nums">{mod.meta}</span>
                  <ArrowRight
                    className="w-4 h-4 text-[#D6CCB9] group-hover:text-[#E65C00] motion-safe:group-hover:translate-x-0.5 transition-[color,transform]"
                    aria-hidden="true"
                  />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* Add Task Modal */}
      <Modal
        open={showAddTaskModal}
        onClose={() => setShowAddTaskModal(false)}
        size="sm"
        title="Add a review task"
        description="Pin a follow-up to this dashboard. Tasks stay until you remove them or leave the page."
      >
        <form onSubmit={handleAddCustomTask} className="space-y-4">
          <FormField label="Task" htmlFor="new-task-title" required>
            <Input
              id="new-task-title"
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="For example, audit campaign prompts"
              required
            />
          </FormField>

          <FormField label="Category" htmlFor="new-task-category">
            <Select
              id="new-task-category"
              value={newTaskCategory}
              onChange={(e) => setNewTaskCategory(e.target.value)}
            >
              <option value="AI Agents">Agents</option>
              <option value="Campaigns">Campaigns</option>
              <option value="Knowledge Base">Knowledge base</option>
              <option value="Call History">Call history</option>
              <option value="Billing">Billing</option>
            </Select>
          </FormField>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAddTaskModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Add task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
