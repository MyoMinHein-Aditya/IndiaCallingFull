'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  RotateCw,
  AlertCircle,
  Clock,
  PhoneCall,
  IndianRupee,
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
      header: 'Date & Time',
      render: (call) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">
          {call.startTime ? formatEventDateTime(call.startTime) : 'Recent'}
        </span>
      ),
    },
    {
      key: 'recipientPhone',
      header: 'Recipient',
      render: (call) => (
        <span className="font-mono text-xs font-semibold text-[#18181B] whitespace-nowrap">
          {call.recipientPhone}
        </span>
      ),
    },
    {
      key: 'agentName',
      header: 'Agent',
      render: (call) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">{call.agentName}</span>
      ),
    },
    {
      key: 'durationSeconds',
      header: 'Call Duration',
      align: 'right',
      render: (call) => (
        <span className="font-mono text-xs text-[#18181B] whitespace-nowrap">
          {call.durationSeconds}s
        </span>
      ),
    },
    {
      key: 'billableMinutes',
      header: 'Billable Mins',
      align: 'right',
      render: (call) => (
        <span className="font-mono text-xs text-[#18181B] whitespace-nowrap">
          {call.billableMinutes} min
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (call) => (
        <Badge variant={call.status === 'COMPLETED' ? 'success' : 'neutral'}>
          {call.status}
        </Badge>
      ),
    },
    {
      key: 'billingStatus',
      header: 'Billing Status',
      render: (call) => (
        <Badge variant={call.billingStatus === 'INVOICED' ? 'info' : 'warning'}>
          {call.billingStatus}
        </Badge>
      ),
    },
    {
      key: 'billableAmountInr',
      header: 'Usage Amount',
      align: 'right',
      render: (call) => (
        <span className="font-mono text-xs font-semibold text-[#18181B] whitespace-nowrap">
          ₹{call.billableAmountInr.toFixed(2)}
        </span>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Telephony & Voice AI Call Usage Ledger"
        subtitle="Call durations, billable minutes, and server-settled usage amounts. Unanswered or failed calls incur ₹0.00."
        breadcrumbs={[
          { label: 'Billing & Usage', href: '/dashboard/billing' },
          { label: 'Call-Wise Usage History' },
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
        <div className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Aggregate KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Total Billable Seconds
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-[#18181B] flex items-center justify-center">
              <PhoneCall className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#18181B] mt-3 font-mono">
            {totalBillableSecs}s
          </div>
          <div className="text-xs text-[#71717A] mt-1">Sum of verified connected voice time</div>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Total Billable Minutes
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#EA580C] mt-3 font-mono">
            {totalBillableMins} min
          </div>
          <div className="text-xs text-[#71717A] mt-1">
            Commercial per-started-minute increments
          </div>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Total Telephony Expenditure
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#16A34A] mt-3 font-mono">
            ₹{totalCost.toFixed(2)}
          </div>
          <div className="text-xs text-[#71717A] mt-1">Pre-tax accumulated usage</div>
        </Card>
      </div>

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
              title="No telephony usage recorded yet"
              description="Call-wise duration and billable charges will appear here once calls connect."
            />
          }
        />
      )}
    </div>
  );
}
