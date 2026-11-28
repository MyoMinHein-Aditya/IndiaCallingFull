'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  FileText,
  Clock,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  Receipt,
  CreditCard,
  ShieldCheck,
  Download,
  History,
  AlertTriangle,
  Info,
  IndianRupee,
  Headphones,
  ArrowUpRight,
  Wallet,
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
  BillingSkeleton,
  useToast,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';
import { formatEventDate } from '@/lib/utils/dateTime';

interface BillingSummary {
  billingMode: string;
  billingCycle: string;
  telephonyRatePerMin?: number;
  telephonyBillableMinutes?: number;
  callUsageAmountInr?: number;
  supportCategory?: string | null;
  supportChargesInr?: number;
  currentPeriodUsage: number;
  currentPeriodMinutes: number;
  totalBillableMinutes: number;
  totalCalls: number;
  callsProcessed?: number;
  completedCalls: number;
  creditLimit?: number;
  balance?: number;
  outstandingAmount: number;
  totalOutstandingAmount?: number;
  overdueAmount: number;
  nextDueDate: string | null;
  paymentStatus: 'UP_TO_DATE' | 'DUE_SOON' | 'OVERDUE';
  callingSuspended: boolean;
  suspensionReason?: string;
  cycleStart?: string;
  cycleEnd?: string;
  taxBreakdown: Array<{ name: string; rate: string }>;
  totalSpent?: number;
  pendingTranscriptCalls?: number;
  pendingTranscriptBillingInr?: number;
  finalizedCalls?: number;
  finalizedBillingInr?: number;
}

interface PaymentRecord {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  amountInr: number;
  paymentMethod: string;
  paymentReference: string;
  notes?: string;
  createdAt: string;
}

interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  billingCycle: string;
  periodStart: string;
  periodEnd: string;
  totalCalls: number;
  connectedCalls: number;
  billableMinutes: number;
  subtotalInr: number;
  taxInr: number;
  totalAmountInr: number;
  amountPaidInr: number;
  outstandingBalanceInr: number;
  status: string;
  issueDate: string;
  dueDate: string;
}

function formatInr(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function BillingPage() {
  const { toast } = useToast();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatingInvoice, setGeneratingInvoice] = useState(false);

  const fetchBillingData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [billRes, payRes, invRes] = await Promise.all([
        fetch('/api/billing'),
        fetch('/api/billing/payments?limit=5'),
        fetch('/api/billing/invoices'),
      ]);

      if (!billRes.ok) throw new Error('Failed to load billing metrics');
      const billData = await billRes.json();
      setSummary(billData);

      if (payRes.ok) {
        const payData = await payRes.json();
        setPayments(payData.payments || []);
      }

      if (invRes.ok) {
        const invData = await invRes.json();
        setRecentInvoices((invData.invoices || []).slice(0, 10));
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error loading billing data';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBillingData();
  }, [fetchBillingData]);

  const handleGenerateInvoice = async () => {
    try {
      setGeneratingInvoice(true);
      const res = await fetch('/api/billing/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate invoice');

      toast.success(data.message || 'Invoice generated successfully');
      await fetchBillingData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error generating invoice';
      toast.error(msg);
    } finally {
      setGeneratingInvoice(false);
    }
  };

  if (loading && !summary) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        <BillingSkeleton />
      </div>
    );
  }

  const currentUsage = summary?.currentPeriodUsage || 0;
  const callUsageAmount = summary?.callUsageAmountInr ?? currentUsage;
  const supportCharges = summary?.supportChargesInr || 0;
  const billableMinutes = summary?.telephonyBillableMinutes ?? summary?.currentPeriodMinutes ?? 0;
  const creditLimit = summary?.creditLimit ?? 25000;
  const walletBalance = summary?.balance ?? 0;
  const outstanding = summary?.outstandingAmount || 0;
  const creditUtilizationPct = Math.min(
    100,
    Math.round(((currentUsage + outstanding) / Math.max(1, creditLimit)) * 100)
  );
  const ratePerMin = summary?.telephonyRatePerMin ?? 5;

  const isSuspended = Boolean(summary?.callingSuspended);
  const isOverdue = summary?.paymentStatus === 'OVERDUE';
  const isDueSoon = summary?.paymentStatus === 'DUE_SOON';

  const invoiceColumns: DataTableColumn<InvoiceItem>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (inv) => (
        <span className="font-mono font-semibold text-xs text-[#18181B]">
          {inv.invoiceNumber}
        </span>
      ),
    },
    {
      key: 'period',
      header: 'Billing Period',
      render: (inv) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">
          {inv.periodStart ? formatEventDate(inv.periodStart) : 'N/A'} –{' '}
          {inv.periodEnd ? formatEventDate(inv.periodEnd) : 'N/A'}
        </span>
      ),
    },
    {
      key: 'billableMinutes',
      header: 'Minutes',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-medium text-[#18181B]">
          {inv.billableMinutes || 0} min
        </span>
      ),
    },
    {
      key: 'subtotalInr',
      header: 'Subtotal',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs text-[#71717A]">
          {formatInr(inv.subtotalInr)}
        </span>
      ),
    },
    {
      key: 'taxInr',
      header: 'GST (18%)',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs text-[#71717A]">
          {formatInr(inv.taxInr)}
        </span>
      ),
    },
    {
      key: 'totalAmountInr',
      header: 'Total INR',
      align: 'right',
      render: (inv) => (
        <span className="font-mono text-xs font-semibold text-[#18181B]">
          {formatInr(inv.totalAmountInr)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: (inv) => (
        <Badge
          variant={
            inv.status === 'PAID'
              ? 'success'
              : inv.status === 'OVERDUE'
                ? 'error'
                : inv.status === 'PARTIALLY_PAID'
                  ? 'warning'
                  : 'info'
          }
          dot
        >
          {inv.status.replace(/_/g, ' ')}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (inv) => (
        <a
          href={`/api/billing/invoices/${inv.id}/pdf`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EA580C] hover:text-[#C2410C] transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>PDF</span>
        </a>
      ),
    },
  ];

  const paymentColumns: DataTableColumn<PaymentRecord>[] = [
    {
      key: 'createdAt',
      header: 'Payment Date',
      render: (p) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">
          {formatEventDate(p.createdAt)}
        </span>
      ),
    },
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-[#18181B]">
          {p.invoiceNumber || 'N/A'}
        </span>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'Method',
      render: (p) => (
        <span className="text-xs text-[#18181B] font-medium">{p.paymentMethod}</span>
      ),
    },
    {
      key: 'paymentReference',
      header: 'Reference ID',
      render: (p) => (
        <span className="font-mono text-xs text-[#71717A]">{p.paymentReference}</span>
      ),
    },
    {
      key: 'amountInr',
      header: 'Amount (INR)',
      align: 'right',
      render: (p) => (
        <span className="font-mono text-xs font-semibold text-[#18181B]">
          {formatInr(p.amountInr)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      render: () => (
        <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
          Settled
        </Badge>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Billing & Usage"
        subtitle="Usage-based telephony ledger, monthly GST invoices, and verified settlement records."
        badge={
          <Badge variant="orange" dot>
            {summary?.billingMode || 'POSTPAID'}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchBillingData}
              loading={loading}
              leftIcon={!loading ? <RotateCw className="w-3.5 h-3.5" /> : undefined}
            >
              Refresh
            </Button>
            <Link href="/dashboard/billing/usage">
              <Button variant="outline" size="sm" leftIcon={<History className="w-3.5 h-3.5" />}>
                Call-Wise Ledger
              </Button>
            </Link>
            <Link href="/dashboard/billing/invoices">
              <Button variant="primary" size="sm" leftIcon={<Receipt className="w-3.5 h-3.5" />}>
                All Invoices
              </Button>
            </Link>
          </>
        }
      />

      {error && (
        <div className="p-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Prominent Standing / Overdue / Suspension Banner */}
      <div
        className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] ${
          isSuspended || isOverdue
            ? 'bg-[#FEF2F2] border-[#FECACA]'
            : isDueSoon
              ? 'bg-[#FFFBEB] border-[#FDE68A]'
              : 'bg-white border-[#E4E4E7]'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
              isSuspended || isOverdue
                ? 'bg-white text-[#DC2626] border-[#FECACA]'
                : isDueSoon
                  ? 'bg-white text-[#D97706] border-[#FDE68A]'
                  : 'bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]'
            }`}
          >
            {isSuspended || isOverdue ? (
              <AlertCircle className="w-5 h-5" />
            ) : isDueSoon ? (
              <AlertTriangle className="w-5 h-5" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="font-semibold text-sm text-[#18181B] flex flex-wrap items-center gap-2">
              <span>
                {isSuspended
                  ? 'Telephony Trunk Suspended'
                  : isOverdue
                    ? 'Invoice Payment Overdue'
                    : isDueSoon
                      ? 'Payment Due Soon — Calling Trunk Active'
                      : 'Account in Good Standing — Telephony Trunk Active'}
              </span>
              {summary?.nextDueDate && outstanding > 0 && (
                <Badge variant={isOverdue ? 'error' : 'warning'}>
                  Due {formatEventDate(summary.nextDueDate)}
                </Badge>
              )}
            </div>
            <p className="text-xs text-[#71717A] mt-0.5 leading-relaxed">
              {isSuspended
                ? summary?.suspensionReason ||
                  'Outbound voice traffic is suspended pending invoice settlement.'
                : isOverdue
                  ? `You have ${formatInr(summary?.overdueAmount || outstanding)} overdue. Settle open invoices to avoid trunk interruption.`
                  : 'India Calling operates on a verified enterprise billing cycle. Calls connect continuously.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start md:self-auto">
          {outstanding > 0 && (
            <Link href="/dashboard/billing/invoices">
              <Button variant="primary" size="sm" leftIcon={<CreditCard className="w-3.5 h-3.5" />}>
                Settle Invoices
              </Button>
            </Link>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerateInvoice}
            loading={generatingInvoice}
            disabled={currentUsage <= 0}
            leftIcon={!generatingInvoice ? <FileText className="w-3.5 h-3.5 text-[#EA580C]" /> : undefined}
          >
            {generatingInvoice ? 'Generating...' : 'Close Cycle & Invoice Now'}
          </Button>
        </div>
      </div>

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Current Period Usage
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#18181B] mt-3 font-mono tracking-tight">
            {formatInr(currentUsage)}
          </div>
          <div className="text-xs text-[#71717A] mt-1.5 flex items-center justify-between">
            <span>{billableMinutes} billable mins</span>
            <span className="font-mono text-[11px] text-[#18181B]">
              {summary?.completedCalls || 0}/{summary?.callsProcessed ?? summary?.totalCalls ?? 0} calls
            </span>
          </div>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Call &amp; Support Charges
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#18181B] mt-3 font-mono tracking-tight">
            {formatInr(callUsageAmount)}
          </div>
          <div className="text-xs text-[#71717A] mt-1.5 flex items-center justify-between gap-2">
            <span>Rate: ₹{ratePerMin.toFixed(2)}/min</span>
            {supportCharges > 0 ? (
              <Badge variant="orange">+{formatInr(supportCharges)} Support</Badge>
            ) : (
              <span>1:1 CEIL billing</span>
            )}
          </div>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Credit Limit / Balance
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-[#18181B] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#18181B] mt-3 font-mono tracking-tight">
            {formatInr(creditLimit)}
          </div>
          <div className="mt-2 space-y-1.5">
            <div className="w-full h-1.5 rounded-full bg-[#F4F4F5] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  creditUtilizationPct >= 85
                    ? 'bg-[#DC2626]'
                    : creditUtilizationPct >= 60
                      ? 'bg-[#D97706]'
                      : 'bg-[#EA580C]'
                }`}
                style={{ width: `${creditUtilizationPct}%` }}
              />
            </div>
            <div className="text-[11px] text-[#71717A] flex items-center justify-between">
              <span>{creditUtilizationPct}% utilized</span>
              <span className="font-mono">Wallet: {formatInr(walletBalance)}</span>
            </div>
          </div>
        </Card>

        <Card padding="md" hoverable>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Payment Status
            </span>
            <div
              className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                isOverdue || isSuspended
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                  : isDueSoon
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]'
                    : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]'
              }`}
            >
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-2xl font-bold text-[#18181B] font-mono tracking-tight">
              {formatInr(outstanding)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
            <Badge
              variant={
                isOverdue || isSuspended
                  ? 'error'
                  : isDueSoon
                    ? 'warning'
                    : 'success'
              }
              dot
            >
              {(summary?.paymentStatus || 'UP_TO_DATE').replace(/_/g, ' ')}
            </Badge>
            <span className="text-[11px] text-[#71717A] truncate">
              Settled: {formatInr(summary?.finalizedBillingInr || 0)}
            </span>
          </div>
        </Card>
      </div>

      {/* Optional Managed Support Charge Banner */}
      {supportCharges > 0 && (
        <Card className="border-[#FED7AA] bg-[#FFF7ED]/50" padding="md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#FED7AA] text-[#EA580C] flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#18181B] flex flex-wrap items-center gap-2">
                  <span>Managed Support &amp; Configuration Service</span>
                  <Badge variant="orange">Unbilled Service Charge</Badge>
                </div>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Itemized prompt engineering and workspace setup fee will be invoiced with this cycle.
                </p>
              </div>
            </div>
            <div className="sm:text-right shrink-0">
              <div className="text-[11px] text-[#71717A] font-medium">Service Charge</div>
              <div className="text-lg font-bold font-mono text-[#18181B]">
                {formatInr(supportCharges)}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Billing Mode, Pricing Transparency & GST Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2" padding="md">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E4E4E7]">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#18181B]">
                  Billing Mode &amp; Pricing Transparency
                </h2>
                <p className="text-xs text-[#71717A] mt-0.5 leading-relaxed">
                  Customer rate: <strong className="text-[#18181B]">₹{ratePerMin.toFixed(2)}/min</strong> with CEIL rounding (
                  <code className="font-mono text-[11px] bg-[#F4F4F5] px-1.5 py-0.5 rounded text-[#18181B]">
                    MAX(1, CEIL(sec / 60))
                  </code>
                  ). Multi-agent routing carries zero additional multiplier.
                </p>
              </div>
            </div>
            <Badge variant="success" icon={<ShieldCheck className="w-3 h-3" />}>
              1:1 Verified
            </Badge>
          </div>

          <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A]">Billing Mode</div>
              <div className="font-semibold text-[#18181B] mt-0.5">
                {summary?.billingMode || 'POSTPAID'} ({summary?.billingCycle || 'MONTHLY'})
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A]">Statutory GST</div>
              <div className="font-semibold text-[#18181B] mt-0.5">
                {summary?.taxBreakdown?.length
                  ? summary.taxBreakdown.map((t) => `${t.name} ${t.rate}`).join(' + ')
                  : 'CGST 9% + SGST 9% (18%)'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
              <div className="text-[11px] text-[#71717A]">Historical Total</div>
              <div className="font-semibold font-mono text-[#18181B] mt-0.5">
                {formatInr(summary?.totalSpent || 0)}
              </div>
            </div>
          </div>
        </Card>

        <Card padding="md" className="flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#18181B]">
              <Info className="w-4 h-4 text-[#EA580C]" />
              <span>Quick Financial Links</span>
            </div>
            <p className="text-xs text-[#71717A] mt-1">
              Inspect call-level duration logs or download GST-compliant PDF receipts.
            </p>
          </div>

          <div className="mt-4 space-y-2">
            <Link
              href="/dashboard/billing/invoices"
              className="flex items-center justify-between p-3 rounded-xl border border-[#E4E4E7] hover:border-[#EA580C] hover:bg-[#FFF7ED]/50 transition-colors text-xs font-medium text-[#18181B]"
            >
              <span className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[#EA580C]" />
                Tax Invoices &amp; Settlements
              </span>
              <ArrowUpRight className="w-4 h-4 text-[#71717A]" />
            </Link>
            <Link
              href="/dashboard/billing/usage"
              className="flex items-center justify-between p-3 rounded-xl border border-[#E4E4E7] hover:border-[#EA580C] hover:bg-[#FFF7ED]/50 transition-colors text-xs font-medium text-[#18181B]"
            >
              <span className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#EA580C]" />
                Call-Wise Usage Ledger
              </span>
              <ArrowUpRight className="w-4 h-4 text-[#71717A]" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Recent Invoices DataTable */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#18181B]">Recent Tax Invoices</h2>
            <p className="text-xs text-[#71717A]">
              Statutory GST invoices generated for your workspace
            </p>
          </div>
          <Link
            href="/dashboard/billing/invoices"
            className="text-xs font-medium text-[#EA580C] hover:text-[#C2410C] inline-flex items-center gap-1"
          >
            <span>View all invoices</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <DataTable
          columns={invoiceColumns}
          data={recentInvoices}
          rowKey={(inv) => inv.id}
          loading={loading}
          emptyState={
            <EmptyState
              compact
              icon={<Receipt className="w-5 h-5" />}
              title="No invoices generated yet"
              description="Invoices generate at the conclusion of each billing cycle or when you close a cycle manually."
            />
          }
        />
      </div>

      {/* Recent Payments DataTable */}
      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[#18181B]">Recent Payment Settlements</h2>
          <p className="text-xs text-[#71717A]">
            Verified transaction receipts credited to your account
          </p>
        </div>

        <DataTable
          columns={paymentColumns}
          data={payments}
          rowKey={(p) => p.id}
          loading={loading}
          emptyState={
            <EmptyState
              compact
              icon={<CreditCard className="w-5 h-5" />}
              title="No payment settlements recorded"
              description="Verified NEFT, UPI, and card settlements will appear here."
            />
          }
        />
      </div>
    </div>
  );
}
