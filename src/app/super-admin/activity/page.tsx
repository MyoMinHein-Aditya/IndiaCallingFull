'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  PhoneCall,
  Server,
  RefreshCw,
  Building2,
  Bot,
  Megaphone,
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
  ListSkeleton,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';

interface OrgActivityItem {
  organizationId: string;
  organizationName: string;
  slug: string;
  industry: string;
  totalCalls: number;
  completedCalls: number;
  failedCalls: number;
  durationMinutes: number;
  lastActivityAt?: string;
}

interface ActivityData {
  summary: {
    callsToday: number;
    callsLast7Days: number;
    activeCampaigns: number;
    totalAgents: number;
  };
  orgActivity: OrgActivityItem[];
  systemHealth: Array<{
    component: string;
    status: 'OPERATIONAL' | 'DEGRADED' | 'DOWN';
    latencyMs: number;
    description: string;
  }>;
}

export default function SuperAdminActivityPage() {
  const [data, setData] = useState<ActivityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadActivity = useCallback(async () => {
    try {
      setRefreshing(true);
      setError(null);
      const res = await fetch('/api/super-admin/activity');
      if (!res.ok) throw new Error('Failed to load activity telemetry');
      const json = await res.json();
      setData(json);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error fetching activity';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <ListSkeleton count={8} />
      </div>
    );
  }

  const columns: DataTableColumn<OrgActivityItem>[] = [
    {
      key: 'organizationName',
      header: 'Organization',
      render: (org) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#FFF4E8] border border-[#FCD9B6] text-[#E65C00] flex items-center justify-center shrink-0">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="font-semibold text-xs text-[#17150F]">{org.organizationName}</p>
            <p className="text-[11px] text-[#6E6556] font-mono">{org.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'industry',
      header: 'Industry',
      render: (org) => <span className="text-xs text-[#6E6556]">{org.industry}</span>,
    },
    {
      key: 'totalCalls',
      header: 'Total Calls',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs font-semibold text-[#17150F]">
          {org.totalCalls.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'completedCalls',
      header: 'Completed',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs font-semibold text-[#138A4B]">
          {org.completedCalls.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'failedCalls',
      header: 'Failed',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs font-semibold text-[#C62828]">
          {org.failedCalls.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'durationMinutes',
      header: 'Duration (Mins)',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs font-medium text-[#17150F]">
          {org.durationMinutes.toLocaleString()} min
        </span>
      ),
    },
    {
      key: 'lastActivityAt',
      header: 'Last Activity',
      align: 'right',
      render: (org) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap">
          {org.lastActivityAt
            ? new Date(org.lastActivityAt).toLocaleDateString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'No calls yet'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Activity"
        subtitle="Calls and campaigns across every workspace, with the status of the services behind them."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadActivity}
            loading={refreshing}
            leftIcon={!refreshing ? <RefreshCw className="h-3.5 w-3.5 text-[#E65C00]" /> : undefined}
          >
            Refresh Activity
          </Button>
        }
      />

      {error && (
        <div className="rounded-2xl border border-[#F3C9C2] bg-[#FDF1EF] p-4 text-xs text-[#A61F1F] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6E6556]">
              Calls today
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] text-[#6E6556] flex items-center justify-center">
              <PhoneCall className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-[28px] leading-none font-normal tabular-nums text-[#17150F]">
            {data?.summary.callsToday.toLocaleString() || '0'}
          </p>
          <p className="mt-1 text-xs text-[#6E6556]">Initiated since 00:00 IST</p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6E6556]">
              Calls, last 7 days
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] text-[#6E6556] flex items-center justify-center">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-[28px] leading-none font-normal tabular-nums text-[#17150F]">
            {data?.summary.callsLast7Days.toLocaleString() || '0'}
          </p>
          <p className="mt-1 text-xs text-[#6E6556]">Weekly platform volume</p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6E6556]">
              Active campaigns
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] text-[#6E6556] flex items-center justify-center">
              <Megaphone className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-[28px] leading-none font-normal tabular-nums text-[#17150F]">
            {data?.summary.activeCampaigns || '0'}
          </p>
          <p className="mt-1 text-xs text-[#6E6556]">Running across all organizations</p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6E6556]">
              Agents configured
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] text-[#6E6556] flex items-center justify-center">
              <Bot className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-[28px] leading-none font-normal tabular-nums text-[#17150F]">
            {data?.summary.totalAgents || '0'}
          </p>
          <p className="mt-1 text-xs text-[#6E6556]">Configured client agents</p>
        </Card>
      </div>

      {/* System Health Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Server className="h-4 w-4 text-[#E65C00]" />
            Core Platform Component Health
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.systemHealth.map((comp, idx) => (
            <div
              key={idx}
              className="flex items-start justify-between gap-3 p-4 rounded-xl border border-[#E6DFD1] bg-[#F5F1E8]"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-[#17150F]">{comp.component}</span>
                  <Badge
                    variant={
                      comp.status === 'OPERATIONAL'
                        ? 'success'
                        : comp.status === 'DEGRADED'
                          ? 'warning'
                          : 'error'
                    }
                    dot
                  >
                    {comp.status}
                  </Badge>
                </div>
                <p className="text-xs text-[#6E6556]">{comp.description}</p>
              </div>
              <span className="text-xs text-[#17150F] font-mono bg-[#FFFDF8] border border-[#E6DFD1] px-2 py-1 rounded-lg shrink-0">
                {comp.latencyMs}ms
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Tenant Activity Table */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#17150F]">
              Organization Call Volume Distribution
            </h3>
            <p className="text-xs text-[#6E6556]">
              Aggregated dispatch counters per customer tenant (Strict Zero-PII)
            </p>
          </div>
          <Badge variant="success" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
            Zero-PII Privacy Enforced
          </Badge>
        </div>

        <DataTable
          columns={columns}
          data={data?.orgActivity || []}
          rowKey={(org) => org.organizationId}
          emptyState={
            <EmptyState
              compact
              icon={<Activity className="w-5 h-5" />}
              title="No calls yet"
              description="Organization call throughput will appear here once dispatches begin."
            />
          }
        />
      </div>
    </div>
  );
}
