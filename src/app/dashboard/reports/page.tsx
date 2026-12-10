'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { MetricCard } from '@/components/dashboard/MetricCard';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  Calendar,
  Megaphone,
  PhoneMissed,
  PieChart,
  RotateCw,
  Search,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChartSkeleton,
  DataTable,
  EmptyState,
  Input,
  MetricCardSkeleton,
  PageHeader,
  Select,
  TableSkeleton,
  Tabs,
} from '@/components/ui';
import type { BadgeVariant, DataTableColumn, TabItem } from '@/components/ui';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

type DateRangeKey = '7d' | '30d' | '90d' | 'all';
type ReportTabKey = 'overview' | 'performance' | 'activity';

interface CallOutcomeItem {
  status: string;
  count: number;
}

interface CallVolumeTrendItem {
  date: string;
  calls: number;
  duration: number;
}

interface AgentPerformanceItem {
  agentId: string;
  name: string;
  totalCalls: number;
  successfulCalls: number;
  totalDuration: number;
}

interface CampaignSummaryItem {
  id: string;
  name: string;
  status: string;
  total_leads?: number;
  completed_leads?: number;
  success_count?: number;
  total_assigned_leads?: number;
  completed_assigned_leads?: number;
  verified_successful_calls?: number;
  completion_percentage?: number;
  estimated_billable_inr?: number;
  created_at: string;
  agent_name?: string | null;
  primary_language?: string | null;
}

interface AgentDetailItem {
  id: string;
  name: string;
  agent_mode?: string;
  primary_language?: string;
  is_active?: boolean;
  is_subagent?: boolean;
  sync_status?: string;
}

interface DashboardSummaryMetrics {
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  cancelledCalls: number;
  rejectedCalls: number;
  noAnswer: number;
  queuedCalls: number;
  activeCalls: number;
  testCalls: number;
  campaignCalls: number;
  totalDuration: number;
  totalBillableDuration: number;
  estimatedChargesInr: number;
  totalLeads: number;
  interestedLeads: number;
  qualifiedLeads: number;
  appointments: number;
  totalAgents: number;
  activeAgents: number;
  totalMainAgents?: number;
  activeSubAgents?: number;
  callOutcomes: CallOutcomeItem[];
  callVolumeTrends: CallVolumeTrendItem[];
  leadConversion: { status: string; count: number }[];
  agentPerformance: AgentPerformanceItem[];
  campaignSummaries: CampaignSummaryItem[];
  campaignsCount?: number;
}

interface BillingOverviewData {
  billingMode?: string;
  balance?: number;
  unbilledUsage?: number;
  creditLimit?: number;
  telephonyRatePerMin?: number;
  totalSpent?: number;
}

interface AuditLogItem {
  id: string;
  user_id?: string | null;
  user_email?: string | null;
  user_name?: string | null;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  details?: Record<string, unknown> | string | null;
  ip_address?: string | null;
  created_at: string;
}

const DATE_RANGE_OPTIONS: { value: DateRangeKey; label: string }[] = [
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '90d', label: 'Last 90 Days' },
  { value: 'all', label: 'All Time' },
];

const DATE_RANGE_LABELS: Record<DateRangeKey, string> = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  all: 'All time',
};

function formatDurationCompact(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds || 0));
  if (safe === 0) return '0s';
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatInr(value: number): string {
  return `₹${(Number.isFinite(value) ? value : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatShortDate(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatDateTimeIst(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getCampaignStatusBadge(status: string): { label: string; variant: BadgeVariant } {
  const upper = (status || '').toUpperCase();
  switch (upper) {
    case 'RUNNING':
    case 'ACTIVE':
      return { label: 'Running', variant: 'success' };
    case 'PAUSED':
      return { label: 'Paused', variant: 'warning' };
    case 'COMPLETED':
      return { label: 'Completed', variant: 'info' };
    case 'CANCELLED':
    case 'FAILED':
      return { label: 'Cancelled', variant: 'error' };
    case 'SCHEDULED':
      return { label: 'Scheduled', variant: 'orange' };
    default:
      return { label: upper ? upper.charAt(0) + upper.slice(1).toLowerCase() : 'Draft', variant: 'neutral' };
  }
}

function getAuditActionBadge(action: string): { label: string; variant: BadgeVariant } {
  const upper = (action || '').toUpperCase();
  const label = upper
    .split('_')
    .filter(Boolean)
    .map((part, i) => (i === 0 ? part.charAt(0) + part.slice(1).toLowerCase() : part.toLowerCase()))
    .join(' ');

  if (upper.includes('DELETE') || upper.includes('FAIL') || upper.includes('CANCEL') || upper.includes('REVOKE')) {
    return { label: label || action, variant: 'error' };
  }
  if (upper.includes('CREATE') || upper.includes('START') || upper.includes('APPROVE') || upper.includes('SYNC')) {
    return { label: label || action, variant: 'success' };
  }
  if (upper.includes('PAUSE') || upper.includes('WARN') || upper.includes('RETRY')) {
    return { label: label || action, variant: 'warning' };
  }
  if (upper.includes('UPDATE') || upper.includes('INVITE') || upper.includes('CHARGE')) {
    return { label: label || action, variant: 'orange' };
  }
  return { label: label || action, variant: 'neutral' };
}

function formatAuditDetails(details: AuditLogItem['details']): string {
  if (!details) return '—';
  let parsed: Record<string, unknown> | null = null;
  if (typeof details === 'string') {
    try {
      parsed = JSON.parse(details);
    } catch {
      return details;
    }
  } else if (typeof details === 'object') {
    parsed = details;
  }
  if (!parsed) return '—';
  const entries = Object.entries(parsed).filter(
    ([, val]) => val !== null && val !== undefined && val !== ''
  );
  if (entries.length === 0) return '—';
  return entries
    .slice(0, 3)
    .map(([key, val]) => {
      const cleanKey = key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim();
      const strVal = typeof val === 'object' ? JSON.stringify(val) : String(val);
      return `${cleanKey}: ${strVal.length > 36 ? `${strVal.slice(0, 36)}...` : strVal}`;
    })
    .join(' · ');
}

function filterByDateRange<T extends { date?: string; created_at?: string }>(
  items: T[],
  range: DateRangeKey,
  dateField: 'date' | 'created_at'
): T[] {
  if (range === 'all') return items;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return items.filter((item) => {
    const raw = item[dateField];
    if (!raw) return false;
    const ts = new Date(dateStrToIso(raw)).getTime();
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

function dateStrToIso(raw: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00Z` : raw;
}

interface CallVolumeChartProps {
  data: CallVolumeTrendItem[];
  metric: 'calls' | 'duration';
  onMetricChange: (metric: 'calls' | 'duration') => void;
  rangeLabel: string;
}

function CallVolumeChart({ data, metric, onMetricChange, rangeLabel }: CallVolumeChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <EmptyState
        compact
        icon={<BarChart3 className="w-5 h-5" />}
        title="No call volume recorded"
        description={`No calls were recorded in ${rangeLabel.toLowerCase()}. Trends will appear automatically once calls run.`}
        className="border-0 py-10"
      />
    );
  }

  const values = data.map((d) =>
    metric === 'calls' ? d.calls : Math.round((d.duration || 0) / 60)
  );
  const rawMax = Math.max(...values, 1);
  const yMax = rawMax <= 4 ? 4 : Math.ceil(rawMax / 4) * 4;
  const yTicks = [yMax, Math.round(yMax * 0.75), Math.round(yMax * 0.5), Math.round(yMax * 0.25), 0];

  const svgW = 640;
  const svgH = 220;
  const padL = 38;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const slotW = plotW / data.length;
  const barW = Math.max(6, Math.min(28, slotW * 0.58));
  const labelStride = Math.max(1, Math.ceil(data.length / 6));

  const activeItem = hoveredIdx !== null ? data[hoveredIdx] : null;
  const activeBarX =
    hoveredIdx !== null ? padL + hoveredIdx * slotW + slotW / 2 : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs text-[#6E6556]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#17150F]">
            <span
              className="w-2.5 h-2.5 rounded-sm bg-[#FF6A00]"
              aria-hidden="true"
            />
            {metric === 'calls' ? 'Calls per day' : 'Connected minutes per day'}
          </span>
          <span>{data.length} active {data.length === 1 ? 'day' : 'days'}</span>
        </div>

        <div className="inline-flex items-center rounded-xl bg-[#F5F1E8] p-0.5 border border-[#E6DFD1]">
          <button
            type="button"
            onClick={() => onMetricChange('calls')}
            aria-pressed={metric === 'calls'}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
              metric === 'calls'
                ? 'bg-[#FFFDF8] text-[#17150F] shadow-2xs'
                : 'text-[#6E6556] hover:text-[#17150F]'
            }`}
          >
            Calls
          </button>
          <button
            type="button"
            onClick={() => onMetricChange('duration')}
            aria-pressed={metric === 'duration'}
            className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
              metric === 'duration'
                ? 'bg-[#FFFDF8] text-[#17150F] shadow-2xs'
                : 'text-[#6E6556] hover:text-[#17150F]'
            }`}
          >
            Minutes
          </button>
        </div>
      </div>

      <div className="relative w-full">
        {activeItem && hoveredIdx !== null && (
          <div
            className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 rounded-xl bg-[#17150F] px-3 py-2 text-xs text-[#FFFDF8] shadow-lg border border-[#26231E] whitespace-nowrap"
            style={{
              left: `${Math.min(84, Math.max(16, (activeBarX / svgW) * 100))}%`,
            }}
          >
            <div className="font-semibold text-[#FCD9B6]">
              {formatShortDate(activeItem.date)}
            </div>
            <div className="mt-0.5 flex items-center gap-3 tabular-nums text-[11px]">
              <span>{activeItem.calls.toLocaleString('en-IN')} calls</span>
              <span>{formatDurationCompact(activeItem.duration)}</span>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-56 sm:h-64 overflow-visible select-none"
          role="img"
          aria-label="Call volume and duration over time chart"
        >
          {/* Horizontal gridlines and Y axis labels */}
          {yTicks.map((tickVal, idx) => {
            const y = padT + (plotH * idx) / (yTicks.length - 1);
            return (
              <g key={`ytick-${tickVal}-${idx}`}>
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={y}
                  y2={y}
                  stroke="#E6DFD1"
                  strokeDasharray={idx === yTicks.length - 1 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#6E6556] text-[10px] font-mono"
                >
                  {tickVal}
                </text>
              </g>
            );
          })}

          {/* Bars & X axis labels */}
          {data.map((item, idx) => {
            const val = values[idx];
            const barH = Math.max(val > 0 ? 4 : 0, (val / yMax) * plotH);
            const centerX = padL + idx * slotW + slotW / 2;
            const x = centerX - barW / 2;
            const y = padT + plotH - barH;
            const isHovered = hoveredIdx === idx;
            const showLabel =
              idx === 0 || idx === data.length - 1 || idx % labelStride === 0;

            return (
              <g
                key={item.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {/* Full-height invisible hover target */}
                <rect
                  x={padL + idx * slotW}
                  y={padT}
                  width={slotW}
                  height={plotH}
                  fill={isHovered ? '#F5F1E8' : 'transparent'}
                  opacity={isHovered ? 0.65 : 0}
                  rx={4}
                />
                {barH > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={Math.min(6, barW / 2)}
                    fill={isHovered ? '#E65C00' : '#FF6A00'}
                    className="transition-colors duration-150"
                  />
                )}
                {showLabel && (
                  <text
                    x={centerX}
                    y={svgH - 6}
                    textAnchor="middle"
                    className="fill-[#6E6556] text-[10px]"
                  >
                    {formatShortDate(item.date)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

interface OutcomeSegment {
  key: string;
  label: string;
  count: number;
  color: string;
}

function OutcomeDistributionChart({
  metrics,
}: {
  metrics: DashboardSummaryMetrics;
}) {
  const segments: OutcomeSegment[] = useMemo(() => {
    const inProgress = (metrics.activeCalls || 0) + (metrics.queuedCalls || 0);
    return [
      {
        key: 'successful',
        label: 'Completed',
        count: metrics.successfulCalls || 0,
        color: '#FF6A00',
      },
      {
        key: 'no_answer',
        label: 'No answer, busy or cancelled',
        count: metrics.noAnswer || 0,
        color: '#A3998A',
      },
      {
        key: 'failed',
        label: 'Failed',
        count: metrics.failedCalls || 0,
        color: '#6E6556',
      },
      {
        key: 'in_progress',
        label: 'In progress or queued',
        count: inProgress,
        color: '#DCD2BF',
      },
    ];
  }, [metrics]);

  const totalCategorized = segments.reduce((acc, s) => acc + s.count, 0);
  const displayTotal = metrics.totalCalls || totalCategorized;

  if (displayTotal === 0) {
    return (
      <EmptyState
        compact
        icon={<PieChart className="w-5 h-5" />}
        title="No call outcomes yet"
        description="Outcome breakdown will populate as soon as outbound or test calls finish."
        className="border-0 py-10"
      />
    );
  }

  const radius = 50;
  const strokeWidth = 16;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-center py-1">
        <div className="relative w-40 h-40">
          <svg
            viewBox="0 0 140 140"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label="Call outcomes distribution donut chart"
          >
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#F5F1E8"
              strokeWidth={strokeWidth}
            />
            {totalCategorized > 0 &&
              segments.map((seg) => {
                if (seg.count <= 0) return null;
                const fraction = seg.count / totalCategorized;
                const dashLen = fraction * circumference;
                const dashOffset = -runningOffset;
                runningOffset += dashLen;
                return (
                  <circle
                    key={seg.key}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dashLen} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="font-display text-3xl text-[#17150F] tabular-nums leading-none">
              {displayTotal.toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] font-medium text-[#6E6556] mt-1">
              calls
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {segments.map((seg) => {
          const pct =
            totalCategorized > 0
              ? ((seg.count / totalCategorized) * 100).toFixed(1)
              : '0.0';
          return (
            <div key={seg.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 text-[#17150F] font-medium min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{seg.label}</span>
                </span>
                <span className="tabular-nums text-[#17150F] font-medium shrink-0">
                  {seg.count.toLocaleString('en-IN')}{' '}
                  <span className="text-[#6E6556] font-normal">({pct}%)</span>
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#F5F1E8] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${totalCategorized > 0 ? Math.max(seg.count > 0 ? 2 : 0, (seg.count / totalCategorized) * 100) : 0}%`,
                    backgroundColor: seg.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ReportsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialTabParam = searchParams.get('tab');
  const activeTab: ReportTabKey =
    initialTabParam === 'activity'
      ? 'activity'
      : initialTabParam === 'performance'
        ? 'performance'
        : 'overview';

  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');
  const [chartMetric, setChartMetric] = useState<'calls' | 'duration'>('calls');

  const [summary, setSummary] = useState<DashboardSummaryMetrics | null>(null);
  const [billing, setBilling] = useState<BillingOverviewData | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignSummaryItem[]>([]);
  const [agents, setAgents] = useState<AgentDetailItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditRestricted, setAuditRestricted] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [campaignQuery, setCampaignQuery] = useState('');
  const [campaignStatusFilter, setCampaignStatusFilter] = useState('ALL');
  const [auditQuery, setAuditQuery] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState('ALL');
  const [auditPage, setAuditPage] = useState(1);
  const AUDIT_PAGE_SIZE = 15;

  const handleTabChange = (nextTab: string) => {
    const validTab: ReportTabKey =
      nextTab === 'activity' || nextTab === 'performance' ? nextTab : 'overview';
    if (validTab === 'overview') {
      router.replace('/dashboard/reports', { scroll: false });
    } else {
      router.replace(`/dashboard/reports?tab=${validTab}`, { scroll: false });
    }
  };

  const fetchAnalyticsData = useCallback(
    async (range: DateRangeKey, forceRefresh = false) => {
      try {
        if (forceRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        const apiRange = range === '90d' ? 'all' : range;
        const [summaryRes, billingRes, campaignsRes, agentsRes] =
          await Promise.allSettled([
            fetch(`/api/dashboard/summary?range=${apiRange}&refresh=${forceRefresh}`),
            fetch('/api/billing'),
            fetch('/api/campaigns'),
            fetch('/api/agents?includeSubagents=true'),
          ]);

        if (summaryRes.status === 'fulfilled' && summaryRes.value.ok) {
          const data = await summaryRes.value.json();
          setSummary(data.metrics || null);
        } else {
          throw new Error('Failed to load call analytics summary');
        }

        if (billingRes.status === 'fulfilled' && billingRes.value.ok) {
          const bData = await billingRes.value.json();
          setBilling(bData);
        } else {
          setBilling(null);
        }

        if (campaignsRes.status === 'fulfilled' && campaignsRes.value.ok) {
          const cData = await campaignsRes.value.json();
          setCampaigns(Array.isArray(cData.campaigns) ? cData.campaigns : []);
        }

        if (agentsRes.status === 'fulfilled' && agentsRes.value.ok) {
          const aData = await agentsRes.value.json();
          setAgents(Array.isArray(aData.agents) ? aData.agents : []);
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Unable to fetch analytics data';
        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  const fetchAuditLogs = useCallback(async () => {
    try {
      setAuditLoading(true);
      setAuditRestricted(false);
      const res = await fetch('/api/audit-logs?limit=100');
      if (res.status === 401 || res.status === 403) {
        setAuditRestricted(true);
        setAuditLogs([]);
        return;
      }
      if (!res.ok) {
        throw new Error('Failed to load activity logs');
      }
      const data = await res.json();
      setAuditLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch {
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalyticsData(dateRange, false);
  }, [dateRange, fetchAnalyticsData]);

  useEffect(() => {
    if (activeTab === 'activity') {
      fetchAuditLogs();
    }
  }, [activeTab, fetchAuditLogs]);

  const handleRefresh = () => {
    fetchAnalyticsData(dateRange, true);
    if (activeTab === 'activity') {
      fetchAuditLogs();
    }
  };

  // Filter trends cleanly for 90d when API returns 'all'
  const filteredTrends = useMemo(() => {
    const raw = summary?.callVolumeTrends || [];
    if (dateRange === '90d') {
      return filterByDateRange(raw, '90d', 'date');
    }
    return raw;
  }, [summary?.callVolumeTrends, dateRange]);

  const connectRate = useMemo(() => {
    if (!summary || !summary.totalCalls) return 0;
    return Math.min(100, Math.max(0, (summary.successfulCalls / summary.totalCalls) * 100));
  }, [summary]);

  const connectedMinutes = useMemo(() => {
    if (!summary?.totalDuration) return 0;
    return Math.round(summary.totalDuration / 60);
  }, [summary?.totalDuration]);

  const billableMinutes = useMemo(() => {
    const secs = summary?.totalBillableDuration ?? summary?.totalDuration ?? 0;
    if (!secs) return 0;
    return Math.ceil(secs / 60);
  }, [summary]);

  const avgCallDurationSeconds = useMemo(() => {
    if (!summary || !summary.successfulCalls || !summary.totalDuration) return 0;
    return Math.round(summary.totalDuration / summary.successfulCalls);
  }, [summary]);

  // Agent lookup map for enriching agentPerformance rows
  const agentMetaMap = useMemo(() => {
    const map = new Map<string, AgentDetailItem>();
    agents.forEach((a) => map.set(a.id, a));
    return map;
  }, [agents]);

  const enrichedAgentPerformance = useMemo(() => {
    const rows = summary?.agentPerformance || [];
    return rows.map((row) => {
      const meta = agentMetaMap.get(row.agentId);
      const rate =
        row.totalCalls > 0
          ? Math.min(100, (row.successfulCalls / row.totalCalls) * 100)
          : 0;
      const avgSecs =
        row.totalCalls > 0 ? Math.round(row.totalDuration / row.totalCalls) : 0;
      return {
        ...row,
        connectRate: rate,
        avgDurationSeconds: avgSecs,
        isSubagent: Boolean(meta?.is_subagent),
        isActive: meta?.is_active ?? true,
        language: meta?.primary_language || null,
      };
    });
  }, [summary?.agentPerformance, agentMetaMap]);

  const effectiveCampaigns = useMemo(() => {
    const source =
      campaigns.length > 0 ? campaigns : summary?.campaignSummaries || [];
    return source.filter((cp) => {
      const matchesQuery =
        !campaignQuery.trim() ||
        cp.name?.toLowerCase().includes(campaignQuery.trim().toLowerCase()) ||
        (cp.agent_name || '')
          .toLowerCase()
          .includes(campaignQuery.trim().toLowerCase());
      const matchesStatus =
        campaignStatusFilter === 'ALL' ||
        (cp.status || '').toUpperCase() === campaignStatusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [campaigns, summary?.campaignSummaries, campaignQuery, campaignStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const dateFiltered = filterByDateRange(auditLogs, dateRange, 'created_at');
    return dateFiltered.filter((log) => {
      const q = auditQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        log.action?.toLowerCase().includes(q) ||
        log.resource_type?.toLowerCase().includes(q) ||
        (log.resource_id || '').toLowerCase().includes(q) ||
        (log.user_name || '').toLowerCase().includes(q) ||
        (log.user_email || '').toLowerCase().includes(q);
      const matchesResource =
        auditActionFilter === 'ALL' ||
        (log.resource_type || '').toUpperCase() === auditActionFilter;
      return matchesQuery && matchesResource;
    });
  }, [auditLogs, dateRange, auditQuery, auditActionFilter]);

  const auditResourceTypes = useMemo(() => {
    const set = new Set<string>();
    auditLogs.forEach((l) => {
      if (l.resource_type) set.add(l.resource_type.toUpperCase());
    });
    return Array.from(set).sort();
  }, [auditLogs]);

  const paginatedAuditLogs = useMemo(() => {
    const start = (auditPage - 1) * AUDIT_PAGE_SIZE;
    return filteredAuditLogs.slice(start, start + AUDIT_PAGE_SIZE);
  }, [filteredAuditLogs, auditPage]);

  useEffect(() => {
    setAuditPage(1);
  }, [auditQuery, auditActionFilter, dateRange]);

  const tabItems: TabItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <BarChart3 className="w-4 h-4" />,
    },
    {
      id: 'performance',
      label: 'Performance',
      icon: <Bot className="w-4 h-4" />,
      count: enrichedAgentPerformance.length + effectiveCampaigns.length,
    },
    {
      id: 'activity',
      label: 'Activity log',
      icon: <Activity className="w-4 h-4" />,
      count: auditLogs.length > 0 ? filteredAuditLogs.length : undefined,
    },
  ];

  type EnrichedAgentRow = (typeof enrichedAgentPerformance)[number];

  const agentColumns: DataTableColumn<EnrichedAgentRow>[] = [
    {
      key: 'name',
      header: 'Agent',
      render: (row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] text-[#6E6556] flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-medium text-[#17150F] truncate">{row.name}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Badge variant={row.isSubagent ? 'info' : 'neutral'} size="sm">
                {row.isSubagent ? 'Sub-agent' : 'Main agent'}
              </Badge>
              {row.language && (
                <span className="text-[11px] text-[#6E6556] font-mono">
                  {row.language}
                </span>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'totalCalls',
      header: 'Calls',
      align: 'right',
      render: (row) => (
        <span className="font-mono font-semibold text-[#17150F]">
          {row.totalCalls.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'successfulCalls',
      header: 'Connected',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums font-medium text-[#17150F]">
          {row.successfulCalls.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'connectRate',
      header: 'Connect rate',
      render: (row) => (
        <div className="flex items-center gap-2.5 min-w-[120px]">
          <div className="flex-1 h-1.5 rounded-full bg-[#F5F1E8] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#FF6A00]"
              style={{ width: `${row.connectRate}%` }}
            />
          </div>
          <span className="text-xs font-mono font-medium text-[#17150F] w-11 text-right">
            {row.connectRate.toFixed(0)}%
          </span>
        </div>
      ),
    },
    {
      key: 'totalDuration',
      header: 'Talk time',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-[#17150F]">
          {formatDurationCompact(row.totalDuration)}
        </span>
      ),
    },
    {
      key: 'avgDurationSeconds',
      header: 'Average call',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-[#6E6556]">
          {formatDurationCompact(row.avgDurationSeconds)}
        </span>
      ),
    },
  ];

  const campaignColumns: DataTableColumn<CampaignSummaryItem>[] = [
    {
      key: 'name',
      header: 'Campaign',
      render: (cp) => (
        <div className="min-w-0">
          <div className="font-medium text-[#17150F] truncate">{cp.name}</div>
          <div className="text-xs text-[#6E6556] truncate mt-0.5">
            {cp.agent_name || 'No agent assigned'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (cp) => {
        const badge = getCampaignStatusBadge(cp.status);
        return (
          <Badge variant={badge.variant} dot>
            {badge.label}
          </Badge>
        );
      },
    },
    {
      key: 'progress',
      header: 'Lead progress',
      render: (cp) => {
        const total = cp.total_assigned_leads ?? cp.total_leads ?? 0;
        const done = cp.completed_assigned_leads ?? cp.completed_leads ?? 0;
        const pct =
          cp.completion_percentage ??
          (total > 0 ? Math.round((done / total) * 100) : 0);
        return (
          <div className="space-y-1 min-w-[130px]">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#17150F] font-medium">
                {done}/{total}
              </span>
              <span className="text-[#6E6556]">{pct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#F5F1E8] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#E65C00]"
                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'verified_successful_calls',
      header: 'Connected',
      align: 'right',
      render: (cp) => {
        const count = cp.verified_successful_calls ?? cp.success_count ?? 0;
        return (
          <span className="tabular-nums font-medium text-[#17150F]">
            {count.toLocaleString('en-IN')}
          </span>
        );
      },
    },
    {
      key: 'estimated_billable_inr',
      header: 'Estimated spend',
      align: 'right',
      render: (cp) => (
        <span className="font-mono text-[#17150F]">
          {formatInr(cp.estimated_billable_inr || 0)}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Created',
      align: 'right',
      render: (cp) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap">
          {formatDateTimeIst(cp.created_at)}
        </span>
      ),
    },
  ];

  const auditColumns: DataTableColumn<AuditLogItem>[] = [
    {
      key: 'created_at',
      header: 'Time (IST)',
      render: (log) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap font-mono">
          {formatDateTimeIst(log.created_at)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (log) => (
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#17150F] truncate">
            {log.user_name || log.user_email || 'System'}
          </div>
          {log.user_name && log.user_email && (
            <div className="text-[11px] text-[#6E6556] truncate">
              {log.user_email}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => {
        const badge = getAuditActionBadge(log.action);
        return <Badge variant={badge.variant}>{badge.label}</Badge>;
      },
    },
    {
      key: 'resource_type',
      header: 'Resource',
      render: (log) => (
        <div className="text-xs">
          <span className="font-medium text-[#17150F]">
            {log.resource_type}
          </span>
          {log.resource_id && (
            <div className="text-[11px] font-mono text-[#6E6556] truncate max-w-[140px]">
              {log.resource_id}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Summary',
      render: (log) => (
        <span className="text-xs text-[#6E6556] line-clamp-2 max-w-xs">
          {formatAuditDetails(log.details)}
        </span>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Call outcomes, agent and campaign performance, and a full audit trail of workspace activity."
        breadcrumbs={[
          { label: 'Overview', href: '/dashboard' },
          { label: 'Reports' },
        ]}
        badge={
          <Badge variant="neutral">{DATE_RANGE_LABELS[dateRange]}</Badge>
        }
        actions={
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="w-44 sm:w-48 shrink-0">
              <Select
                aria-label="Select date range"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
                options={DATE_RANGE_OPTIONS}
              />
            </div>
            <Button
              variant="outline"
              size="md"
              loading={refreshing}
              leftIcon={<RotateCw className="w-4 h-4" />}
              onClick={handleRefresh}
            >
              Refresh
            </Button>
          </div>
        }
      />

      <Tabs
        items={tabItems}
        value={activeTab}
        onChange={handleTabChange}
        ariaLabel="Reports sections"
        variant="underline"
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-sm flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>We could not load reports. {error}.</span>
          </div>
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            Try again
          </Button>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {loading && !summary ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCardSkeleton />
                <MetricCardSkeleton />
                <MetricCardSkeleton />
                <MetricCardSkeleton />
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8">
                  <ChartSkeleton />
                </div>
                <div className="lg:col-span-4">
                  <ChartSkeleton />
                </div>
              </div>
            </>
          ) : !summary ? (
            <EmptyState
              icon={<BarChart3 className="w-5 h-5" />}
              title="Reports are unavailable right now"
              description="We could not load your call data. Try again in a moment."
              action={
                <Button variant="primary" size="sm" onClick={handleRefresh}>
                  Try again
                </Button>
              }
            />
          ) : (
            <>
              {dateRange === '90d' && (
                <div className="px-4 py-2.5 rounded-xl bg-[#EEF3F8] border border-[#C9D8E8] text-xs text-[#2F5E8C] flex items-center gap-2">
                  <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    The daily chart covers the last 90 days. Totals above include all time.
                  </span>
                </div>
              )}

              {/* Key metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <MetricCard
                  title="Calls"
                  value={summary.totalCalls.toLocaleString('en-IN')}
                  description={`${summary.campaignCalls.toLocaleString('en-IN')} from campaigns, ${summary.testCalls.toLocaleString('en-IN')} test calls`}
                  href="/dashboard/call-history"
                />
                <MetricCard
                  title="Connect rate"
                  value={`${connectRate.toFixed(1)}%`}
                  meter={connectRate}
                  description={`${summary.successfulCalls.toLocaleString('en-IN')} connected of ${summary.totalCalls.toLocaleString('en-IN')} calls`}
                />
                <MetricCard
                  title="Talk time"
                  value={connectedMinutes.toLocaleString('en-IN')}
                  unit="min"
                  description={`Average ${formatDurationCompact(avgCallDurationSeconds)} per call, ${billableMinutes.toLocaleString('en-IN')} billable min`}
                />
                <MetricCard
                  title="Estimated usage"
                  value={formatInr(summary.estimatedChargesInr || 0)}
                  description={
                    billing
                      ? billing.billingMode === 'PREPAID'
                        ? `Wallet balance ${formatInr(billing.balance || 0)}`
                        : `Unbilled this cycle ${formatInr(billing.unbilledUsage || 0)}`
                      : `Billed at ₹${CUSTOMER_RATE_PER_MIN.toFixed(2)} per minute`
                  }
                  href="/dashboard/billing"
                />
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-8">
                  <CardHeader>
                    <div>
                      <CardTitle>Call volume</CardTitle>
                      <CardDescription>
                        Calls and talk time per day, {DATE_RANGE_LABELS[dateRange].toLowerCase()}
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <CallVolumeChart
                      data={filteredTrends}
                      metric={chartMetric}
                      onMetricChange={setChartMetric}
                      rangeLabel={DATE_RANGE_LABELS[dateRange]}
                    />
                  </CardContent>
                </Card>

                <Card className="lg:col-span-4">
                  <CardHeader>
                    <div>
                      <CardTitle>Call outcomes</CardTitle>
                      <CardDescription>
                        How tracked calls ended
                      </CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <OutcomeDistributionChart metrics={summary} />
                  </CardContent>
                </Card>
              </div>

              {/* Funnel & Snapshot Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Lead conversion</CardTitle>
                      <CardDescription>
                        From imported lead to booked appointment
                      </CardDescription>
                    </div>
                    <Badge variant="neutral">
                      {summary.totalLeads.toLocaleString('en-IN')} leads
                    </Badge>
                  </CardHeader>
                  <CardContent>
                    {summary.totalLeads === 0 ? (
                      <EmptyState
                        compact
                        icon={<Users className="w-5 h-5" />}
                        title="No leads yet"
                        description="Import leads into a campaign to track qualification and booking conversion."
                        className="border-0 py-6"
                      />
                    ) : (
                      <div className="space-y-4">
                        {[
                          {
                            label: 'Leads',
                            value: summary.totalLeads,
                            color: '#C4B8A2',
                          },
                          {
                            label: 'Interested',
                            value: summary.interestedLeads,
                            color: '#C4B8A2',
                          },
                          {
                            label: 'Qualified',
                            value: summary.qualifiedLeads,
                            color: '#A3998A',
                          },
                          {
                            label: 'Appointments booked',
                            value: summary.appointments,
                            color: '#FF6A00',
                          },
                        ].map((stage) => {
                          const pct =
                            summary.totalLeads > 0
                              ? Math.min(100, (stage.value / summary.totalLeads) * 100)
                              : 0;
                          return (
                            <div key={stage.label} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[#17150F]">
                                  {stage.label}
                                </span>
                                <span className="font-mono font-semibold text-[#17150F]">
                                  {stage.value.toLocaleString('en-IN')}{' '}
                                  <span className="text-[#6E6556] font-normal">
                                    ({pct.toFixed(1)}%)
                                  </span>
                                </span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-[#F5F1E8] overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${stage.value > 0 ? Math.max(3, pct) : 0}%`,
                                    backgroundColor: stage.color,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Workspace capacity</CardTitle>
                      <CardDescription>
                        Agents, campaigns and calls that need attention
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleTabChange('performance')}
                    >
                      View performance
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="divide-y divide-[#E6DFD1] text-xs sm:text-sm">
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="text-[#6E6556]">Active agents</span>
                        <span className="font-mono font-semibold text-[#17150F]">
                          {summary.activeAgents} / {summary.totalAgents}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="text-[#6E6556]">Campaigns</span>
                        <span className="font-mono font-semibold text-[#17150F]">
                          {(summary.campaignsCount ?? campaigns.length).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="text-[#6E6556] flex items-center gap-1.5">
                          <PhoneMissed className="w-3.5 h-3.5 text-[#A3998A]" aria-hidden="true" />
                          Unanswered or cancelled
                        </span>
                        <span className="tabular-nums font-medium text-[#17150F]">
                          {summary.noAnswer.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="text-[#6E6556] flex items-center gap-1.5">
                          <XCircle className="w-3.5 h-3.5 text-[#A3998A]" aria-hidden="true" />
                          Failed calls
                        </span>
                        <span className="tabular-nums font-medium text-[#17150F]">
                          {summary.failedCalls.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="text-[#6E6556]">Calling rate</span>
                        <span className="font-mono font-semibold text-[#17150F]">
                          {formatInr(billing?.telephonyRatePerMin ?? CUSTOMER_RATE_PER_MIN)}/min
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: AGENT & CAMPAIGN PERFORMANCE */}
      {activeTab === 'performance' && (
        <div className="space-y-6">
          {loading && !summary ? (
            <div className="space-y-6">
              <TableSkeleton rows={5} cols={6} />
              <TableSkeleton rows={5} cols={6} />
            </div>
          ) : (
            <>
              {/* Agent Performance Section */}
              <Card>
                <CardHeader className="flex-col sm:flex-row sm:items-center">
                  <div>
                    <CardTitle>Agent performance</CardTitle>
                    <CardDescription>
                      Calls, connect rate and talk time for each agent
                    </CardDescription>
                  </div>
                  <Badge variant="neutral">
                    {enrichedAgentPerformance.length} {enrichedAgentPerformance.length === 1 ? 'agent' : 'agents'}
                  </Badge>
                </CardHeader>
                <CardContent className="p-0 sm:p-5">
                  {enrichedAgentPerformance.length === 0 ? (
                    <div className="p-5 sm:p-0">
                      <EmptyState
                        compact
                        icon={<Bot className="w-5 h-5" />}
                        title="No agent activity yet"
                        description="Once your agents place calls, you can compare them here."
                        className="border-0"
                      />
                    </div>
                  ) : (
                    <>
                      {/* Mobile cards (< sm) */}
                      <div className="sm:hidden divide-y divide-[#E6DFD1]">
                        {enrichedAgentPerformance.map((row) => (
                          <div key={row.agentId} className="p-4 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-sm text-[#17150F] truncate">
                                  {row.name}
                                </div>
                                <div className="flex items-center gap-1.5 mt-1">
                                  <Badge variant={row.isSubagent ? 'info' : 'neutral'} size="sm">
                                    {row.isSubagent ? 'Sub-agent' : 'Main agent'}
                                  </Badge>
                                  {row.language && (
                                    <span className="text-[11px] font-mono text-[#6E6556]">
                                      {row.language}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className="text-sm tabular-nums font-medium text-[#17150F]">
                                {row.connectRate.toFixed(0)}%
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-xs bg-[#F5F1E8] rounded-xl p-2.5">
                              <div>
                                <div className="text-[#6E6556]">Calls</div>
                                <div className="font-mono font-semibold text-[#17150F] mt-0.5">
                                  {row.totalCalls}
                                </div>
                              </div>
                              <div>
                                <div className="text-[#6E6556]">Connected</div>
                                <div className="tabular-nums font-medium text-[#17150F] mt-0.5">
                                  {row.successfulCalls}
                                </div>
                              </div>
                              <div>
                                <div className="text-[#6E6556]">Talk Time</div>
                                <div className="font-mono font-semibold text-[#17150F] mt-0.5">
                                  {formatDurationCompact(row.totalDuration)}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Desktop DataTable (>= sm) */}
                      <div className="hidden sm:block">
                        <DataTable
                          columns={agentColumns}
                          data={enrichedAgentPerformance}
                          rowKey={(row) => row.agentId}
                          stickyHeader={false}
                        />
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Campaign Performance Section */}
              <Card>
                <CardHeader className="flex-col md:flex-row md:items-center gap-4">
                  <div>
                    <CardTitle>Campaign performance</CardTitle>
                    <CardDescription>
                      Lead progress, connected calls and estimated spend for each campaign
                    </CardDescription>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
                    <Input
                      value={campaignQuery}
                      onChange={(e) => setCampaignQuery(e.target.value)}
                      placeholder="Search campaigns or agents"
                      leftIcon={<Search className="w-3.5 h-3.5" />}
                      className="sm:w-52"
                      aria-label="Search campaigns"
                    />
                    <div className="sm:w-36">
                      <Select
                        aria-label="Filter campaign status"
                        value={campaignStatusFilter}
                        onChange={(e) => setCampaignStatusFilter(e.target.value)}
                        options={[
                          { value: 'ALL', label: 'All statuses' },
                          { value: 'RUNNING', label: 'Running' },
                          { value: 'PAUSED', label: 'Paused' },
                          { value: 'COMPLETED', label: 'Completed' },
                          { value: 'SCHEDULED', label: 'Scheduled' },
                          { value: 'DRAFT', label: 'Draft' },
                          { value: 'CANCELLED', label: 'Cancelled' },
                        ]}
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0 sm:p-5">
                  {effectiveCampaigns.length === 0 ? (
                    <div className="p-5 sm:p-0">
                      <EmptyState
                        compact
                        icon={<Megaphone className="w-5 h-5" />}
                        title={campaignQuery || campaignStatusFilter !== 'ALL' ? 'No campaigns match' : 'No campaigns yet'}
                        description={
                          campaignQuery || campaignStatusFilter !== 'ALL'
                            ? 'Adjust your search or status filter to view campaigns.'
                            : 'Launch an outbound calling campaign to track lead conversion and spend.'
                        }
                        className="border-0"
                      />
                    </div>
                  ) : (
                    <>
                      {/* Mobile cards (< sm) */}
                      <div className="sm:hidden divide-y divide-[#E6DFD1]">
                        {effectiveCampaigns.map((cp) => {
                          const badge = getCampaignStatusBadge(cp.status);
                          const total = cp.total_assigned_leads ?? cp.total_leads ?? 0;
                          const done = cp.completed_assigned_leads ?? cp.completed_leads ?? 0;
                          const pct =
                            cp.completion_percentage ??
                            (total > 0 ? Math.round((done / total) * 100) : 0);
                          const connects =
                            cp.verified_successful_calls ?? cp.success_count ?? 0;
                          return (
                            <div key={cp.id} className="p-4 space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="font-semibold text-sm text-[#17150F] truncate">
                                    {cp.name}
                                  </div>
                                  <div className="text-xs text-[#6E6556] truncate mt-0.5">
                                    {cp.agent_name || 'No agent assigned'}
                                  </div>
                                </div>
                                <Badge variant={badge.variant} dot>
                                  {badge.label}
                                </Badge>
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-xs font-mono">
                                  <span className="text-[#6E6556]">
                                    Leads {done}/{total}
                                  </span>
                                  <span className="text-[#17150F] font-semibold">
                                    {pct}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[#F5F1E8] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#E65C00]"
                                    style={{ width: `${Math.min(100, pct)}%` }}
                                  />
                                </div>
                              </div>

                              <div className="flex items-center justify-between text-xs pt-1">
                                <span className="text-[#6E6556]">
                                  Connected:{' '}
                                  <strong className="font-mono text-[#138A4B]">
                                    {connects}
                                  </strong>
                                </span>
                                <span className="font-mono font-semibold text-[#17150F]">
                                  {formatInr(cp.estimated_billable_inr || 0)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Desktop DataTable (>= sm) */}
                      <div className="hidden sm:block">
                        <DataTable
                          columns={campaignColumns}
                          data={effectiveCampaigns}
                          rowKey={(cp) => cp.id}
                          stickyHeader={false}
                        />
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/* TAB 3: ACTIVITY LOGS */}
      {activeTab === 'activity' && (
        <div className="space-y-6">
          {auditLoading && auditLogs.length === 0 ? (
            <TableSkeleton rows={6} cols={5} />
          ) : auditRestricted ? (
            <EmptyState
              icon={<ShieldAlert className="w-5 h-5" aria-hidden="true" />}
              title="Only owners and admins can see the activity log"
              description="Ask a workspace owner or admin if you need access."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleTabChange('overview')}
                >
                  Back to overview
                </Button>
              }
            />
          ) : (
            <Card>
              <CardHeader className="flex-col md:flex-row md:items-center gap-4">
                <div>
                  <CardTitle>Activity log</CardTitle>
                  <CardDescription>
                    Every agent change, campaign dispatch and billing action, newest first
                  </CardDescription>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
                  <Input
                    value={auditQuery}
                    onChange={(e) => setAuditQuery(e.target.value)}
                    placeholder="Search people, actions or resources"
                    leftIcon={<Search className="w-3.5 h-3.5" />}
                    className="sm:w-56"
                    aria-label="Search activity logs"
                  />
                  <div className="sm:w-40">
                    <Select
                      aria-label="Filter resource type"
                      value={auditActionFilter}
                      onChange={(e) => setAuditActionFilter(e.target.value)}
                      options={[
                        { value: 'ALL', label: 'All resources' },
                        ...auditResourceTypes.map((rt) => ({
                          value: rt,
                          label: rt,
                        })),
                      ]}
                    />
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0 sm:p-5">
                {filteredAuditLogs.length === 0 ? (
                  <div className="p-5 sm:p-0">
                    <EmptyState
                      compact
                      icon={<Activity className="w-5 h-5" />}
                      title="No activity found"
                      description={
                        auditQuery || auditActionFilter !== 'ALL' || dateRange !== 'all'
                          ? 'No audit events match the active filters or selected date range.'
                          : 'Organization activity events will appear here as your team configures agents and runs campaigns.'
                      }
                      className="border-0"
                    />
                  </div>
                ) : (
                  <>
                    {/* Mobile timeline cards (< sm) */}
                    <div className="sm:hidden divide-y divide-[#E6DFD1]">
                      {paginatedAuditLogs.map((log) => {
                        const badge = getAuditActionBadge(log.action);
                        return (
                          <div key={log.id} className="p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <Badge variant={badge.variant}>{badge.label}</Badge>
                              <span className="text-[11px] font-mono text-[#6E6556] shrink-0">
                                {formatDateTimeIst(log.created_at)}
                              </span>
                            </div>
                            <div className="text-xs font-medium text-[#17150F]">
                              {log.user_name || log.user_email || 'System'}
                            </div>
                            <div className="text-[11px] text-[#6E6556]">
                              <span className="font-medium text-[#17150F]">
                                {log.resource_type}
                              </span>
                              {log.resource_id ? `, ${log.resource_id}` : ''}
                            </div>
                            <div className="text-xs text-[#6E6556] break-words">
                              {formatAuditDetails(log.details)}
                            </div>
                          </div>
                        );
                      })}
                      {filteredAuditLogs.length > AUDIT_PAGE_SIZE && (
                        <div className="p-4 flex items-center justify-between text-xs text-[#6E6556] bg-[#FAF7F0]">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={auditPage <= 1}
                            onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                          >
                            Previous
                          </Button>
                          <span className="font-mono text-[#17150F]">
                            {auditPage} /{' '}
                            {Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE))}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={
                              auditPage >=
                              Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE)
                            }
                            onClick={() => setAuditPage((p) => p + 1)}
                          >
                            Next
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Desktop DataTable (>= sm) */}
                    <div className="hidden sm:block">
                      <DataTable
                        columns={auditColumns}
                        data={paginatedAuditLogs}
                        rowKey={(log) => log.id}
                        stickyHeader={false}
                        pagination={{
                          page: auditPage,
                          pageSize: AUDIT_PAGE_SIZE,
                          total: filteredAuditLogs.length,
                          onPageChange: setAuditPage,
                        }}
                      />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8">
              <ChartSkeleton />
            </div>
            <div className="lg:col-span-4">
              <ChartSkeleton />
            </div>
          </div>
        </div>
      }
    >
      <ReportsPageInner />
    </Suspense>
  );
}
