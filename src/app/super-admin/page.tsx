'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Building2,
  PhoneCall,
  Clock,
  IndianRupee,
  ShieldCheck,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  PauseCircle,
  Sparkles,
  ChevronRight,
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
  DataTable,
  Tabs,
  EmptyState,
  MetricCardSkeleton,
  ChartSkeleton,
  TableSkeleton,
} from '@/components/ui';
import type { DataTableColumn, TabItem } from '@/components/ui';
import { SupportPromptConfigModal } from '@/components/super-admin/SupportPromptConfigModal';

interface OrganizationPricingItem {
  id: string;
  name: string;
  legalName: string;
  slug: string;
  industry: string;
  isActive: boolean;
  callingSuspended: boolean;
  telephonyRatePerMin: number;
  unbilledUsageInr: number;
  agentsCount: number;
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  totalDurationSeconds: number;
  totalDurationMinutes: number;
  billableMinutes: number;
  subtotalInr: number;
  taxInr: number;
  totalInvoicedInr: number;
  outstandingBalanceInr: number;
  invoicesCount: number;
}

interface Metrics {
  organizations: {
    total: number;
    active: number;
    paused: number;
    deactivated: number;
  };
  dispatches: {
    total: number;
    successful: number;
    failed: number;
    inFlight: number;
    successRatePercent: number;
  };
  duration: {
    totalSeconds: number;
    totalMinutes: number;
  };
  billing: {
    totalBilledInr: number;
    totalPaidInr: number;
    totalOutstandingInr: number;
    netUnbilledUsageInr: number;
  };
  organizationPricingBreakdown: OrganizationPricingItem[];
  trends: {
    daily: Array<{ date: string; calls: number; durationMinutes: number; amountInr: number }>;
    weekly: Array<{ week: string; calls: number; durationMinutes: number }>;
    monthly: Array<{ month: string; calls: number; durationMinutes: number }>;
  };
}

export default function SuperAdminMonitoringPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState<string>('daily');

  const [supportOrg, setSupportOrg] = useState<{ id: string; name: string } | null>(null);

  const fetchMetrics = useCallback(async () => {
    try {
      setRefreshing(true);
      setError(null);
      const res = await fetch('/api/super-admin/monitoring');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to fetch platform metrics');
      }
      const data = await res.json();
      setMetrics(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error loading platform telemetry';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
        <ChartSkeleton />
        <TableSkeleton rows={5} cols={5} />
      </div>
    );
  }

  const orgColumns: DataTableColumn<OrganizationPricingItem>[] = [
    {
      key: 'name',
      header: 'Organization',
      render: (org) => (
        <div>
          <div className="font-semibold text-xs text-[#18181B]">{org.name}</div>
          <div className="text-[11px] text-[#71717A]">{org.industry}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (org) =>
        org.callingSuspended ? (
          <Badge variant="warning" dot>
            Paused
          </Badge>
        ) : org.isActive ? (
          <Badge variant="success" dot>
            Active
          </Badge>
        ) : (
          <Badge variant="error" dot>
            Inactive
          </Badge>
        ),
    },
    {
      key: 'agentsCount',
      header: 'Agents',
      render: (org) => (
        <span className="text-xs font-medium text-[#18181B]">
          {org.agentsCount} {org.agentsCount === 1 ? 'agent' : 'agents'}
        </span>
      ),
    },
    {
      key: 'calls',
      header: 'Calls (Disp/Conn)',
      render: (org) => (
        <div>
          <span className="text-xs font-semibold text-[#18181B]">{org.totalCalls} calls</span>
          <span className="text-[11px] text-[#71717A] block">
            {org.successfulCalls} conn • {org.failedCalls} fail
          </span>
        </div>
      ),
    },
    {
      key: 'billableMinutes',
      header: 'Billable Mins',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs font-semibold text-[#18181B]">
          {org.billableMinutes} mins
        </span>
      ),
    },
    {
      key: 'telephonyRatePerMin',
      header: 'Rate / Min',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs text-[#71717A]">
          ₹{org.telephonyRatePerMin.toFixed(2)}/min
        </span>
      ),
    },
    {
      key: 'subtotalInr',
      header: 'Subtotal',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs font-medium text-[#18181B]">
          ₹{org.subtotalInr.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'taxInr',
      header: 'GST (18%)',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs text-[#71717A]">₹{org.taxInr.toFixed(2)}</span>
      ),
    },
    {
      key: 'outstandingBalanceInr',
      header: 'Outstanding',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs font-bold text-[#EA580C]">
          ₹{org.outstandingBalanceInr.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'support',
      header: 'Support & Tuning',
      align: 'right',
      render: (org) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSupportOrg({ id: org.id, name: org.name })}
          leftIcon={<Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />}
        >
          Prompt Support
        </Button>
      ),
    },
  ];

  const trendTabs: TabItem[] = [
    { id: 'daily', label: 'Daily' },
    { id: 'weekly', label: 'Weekly' },
    { id: 'monthly', label: 'Monthly' },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Platform Monitoring & Telemetry"
        subtitle="Centrally oversee cross-organization operations, per-organization pricing, and financial health."
        badge={
          <Badge variant="success" dot>
            Live System
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchMetrics}
            loading={refreshing}
            leftIcon={!refreshing ? <RefreshCw className="h-3.5 w-3.5 text-[#EA580C]" /> : undefined}
          >
            Refresh Metrics
          </Button>
        }
      />

      {/* Zero-PII Privacy Shield Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-xs text-[#166534]">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#16A34A] mt-0.5" />
        <div>
          <span className="font-semibold text-[#15803D]">Zero-PII Privacy Shield Enforced:</span>{' '}
          Super Admin telemetry displays macro-aggregates and organization-level billing metrics.
          End-customer phone numbers, raw conversational transcripts, and audio recordings remain
          strictly protected within tenant silos.
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#B91C1C] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Organizations
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#18181B] mt-3 font-mono">
            {metrics?.organizations.total || 0}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
            <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
              <CheckCircle2 className="h-3 w-3" /> {metrics?.organizations.active || 0} Active
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-[#D97706] font-medium">
              <PauseCircle className="h-3 w-3" /> {metrics?.organizations.paused || 0} Paused
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-[#DC2626] font-medium">
              <XCircle className="h-3 w-3" /> {metrics?.organizations.deactivated || 0} Inactive
            </span>
          </div>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Total Call Dispatches
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center">
              <PhoneCall className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#18181B] mt-3 font-mono">
            {(metrics?.dispatches.total || 0).toLocaleString()}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
            <span className="text-[#16A34A] font-semibold">
              {metrics?.dispatches.successRatePercent || 0}% Success
            </span>
            <span>•</span>
            <span className="text-[#18181B]">{metrics?.dispatches.successful || 0} Conn</span>
            <span>•</span>
            <span className="text-[#DC2626]">{metrics?.dispatches.failed || 0} Fail</span>
          </div>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Aggregate Call Duration
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#18181B] mt-3 font-mono">
            {(metrics?.duration.totalMinutes || 0).toLocaleString()}{' '}
            <span className="text-sm font-normal text-[#71717A]">mins</span>
          </div>
          <div className="mt-2.5 text-[11px] text-[#71717A]">
            ~{((metrics?.duration.totalMinutes || 0) / 60).toFixed(1)} billed hours across platform
          </div>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Platform Receivables
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] flex items-center justify-center">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#18181B] mt-3 font-mono">
            ₹
            {(metrics?.billing.totalOutstandingInr || 0).toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            })}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
            <span className="text-[#16A34A] font-medium">
              ₹
              {(metrics?.billing.totalPaidInr || 0).toLocaleString('en-IN', {
                minimumFractionDigits: 2,
              })}{' '}
              Paid
            </span>
            <span>•</span>
            <span className="text-[#2563EB] font-medium">
              ₹
              {(metrics?.billing.netUnbilledUsageInr || 0).toLocaleString('en-IN', {
                minimumFractionDigits: 2,
              })}{' '}
              Unbilled
            </span>
          </div>
        </Card>
      </div>

      {/* Organization-Wise Telephony & Pricing Breakdown */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#18181B] flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-[#EA580C]" />
              Organization-Wise Telephony &amp; Pricing Breakdown
            </h3>
            <p className="text-xs text-[#71717A] mt-0.5">
              Per-organization billing rate, call volume, duration, subtotal, 18% GST, and
              outstanding receivables.
            </p>
          </div>
          <Link href="/super-admin/billing">
            <Button
              variant="outline"
              size="sm"
              rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
            >
              Manage Invoices
            </Button>
          </Link>
        </div>

        <DataTable
          columns={orgColumns}
          data={metrics?.organizationPricingBreakdown || []}
          rowKey={(org) => org.id}
          emptyState={
            <EmptyState
              compact
              icon={<Building2 className="w-5 h-5" />}
              title="No organization records available"
              description="Provision client organizations to view per-tenant telemetry and receivables."
            />
          }
        />
      </div>

      {/* Dispatches & Telephony Trends */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#EA580C]" />
              Telephony Activity Trends
            </CardTitle>
            <CardDescription>
              Historical call dispatches and usage distribution across all organizations
            </CardDescription>
          </div>
          <div className="w-auto">
            <Tabs
              variant="pills"
              items={trendTabs}
              value={timeframe}
              onChange={setTimeframe}
              ariaLabel="Trend Timeframe"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFAFA] text-[#71717A] border-b border-[#E4E4E7] uppercase font-semibold text-[11px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Total Dispatches</th>
                  <th className="py-3 px-4">Duration (Mins)</th>
                  {timeframe === 'daily' && <th className="py-3 px-4">Usage Amount (₹)</th>}
                  <th className="py-3 px-4 text-right">Intensity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]">
                {timeframe === 'daily' &&
                  (metrics?.trends.daily || []).map((row) => (
                    <tr key={row.date} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3 px-4 font-semibold text-[#18181B]">{row.date}</td>
                      <td className="py-3 px-4 font-mono text-[#18181B] font-semibold">
                        {row.calls} calls
                      </td>
                      <td className="py-3 px-4 font-mono text-[#71717A]">
                        {row.durationMinutes}m
                      </td>
                      <td className="py-3 px-4 font-mono text-[#16A34A] font-semibold">
                        ₹{row.amountInr.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-block h-2 w-28 rounded-full bg-[#F4F4F5] border border-[#E4E4E7] overflow-hidden align-middle">
                          <div
                            className="h-full bg-[#EA580C] rounded-full"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  8,
                                  (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}

                {timeframe === 'weekly' &&
                  (metrics?.trends.weekly || []).map((row) => (
                    <tr key={row.week} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3 px-4 font-semibold text-[#18181B]">{row.week}</td>
                      <td className="py-3 px-4 font-mono text-[#18181B] font-semibold">
                        {row.calls} calls
                      </td>
                      <td className="py-3 px-4 font-mono text-[#71717A]">
                        {row.durationMinutes}m
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-block h-2 w-28 rounded-full bg-[#F4F4F5] border border-[#E4E4E7] overflow-hidden align-middle">
                          <div
                            className="h-full bg-[#EA580C] rounded-full"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  8,
                                  (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}

                {timeframe === 'monthly' &&
                  (metrics?.trends.monthly || []).map((row) => (
                    <tr key={row.month} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3 px-4 font-semibold text-[#18181B]">{row.month}</td>
                      <td className="py-3 px-4 font-mono text-[#18181B] font-semibold">
                        {row.calls} calls
                      </td>
                      <td className="py-3 px-4 font-mono text-[#71717A]">
                        {row.durationMinutes}m
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-block h-2 w-28 rounded-full bg-[#F4F4F5] border border-[#E4E4E7] overflow-hidden align-middle">
                          <div
                            className="h-full bg-[#EA580C] rounded-full"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  8,
                                  (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}

                {((timeframe === 'daily' &&
                  (!metrics?.trends.daily || metrics.trends.daily.length === 0)) ||
                  (timeframe === 'weekly' &&
                    (!metrics?.trends.weekly || metrics.trends.weekly.length === 0)) ||
                  (timeframe === 'monthly' &&
                    (!metrics?.trends.monthly || metrics.trends.monthly.length === 0))) && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#71717A]">
                      No trend activity recorded for this timeframe yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {supportOrg && (
        <SupportPromptConfigModal
          organizationId={supportOrg.id}
          organizationName={supportOrg.name}
          isOpen={true}
          onClose={() => setSupportOrg(null)}
          onSuccess={() => {
            fetchMetrics();
          }}
        />
      )}
    </div>
  );
}
