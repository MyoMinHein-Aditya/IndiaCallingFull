'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  Bot,
  Megaphone,
  Layers,
  Headphones,
  Plus,
  ChevronDown,
  Check,
  CheckCircle2,
  PhoneMissed,
  RotateCw,
  ArrowRight,
  LayoutGrid,
  List,
  AlertCircle,
  Clock,
  IndianRupee,
  TrendingUp,
  Mic,
  FileText,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useToast } from '@/components/ui/Toast';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Modal,
  PageHeader,
  EmptyState,
  DashboardSkeleton,
} from '@/components/ui';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { VolumeTrends } from '@/components/dashboard/VolumeTrends';
import { OutcomeChart } from '@/components/dashboard/OutcomeChart';
import { ConversionFunnel } from '@/components/dashboard/ConversionFunnel';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { formatEventTime } from '@/lib/utils/dateTime';

type DateRangeOption = 'today' | '7d' | '30d' | 'all';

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

export default function DashboardPage() {
  const { user, organization } = useAuth();
  const { toast } = useToast();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [sourcesCount, setSourcesCount] = useState<number>(0);
  const [campaignsCount, setCampaignsCount] = useState<number>(0);
  const [billingInfo, setBillingInfo] = useState<{
    unbilledUsageInr: number;
    creditLimitInr: number;
    totalCalls: number;
    totalMinutes: number;
  } | null>(null);

  const [dateRange, setDateRange] = useState<DateRangeOption>('30d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filter for Tasks for Review
  const [taskFilter, setTaskFilter] = useState<'today' | 'this_week' | 'all'>('this_week');
  const [taskFilterOpen, setTaskFilterOpen] = useState(false);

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
          setBillingInfo({
            unbilledUsageInr: parseFloat(bData.organization?.unbilled_usage_inr || '0'),
            creditLimitInr: parseFloat(bData.organization?.credit_limit_inr || '25000'),
            totalCalls: bData.usageSummary?.totalCalls || 0,
            totalMinutes: bData.usageSummary?.totalMinutes || 0,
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
  }, [organization?.id, dateRange]);

  const userFirstName = useMemo(() => {
    if (!user?.fullName) return 'User';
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

  const pendingFailedCalls = metrics?.failedCalls || 0;
  const reviewTasksCount =
    (pendingFailedCalls > 0 ? 1 : 0) + (sourcesCount > 0 ? 1 : 0) + customTasks.length;

  const connectedMinutes = Math.round((metrics?.totalDuration ?? 0) / 60);
  const failedAndNoAnswer = (metrics?.failedCalls ?? 0) + (metrics?.noAnswer ?? 0);
  const unbilledInr = billingInfo?.unbilledUsageInr ?? metrics?.estimatedChargesInr ?? 0;
  const creditLimitInr = billingInfo?.creditLimitInr ?? 25000;

  return (
    <div className="space-y-6">
      {/* 1. Operational Command Center Header */}
      <PageHeader
        title={`${greeting}, ${userFirstName}`}
        subtitle={`${organization?.displayName || organization?.name || 'Workspace'} — Real-time voice operations, campaign performance, and call telemetry.`}
        badge={
          metrics?.activeCalls && metrics.activeCalls > 0 ? (
            <Badge variant="success" dot size="md">
              {metrics.activeCalls} Live Call{metrics.activeCalls > 1 ? 's' : ''}
            </Badge>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Date Range Filter */}
            <div
              className="inline-flex items-center bg-white border border-[#E4E4E7] rounded-[10px] p-0.5"
              role="group"
              aria-label="Date range"
            >
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: '7d', label: '7D' },
                  { id: '30d', label: '30D' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateRange(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    dateRange === opt.id
                      ? 'bg-[#18181B] text-white'
                      : 'text-[#71717A] hover:text-[#18181B]'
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
              leftIcon={
                <RotateCw
                  className={`w-3.5 h-3.5 text-[#EA580C] ${isRefreshing ? 'animate-spin' : ''}`}
                />
              }
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>

            <Link href="/dashboard/call-history">
              <Button variant="outline" size="sm" leftIcon={<PhoneCall className="w-3.5 h-3.5" />}>
                Call History
              </Button>
            </Link>

            <Link href="/dashboard/campaigns">
              <Button variant="outline" size="sm" leftIcon={<Megaphone className="w-3.5 h-3.5" />}>
                Launch Campaign
              </Button>
            </Link>

            <Link href="/dashboard/agents/create">
              <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                New Agent
              </Button>
            </Link>
          </div>
        }
      />

      {error && (
        <div className="p-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. KPI Metrics Row (6 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricCard
          title="Total Calls"
          value={(metrics?.totalCalls ?? 0).toLocaleString('en-IN')}
          icon={PhoneCall}
          variant="brand"
          description={
            metrics?.activeCalls
              ? `${metrics.activeCalls} active right now`
              : `${metrics?.queuedCalls ?? 0} queued`
          }
          href="/dashboard/call-history"
        />
        <MetricCard
          title="Successful Calls"
          value={(metrics?.successfulCalls ?? 0).toLocaleString('en-IN')}
          icon={CheckCircle2}
          variant="success"
          description="Completed connections"
          href="/dashboard/call-history"
        />
        <MetricCard
          title="Failed / No Answer"
          value={failedAndNoAnswer.toLocaleString('en-IN')}
          icon={PhoneMissed}
          variant="danger"
          description={`${metrics?.failedCalls ?? 0} failed · ${metrics?.noAnswer ?? 0} missed`}
          href="/dashboard/call-history?status=FAILED"
        />
        <MetricCard
          title="Connected Mins"
          value={connectedMinutes.toLocaleString('en-IN')}
          unit="min"
          icon={Clock}
          variant="teal"
          description="Verified talk duration"
        />
        <MetricCard
          title="Success Rate"
          value={successRate}
          icon={TrendingUp}
          variant="default"
          description="Completed / total calls"
          href="/dashboard/reports"
        />
        <MetricCard
          title="Unbilled Usage"
          value={`₹${unbilledInr.toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          icon={IndianRupee}
          variant="warning"
          description={`Limit: ₹${creditLimitInr.toLocaleString('en-IN')} (${usagePercentage}%)`}
          href="/dashboard/billing"
        />
      </div>

      {/* 3. Main Analytics Grid: Volume Trends & Outcome Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <VolumeTrends trends={metrics?.callVolumeTrends || []} />
        </div>
        <div className="lg:col-span-5">
          <OutcomeChart
            outcomes={metrics?.callOutcomes || []}
            totalCalls={metrics?.totalCalls || 0}
          />
        </div>
      </div>

      {/* 4. Secondary Analytics: Conversion Funnel & Campaign Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5">
          <ConversionFunnel
            totalLeads={metrics?.totalLeads || 0}
            interestedLeads={metrics?.interestedLeads || 0}
            qualifiedLeads={metrics?.qualifiedLeads || 0}
            appointments={metrics?.appointments || 0}
          />
        </div>

        <div className="lg:col-span-7">
          <Card className="flex flex-col h-full">
            <CardHeader className="items-center">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Megaphone className="w-4 h-4 text-[#EA580C]" />
                <span>Campaign Summary &amp; Cycle Capacity</span>
              </CardTitle>
              <Link
                href="/dashboard/campaigns"
                className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] inline-flex items-center gap-1"
              >
                <span>All Campaigns</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </CardHeader>

            <CardContent className="flex-1 flex flex-col justify-between gap-4">
              {!metrics?.campaignSummaries || metrics.campaignSummaries.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Megaphone className="w-5 h-5" />}
                  title="No campaigns created yet"
                  description="Launch an outbound voice campaign to track lead progress and conversion velocity here."
                  action={
                    <Link href="/dashboard/campaigns">
                      <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                        Launch Campaign
                      </Button>
                    </Link>
                  }
                  className="border-dashed bg-[#F4F4F5]/50"
                />
              ) : (
                <div className="divide-y divide-[#E4E4E7]">
                  {metrics.campaignSummaries.map((cp) => {
                    const total = cp.total_leads ?? 0;
                    const completed = cp.completed_leads ?? 0;
                    const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

                    return (
                      <Link
                        key={cp.id}
                        href={`/dashboard/campaigns/${cp.id}`}
                        className="py-2.5 flex items-center justify-between gap-4 hover:bg-[#F4F4F5]/60 -mx-2 px-2 rounded-xl transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#18181B] truncate">
                              {cp.name}
                            </span>
                            <Badge variant={getCampaignStatusBadgeVariant(cp.status)} size="sm">
                              {cp.status}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-[#71717A] mt-0.5 truncate">
                            Agent: {cp.agent_name || 'Unassigned'} · {completed}/{total} leads
                          </div>
                        </div>

                        <div className="w-28 shrink-0 text-right space-y-1">
                          <div className="text-xs font-mono font-semibold text-[#18181B]">
                            {pct}%
                          </div>
                          <div className="h-1.5 w-full bg-[#F4F4F5] rounded-full overflow-hidden border border-[#E4E4E7]">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full bg-[#EA580C] rounded-full"
                            />
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}

              {/* Billing Cycle Credit Utilization Bar */}
              <div className="p-3.5 rounded-xl bg-[#F4F4F5]/80 border border-[#E4E4E7] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#18181B]">
                    Billing Cycle Credit Utilization
                  </span>
                  <Link
                    href="/dashboard/billing"
                    className="font-mono font-semibold text-[#EA580C] hover:underline"
                  >
                    ₹{unbilledInr.toLocaleString('en-IN', { maximumFractionDigits: 2 })} / ₹
                    {creditLimitInr.toLocaleString('en-IN')} ({usagePercentage}%)
                  </Link>
                </div>
                <div className="h-2 w-full bg-white rounded-full overflow-hidden border border-[#E4E4E7]">
                  <div
                    style={{ width: `${usagePercentage}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      usagePercentage >= 85
                        ? 'bg-[#DC2626]'
                        : usagePercentage >= 60
                        ? 'bg-[#D97706]'
                        : 'bg-[#EA580C]'
                    }`}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* 5. Recent Calls Table */}
      <Card>
        <CardHeader className="items-center">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            <PhoneCall className="w-4 h-4 text-[#EA580C]" />
            <span>Recent Calls</span>
          </CardTitle>
          <Link
            href="/dashboard/call-history"
            className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] inline-flex items-center gap-1"
          >
            <span>View All Call Logs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </CardHeader>

        <CardContent className="p-0">
          {!metrics?.recentCalls || metrics.recentCalls.length === 0 ? (
            <div className="p-5">
              <EmptyState
                compact
                icon={<PhoneCall className="w-5 h-5" />}
                title="No recent calls found"
                description="Once your AI agents initiate or receive calls, live status, duration, recordings, and transcripts will appear here."
                action={
                  <Link href="/dashboard/agents">
                    <Button variant="outline" size="sm">
                      Configure AI Agent
                    </Button>
                  </Link>
                }
                className="border-dashed bg-[#F4F4F5]/50"
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A] text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-5 font-semibold">Recipient</th>
                    <th className="py-3 px-4 font-semibold">AI Agent</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Duration</th>
                    <th className="py-3 px-4 font-semibold">Artifacts</th>
                    <th className="py-3 px-4 font-semibold">Time</th>
                    <th className="py-3 px-5 font-semibold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {metrics.recentCalls.slice(0, 8).map((call) => {
                    const hasRecording = Boolean(call.has_recording || call.recording_url);
                    const hasTranscript = Boolean(call.has_transcript || call.transcript_text);
                    const hasAi = Boolean(call.has_ai_analysis || call.extraction_data);

                    return (
                      <tr key={call.id} className="hover:bg-[#F4F4F5]/60 transition-colors">
                        <td className="py-3 px-5">
                          <div className="font-semibold text-[#18181B]">
                            {call.contact_name || maskPhone(call.recipient_phone)}
                          </div>
                          {call.contact_name && call.recipient_phone && (
                            <div className="text-[11px] text-[#71717A] font-mono">
                              {maskPhone(call.recipient_phone)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-[#18181B]">
                            {call.agent_name || 'Default Agent'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={getCallStatusBadgeVariant(call.status)} dot size="sm">
                            {call.status?.replace(/_/g, ' ') || 'UNKNOWN'}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 font-mono text-[#18181B]">
                          {formatDuration(call.duration_seconds)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            {hasRecording && (
                              <Link
                                href="/dashboard/calls/recordings"
                                title="Audio Recording Available"
                                className="p-1 rounded-md bg-[#F4F4F5] border border-[#E4E4E7] text-[#18181B] hover:border-[#EA580C]"
                              >
                                <Mic className="w-3 h-3" />
                              </Link>
                            )}
                            {hasTranscript && (
                              <Link
                                href="/dashboard/calls/transcripts"
                                title="Transcript Available"
                                className="p-1 rounded-md bg-[#F4F4F5] border border-[#E4E4E7] text-[#18181B] hover:border-[#EA580C]"
                              >
                                <FileText className="w-3 h-3" />
                              </Link>
                            )}
                            {hasAi && (
                              <span
                                title="AI Extraction Available"
                                className="p-1 rounded-md bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C]"
                              >
                                <Sparkles className="w-3 h-3" />
                              </span>
                            )}
                            {!hasRecording && !hasTranscript && !hasAi && (
                              <span className="text-[#A1A1AA]">—</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#71717A] font-mono text-[11px] whitespace-nowrap">
                          {formatEventTime(call.call_started_at || call.started_at || call.created_at)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <Link
                            href="/dashboard/call-history"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C]"
                          >
                            <span>Inspect</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 6. Tasks for Review & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <Card className="flex flex-col h-full">
            <CardHeader className="items-center">
              <div className="flex items-center gap-2">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Layers className="w-4 h-4 text-[#EA580C]" />
                  <span>Tasks for Review</span>
                </CardTitle>
                <Badge variant="orange" size="sm">
                  {reviewTasksCount}
                </Badge>
              </div>

              <div className="flex items-center gap-3">
                {/* Filter Dropdown Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setTaskFilterOpen(!taskFilterOpen)}
                    className="px-3 py-1.5 rounded-[10px] bg-[#F4F4F5] hover:bg-[#E4E4E7]/70 border border-[#E4E4E7] text-[#18181B] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>
                      {taskFilter === 'today'
                        ? 'Today'
                        : taskFilter === 'this_week'
                        ? 'This Week'
                        : 'All'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#71717A]" />
                  </button>

                  {taskFilterOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setTaskFilterOpen(false)}
                      />
                      <div className="absolute right-0 mt-2 w-36 bg-white text-[#18181B] rounded-2xl shadow-xl border border-[#E4E4E7] p-1.5 z-40 text-xs space-y-0.5">
                        {[
                          { id: 'today', label: 'Today' },
                          { id: 'this_week', label: 'This Week' },
                          { id: 'all', label: 'All' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setTaskFilter(opt.id as 'today' | 'this_week' | 'all');
                              setTaskFilterOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl font-medium transition-colors cursor-pointer ${
                              taskFilter === opt.id
                                ? 'bg-[#FFF7ED] text-[#C2410C] font-semibold'
                                : 'text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5]'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {taskFilter === opt.id && <Check className="w-3.5 h-3.5 text-[#EA580C]" />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <Link
                  href="/dashboard/call-history"
                  className="text-xs font-semibold text-[#18181B] hover:text-[#EA580C] flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </CardHeader>

            <CardContent className="flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Task 1: Failed Calls Review */}
                <Link
                  href="/dashboard/call-history?status=FAILED"
                  className="bg-[#F4F4F5]/70 hover:bg-white border border-[#E4E4E7] hover:border-[#FED7AA] rounded-2xl p-4 flex flex-col justify-between transition-all group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-8 h-8 rounded-xl bg-white border border-[#E4E4E7] flex items-center justify-center text-[#18181B]">
                      <Headphones className="w-4 h-4 text-[#EA580C]" />
                    </div>
                    <Badge variant={pendingFailedCalls > 0 ? 'error' : 'neutral'} size="sm">
                      {pendingFailedCalls}
                    </Badge>
                  </div>
                  <div>
                    <div className="font-semibold text-xs text-[#18181B] leading-snug">
                      Verify {pendingFailedCalls} Failed Calls
                    </div>
                    <div className="text-[11px] text-[#71717A] mt-0.5">Call History</div>
                  </div>
                </Link>

                {/* Task 2: Knowledge Base Update */}
                <Link
                  href="/dashboard/knowledge"
                  className="bg-[#F4F4F5]/70 hover:bg-white border border-[#E4E4E7] hover:border-[#FED7AA] rounded-2xl p-4 flex flex-col justify-between transition-all group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-8 h-8 rounded-xl bg-white border border-[#E4E4E7] flex items-center justify-center text-[#18181B]">
                      <Layers className="w-4 h-4 text-[#2563EB]" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#71717A] group-hover:text-[#EA580C] transition-colors" />
                  </div>
                  <div>
                    <div className="font-semibold text-xs text-[#18181B] leading-snug">
                      Update Knowledge Base
                    </div>
                    <div className="text-[11px] text-[#71717A] mt-0.5">
                      {sourcesCount} Sources
                    </div>
                  </div>
                </Link>

                {/* Custom User Tasks */}
                {customTasks.map((task) => (
                  <div
                    key={task.id}
                    className="bg-[#FFF7ED]/70 border border-[#FED7AA] rounded-2xl p-4 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <Badge variant="orange" size="sm">
                        {task.category}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomTask(task.id)}
                        className="p-1 rounded-lg text-[#71717A] hover:text-[#DC2626] hover:bg-white transition-colors cursor-pointer"
                        title="Remove task"
                        aria-label={`Remove task ${task.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="font-semibold text-xs text-[#18181B] leading-snug">
                      {task.title}
                    </div>
                  </div>
                ))}

                {/* Add Task Dashed Button */}
                <button
                  type="button"
                  onClick={() => setShowAddTaskModal(true)}
                  className="border-2 border-dashed border-[#E4E4E7] hover:border-[#EA580C] rounded-2xl p-4 flex flex-col items-center justify-center text-center transition-colors bg-[#F4F4F5]/40 hover:bg-[#FFF7ED]/50 cursor-pointer min-h-[108px]"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B]">
                    <Plus className="w-4 h-4 text-[#EA580C]" />
                    <span>Add Task</span>
                  </div>
                </button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <RecentActivity activities={metrics?.recentActivity || []} />
        </div>
      </div>

      {/* 7. AI Workspace Modules Overview */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#18181B] tracking-tight">
              AI Workspace Modules
            </h2>
            <p className="text-xs text-[#71717A]">
              Jump directly into agents, outbound campaigns, and grounding documents.
            </p>
          </div>
          <div className="flex items-center bg-white border border-[#E4E4E7] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setModuleViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                moduleViewMode === 'grid'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
              title="Grid View"
              aria-label="Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setModuleViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                moduleViewMode === 'list'
                  ? 'bg-[#18181B] text-white'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
              title="List View"
              aria-label="List View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          className={`grid ${
            moduleViewMode === 'grid' ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1'
          } gap-4`}
        >
          <Link href="/dashboard/agents" className="block group">
            <Card padding="lg" hoverable className="h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-base text-[#18181B] tracking-tight">
                    AI Agent Studio
                  </h3>
                  <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C]">
                    <Bot className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Manage voice personas, Indic languages, prompts, and call routing.
                </p>
              </div>
              <div className="flex items-center justify-between pt-5 mt-4 border-t border-[#E4E4E7]">
                <Badge variant="neutral" size="sm">
                  {metrics?.totalAgents ?? metrics?.totalMainAgents ?? 0} Agents
                </Badge>
                <ArrowRight className="w-4 h-4 text-[#71717A] group-hover:text-[#EA580C] group-hover:translate-x-0.5 transition-all" />
              </div>
            </Card>
          </Link>

          <Link href="/dashboard/campaigns" className="block group">
            <Card padding="lg" hoverable className="h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-base text-[#18181B] tracking-tight">
                    Campaign Manager
                  </h3>
                  <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C]">
                    <Megaphone className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Create, schedule, and monitor TRAI-compliant outbound campaigns.
                </p>
              </div>
              <div className="flex items-center justify-between pt-5 mt-4 border-t border-[#E4E4E7]">
                <Badge variant="neutral" size="sm">
                  {campaignsCount || (metrics?.campaignSummaries?.length ?? 0)} Campaigns
                </Badge>
                <ArrowRight className="w-4 h-4 text-[#71717A] group-hover:text-[#EA580C] group-hover:translate-x-0.5 transition-all" />
              </div>
            </Card>
          </Link>

          <Link href="/dashboard/knowledge" className="block group">
            <Card padding="lg" hoverable className="h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-base text-[#18181B] tracking-tight">
                    Knowledge Base
                  </h3>
                  <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C]">
                    <Layers className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-xs text-[#71717A] leading-relaxed">
                  Upload, index, and manage RAG grounding documents for your agents.
                </p>
              </div>
              <div className="flex items-center justify-between pt-5 mt-4 border-t border-[#E4E4E7]">
                <Badge variant="neutral" size="sm">
                  {sourcesCount} Sources
                </Badge>
                <ArrowRight className="w-4 h-4 text-[#71717A] group-hover:text-[#EA580C] group-hover:translate-x-0.5 transition-all" />
              </div>
            </Card>
          </Link>
        </div>
      </div>

      {/* Add Task Modal */}
      <Modal
        open={showAddTaskModal}
        onClose={() => setShowAddTaskModal(false)}
        size="sm"
        title="Add New Review Task"
        description="Pin an operational follow-up item to your command center."
      >
        <form onSubmit={handleAddCustomTask} className="space-y-4">
          <div>
            <label
              htmlFor="new-task-title"
              className="block text-xs font-semibold text-[#18181B] mb-1.5"
            >
              Task Title
            </label>
            <input
              id="new-task-title"
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="e.g., Audit campaign prompts"
              required
              className="w-full px-3 py-2 text-xs border border-[#E4E4E7] rounded-[10px] bg-white text-[#18181B] placeholder-[#A1A1AA] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
            />
          </div>

          <div>
            <label
              htmlFor="new-task-category"
              className="block text-xs font-semibold text-[#18181B] mb-1.5"
            >
              Category
            </label>
            <select
              id="new-task-category"
              value={newTaskCategory}
              onChange={(e) => setNewTaskCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E4E4E7] rounded-[10px] bg-white text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
            >
              <option value="AI Agents">AI Agents</option>
              <option value="Campaigns">Campaigns</option>
              <option value="Knowledge Base">Knowledge Base</option>
              <option value="Call History">Call History</option>
              <option value="Billing">Billing</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddTaskModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Add Task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
