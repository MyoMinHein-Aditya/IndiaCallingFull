'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  TrendingUp,
  Clock,
  IndianRupee,
  PieChart,
  BarChart3,
  RefreshCw,
  Percent,
  Layers,
  ShieldCheck,
  AlertCircle,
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
  EmptyState,
  ChartSkeleton,
  TableSkeleton,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';

interface IndustryItem {
  industry: string;
  calls: number;
  minutes: number;
}

interface AnalyticsData {
  telephony: {
    totalDurationMinutes: number;
    avgDurationSeconds: number;
    totalBillableMinutes: number;
    costVsRevenue: {
      totalCostInr: number;
      totalBilledInr: number;
      grossMarginInr: number;
      grossMarginPercent: number;
    };
  };
  hourlyDistribution: Array<{ hour: number; calls: number }>;
  industryBreakdown: IndustryItem[];
}

export default function SuperAdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    try {
      setRefreshing(true);
      setError(null);
      const res = await fetch('/api/super-admin/analytics');
      if (!res.ok) throw new Error('Failed to load usage analytics');
      const json = await res.json();
      setData(json);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error fetching analytics';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <ChartSkeleton />
        <TableSkeleton rows={5} cols={5} />
      </div>
    );
  }

  const maxHourlyCalls = Math.max(...(data?.hourlyDistribution.map((h) => h.calls) || [1]), 1);

  const industryColumns: DataTableColumn<IndustryItem>[] = [
    {
      key: 'industry',
      header: 'Industry Vertical',
      render: (ind) => <span className="font-semibold text-xs text-[#18181B]">{ind.industry}</span>,
    },
    {
      key: 'calls',
      header: 'Total Calls',
      align: 'right',
      render: (ind) => (
        <span className="font-mono text-xs font-medium text-[#18181B]">
          {ind.calls.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'minutes',
      header: 'Duration (Minutes)',
      align: 'right',
      render: (ind) => (
        <span className="font-mono text-xs font-semibold text-[#EA580C]">
          {ind.minutes.toLocaleString()} min
        </span>
      ),
    },
    {
      key: 'avg',
      header: 'Avg Call Duration',
      align: 'right',
      render: (ind) => (
        <span className="font-mono text-xs text-[#71717A]">
          {ind.calls > 0 ? Math.round((ind.minutes * 60) / ind.calls) : 0}s
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Platform Usage Analytics"
        subtitle="Aggregated telephony metrics, gross margin breakdown, and platform traffic distributions."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadAnalytics}
            loading={refreshing}
            leftIcon={!refreshing ? <RefreshCw className="h-3.5 w-3.5 text-[#EA580C]" /> : undefined}
          >
            Refresh Analytics
          </Button>
        }
      />

      {error && (
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#B91C1C] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Financial & Unit Economics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Total Revenue
            </span>
            <div className="h-8 w-8 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono text-[#18181B]">
            ₹
            {data?.telephony.costVsRevenue.totalBilledInr.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Gross customer billings</p>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Telephony Cost
            </span>
            <div className="h-8 w-8 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono text-[#18181B]">
            ₹
            {data?.telephony.costVsRevenue.totalCostInr.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Underlying provider costs</p>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Gross Margin
            </span>
            <div className="h-8 w-8 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono text-[#EA580C]">
            ₹
            {data?.telephony.costVsRevenue.grossMarginInr.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Platform operational margin</p>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Margin Percentage
            </span>
            <div className="h-8 w-8 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] flex items-center justify-center">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold font-mono text-[#D97706]">
            {data?.telephony.costVsRevenue.grossMarginPercent || 0}%
          </p>
          <p className="mt-1 text-xs text-[#71717A]">Effective margin rate</p>
        </Card>
      </div>

      {/* Hourly Traffic Distribution */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <BarChart3 className="h-4 w-4 text-[#EA580C]" />
              24-Hour Call Traffic Distribution (IST)
            </CardTitle>
            <CardDescription>
              Aggregate dispatch volume distributed by hour of the day
            </CardDescription>
          </div>
          <Badge variant="neutral" icon={<Clock className="h-3 w-3 text-[#EA580C]" />}>
            09:00 - 21:00 Compliant Window
          </Badge>
        </CardHeader>

        <CardContent>
          <div className="h-44 flex items-end gap-1.5 sm:gap-2 pt-6">
            {data?.hourlyDistribution.map((item) => {
              const pct = Math.round((item.calls / maxHourlyCalls) * 100);
              return (
                <div
                  key={item.hour}
                  className="flex-1 flex flex-col items-center gap-2 group relative"
                >
                  <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity bg-[#18181B] text-white text-[10px] py-0.5 px-1.5 rounded pointer-events-none whitespace-nowrap z-10 shadow-md">
                    {item.hour.toString().padStart(2, '0')}:00 — {item.calls} calls
                  </div>
                  <div className="w-full bg-[#F4F4F5] rounded-t h-32 flex items-end overflow-hidden border-b border-[#E4E4E7]">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full transition-all duration-500 rounded-t ${
                        item.hour >= 9 && item.hour < 21 ? 'bg-[#EA580C]' : 'bg-[#A1A1AA]'
                      }`}
                    />
                  </div>
                  <span className="text-[10px] text-[#71717A] font-mono">
                    {item.hour % 3 === 0 ? item.hour.toString().padStart(2, '0') : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Industry Breakdown Table */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#18181B] flex items-center gap-2">
              <PieChart className="h-4 w-4 text-[#16A34A]" />
              Volume by Customer Industry Sector
            </h3>
            <p className="text-xs text-[#71717A]">
              Calls and billable duration segmented across customer verticals
            </p>
          </div>
          <Badge variant="success" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
            Zero-PII Privacy Enforced
          </Badge>
        </div>

        <DataTable
          columns={industryColumns}
          data={data?.industryBreakdown || []}
          rowKey={(ind, idx) => `${ind.industry}-${idx}`}
          emptyState={
            <EmptyState
              compact
              icon={<PieChart className="w-5 h-5" />}
              title="No industry vertical data recorded yet"
              description="Sector-level call volume metrics will appear here once calls complete."
            />
          }
        />
      </div>
    </div>
  );
}
