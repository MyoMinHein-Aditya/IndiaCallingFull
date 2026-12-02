'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  RotateCw,
  AlertCircle,
  History,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  DataTable,
  Badge,
  Button,
  EmptyState,
  TableSkeleton,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';
import { formatEventDateTime } from '@/lib/utils/dateTime';

interface CallUsageItem {
  id: string;
  startTime: string | null;
  recipientPhone: string;
  agentName: string;
  durationSeconds: number;
  billableSeconds: number;
  billableMinutes: number;
  billableAmountInr: number;
  status: string;
  billingStatus: string;
  invoiceId?: string;
}

interface UsageResponse {
  totalCalls: number;
  totalSeconds: number;
  totalBillableSeconds: number;
  totalBillableMinutes: number;
  totalExpenditure: number;
  calls: CallUsageItem[];
}

function sentence(value: string) {
  const t = (value || '').replace(/_/g, ' ').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export default function UsageHistoryPage() {
  const [data, setData] = useState<UsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsage = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/billing/usage?limit=100');
      if (!res.ok) throw new Error('Failed to load call usage history');
      const json = await res.json();
      setData(json);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error loading usage';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const totalBillableSecs = data?.totalBillableSeconds || 0;
  const totalBillableMins = data?.totalBillableMinutes || 0;
  const totalCost = data?.totalExpenditure || 0;
  const calls = data?.calls || [];

  const columns: DataTableColumn<CallUsageItem>[] = [
    {
      key: 'startTime',
      header: 'Date',
      render: (call) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap">
          {call.startTime ? formatEventDateTime(call.startTime) : 'Recent'}
        </span>
      ),
    },
    {
      key: 'recipientPhone',
      header: 'Recipient',
      render: (call) => (
        <span className="font-mono text-xs font-semibold text-[#17150F] whitespace-nowrap">
          {call.recipientPhone}
        </span>
      ),
    },
    {
      key: 'agentName',
      header: 'Agent',
      render: (call) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap">{call.agentName}</span>
      ),
    },
    {
      key: 'durationSeconds',
      header: 'Duration',
      align: 'right',
      render: (call) => (
        <span className="font-mono text-xs text-[#17150F] whitespace-nowrap">
          {call.durationSeconds}s
        </span>
      ),
    },
    {
      key: 'billableMinutes',
      header: 'Billable min',
      align: 'right',
      render: (call) => (
        <span className="font-mono text-xs text-[#17150F] whitespace-nowrap">
          {call.billableMinutes} min
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (call) => (
        <Badge variant={call.status === 'COMPLETED' ? 'success' : 'neutral'}>
          {sentence(call.status)}
        </Badge>
      ),
    },
    {
      key: 'billingStatus',
      header: 'Billing',
      render: (call) => (
        <Badge variant={call.billingStatus === 'INVOICED' ? 'info' : 'warning'}>
          {sentence(call.billingStatus)}
        </Badge>
      ),
    },
    {
      key: 'billableAmountInr',
      header: 'Charge',
      align: 'right',
      render: (call) => (
        <span className="font-mono text-xs font-semibold text-[#17150F] whitespace-nowrap">
          ₹{call.billableAmountInr.toFixed(2)}
        </span>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Usage by call"
        subtitle="Duration, billable minutes and charge for each call. Unanswered and failed calls are not charged."
        breadcrumbs={[
          { label: 'Billing', href: '/dashboard/billing' },
          { label: 'Usage by call' },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchUsage}
            loading={loading}
            leftIcon={!loading ? <RotateCw className="w-3.5 h-3.5" /> : undefined}
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-sm flex items-center gap-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section aria-label="Usage totals" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Billable time', value: `${totalBillableSecs.toLocaleString('en-IN')} s`, hint: 'Connected talk time across the calls below.' },
          { label: 'Billable minutes', value: `${totalBillableMins.toLocaleString('en-IN')} min`, hint: 'Each call rounds up to whole started minutes.' },
          { label: 'Usage before GST', value: `₹${totalCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, hint: 'GST is added on the invoice.' },
        ].map((m) => (
          <Card key={m.label} padding="md">
            <p className="text-xs font-medium text-[#6E6556]">{m.label}</p>
            <p className="mt-2 font-display text-[28px] leading-none text-[#17150F] tabular-nums">{m.value}</p>
            <p className="mt-2 text-xs text-[#6E6556]">{m.hint}</p>
          </Card>
        ))}
      </section>

      {/* Detailed Call Table */}
      {loading && calls.length === 0 ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <DataTable
          columns={columns}
          data={calls}
          rowKey={(call) => call.id}
          loading={loading}
          emptyState={
            <EmptyState
              icon={<History className="w-5 h-5" />}
              title="No calls billed yet"
              description="Each connected call will be listed here with its duration and charge."
            />
          }
        />
      )}
    </div>
  );
}
