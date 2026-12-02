'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  FileText,
  RotateCw,
  AlertCircle,
  Receipt,
  CreditCard,
  ShieldCheck,
  Download,
  History,
  AlertTriangle,
  Info,
  ArrowUpRight,
  Wallet,
  Landmark,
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
import { useAuth } from '@/components/auth/AuthProvider';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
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
  inProgressCalls?: number;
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

interface WalletTransaction {
  id: string;
  type: string;
  amountInr: number;
  balanceAfterInr: number;
  reference_id?: string;
  description?: string;
  created_at: string;
}

function formatInr(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function sentence(value: string) {
  const t = (value || '').replace(/_/g, ' ').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function invoiceVariant(status: string): 'success' | 'error' | 'warning' | 'info' {
  if (status === 'PAID') return 'success';
  if (status === 'OVERDUE') return 'error';
  if (status === 'PARTIALLY_PAID') return 'warning';
  return 'info';
}

function Metric({
  label,
  value,
  hint,
  children,
}: {
  label: string;
  value: string;
  hint?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Card padding="md">
      <p className="text-xs font-medium text-[#6E6556]">{label}</p>
      <p className="mt-2 font-display text-[28px] leading-none text-[#17150F] tabular-nums">{value}</p>
      {hint && <div className="mt-2 text-xs text-[#6E6556] leading-relaxed">{hint}</div>}
      {children}
    </Card>
  );
}

export default function BillingPage() {
  const { toast } = useToast();
  const { organization, membership } = useAuth();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<InvoiceItem[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatingInvoice, setGeneratingInvoice] = useState(false);

  const canManageBilling = membership
    ? rolePolicy.hasPermission(membership.role, PERMISSIONS.BILLING_MANAGE, membership.permissions || [])
    : false;

  const fetchBillingData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [billRes, payRes, invRes, txRes] = await Promise.all([
        fetch('/api/billing'),
        fetch('/api/billing/payments?limit=5'),
        fetch('/api/billing/invoices'),
        fetch('/api/billing/transactions?limit=10'),
      ]);

      if (!billRes.ok) {
        const body = await billRes.json().catch(() => ({}));
        throw new Error(body.error || 'Billing details could not be loaded.');
      }
      const billData = await billRes.json();
      setSummary(billData);

      if (payRes.ok) {
        const payData = await payRes.json();
        setPayments(payData.payments || []);
      }

      if (invRes.ok) {
        const invData = await invRes.json();
        setRecentInvoices((invData.invoices || []).slice(0, 5));
      }

      if (txRes.ok) {
        const txData = await txRes.json();
        setTransactions(txData.transactions || []);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Billing details could not be loaded.';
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
      if (!res.ok) throw new Error(data.error || 'The invoice could not be generated.');

      toast.success(data.message || 'Invoice generated');
      await fetchBillingData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'The invoice could not be generated.';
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

  const isPrepaid = (summary?.billingMode || '').toUpperCase() === 'PREPAID';
  const currentUsage = summary?.currentPeriodUsage || 0;
  const callUsageAmount = summary?.callUsageAmountInr ?? currentUsage;
  const supportCharges = summary?.supportChargesInr || 0;
  const billableMinutes = summary?.telephonyBillableMinutes ?? summary?.currentPeriodMinutes ?? 0;
  const creditLimit = summary?.creditLimit ?? 0;
  const walletBalance = summary?.balance ?? 0;
  const reservedBalance = organization?.reservedBalanceInr ?? 0;
  const outstanding = summary?.outstandingAmount || 0;
  const creditUtilizationPct =
    creditLimit > 0 ? Math.min(100, Math.round(((currentUsage + outstanding) / creditLimit) * 100)) : 0;
  const ratePerMin = summary?.telephonyRatePerMin ?? 0;

  const isSuspended = Boolean(summary?.callingSuspended);
  const isOverdue = summary?.paymentStatus === 'OVERDUE';
  const isDueSoon = summary?.paymentStatus === 'DUE_SOON';

  const invoiceColumns: DataTableColumn<InvoiceItem>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice',
      render: (inv) => <span className="font-mono text-xs text-[#17150F]">{inv.invoiceNumber}</span>,
    },
    {
      key: 'period',
      header: 'Period',
      render: (inv) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap">
          {inv.periodStart ? formatEventDate(inv.periodStart) : 'Not set'} to{' '}
          {inv.periodEnd ? formatEventDate(inv.periodEnd) : 'Not set'}
        </span>
      ),
    },
    {
      key: 'billableMinutes',
      header: 'Minutes',
      align: 'right',
      render: (inv) => <span className="text-xs tabular-nums text-[#17150F]">{inv.billableMinutes || 0}</span>,
    },
    {
      key: 'totalAmountInr',
      header: 'Total incl. GST',
      align: 'right',
      render: (inv) => (
        <span className="text-xs font-medium tabular-nums text-[#17150F]">{formatInr(inv.totalAmountInr)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => (
        <Badge variant={invoiceVariant(inv.status)} dot>
          {sentence(inv.status)}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: <span className="sr-only">Download</span>,
      align: 'right',
      render: (inv) => (
        <a
          href={`/api/billing/invoices/${inv.id}/pdf`}
          target="_blank"
          rel="noreferrer"
          aria-label={`Download invoice ${inv.invoiceNumber} as PDF`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E65C00] hover:text-[#C24D00] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          PDF
        </a>
      ),
    },
  ];

  const paymentColumns: DataTableColumn<PaymentRecord>[] = [
    {
      key: 'createdAt',
      header: 'Date',
      render: (p) => <span className="text-xs text-[#6E6556] whitespace-nowrap">{formatEventDate(p.createdAt)}</span>,
    },
    {
      key: 'invoiceNumber',
      header: 'Invoice',
      render: (p) => <span className="font-mono text-xs text-[#17150F]">{p.invoiceNumber || 'Not linked'}</span>,
    },
    {
      key: 'paymentMethod',
      header: 'Method',
      render: (p) => <span className="text-xs text-[#17150F]">{p.paymentMethod}</span>,
    },
    {
      key: 'paymentReference',
      header: 'Reference',
      render: (p) => <span className="font-mono text-xs text-[#6E6556]">{p.paymentReference}</span>,
    },
    {
      key: 'amountInr',
      header: 'Amount',
      align: 'right',
      render: (p) => (
        <span className="text-xs font-medium tabular-nums text-[#17150F]">{formatInr(p.amountInr)}</span>
      ),
    },
  ];

  const txColumns: DataTableColumn<WalletTransaction>[] = [
    {
      key: 'created_at',
      header: 'Date',
      render: (t) => <span className="text-xs text-[#6E6556] whitespace-nowrap">{formatEventDate(t.created_at)}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      render: (t) => <Badge variant={t.amountInr >= 0 ? 'success' : 'neutral'}>{sentence(t.type)}</Badge>,
    },
    {
      key: 'description',
      header: 'Description',
      render: (t) => <span className="text-xs text-[#17150F] line-clamp-2 min-w-[180px]">{t.description || 'No description'}</span>,
    },
    {
      key: 'amountInr',
      header: 'Amount',
      align: 'right',
      render: (t) => (
        <span className={`text-xs font-medium tabular-nums ${t.amountInr >= 0 ? 'text-[#138A4B]' : 'text-[#17150F]'}`}>
          {t.amountInr >= 0 ? '+' : ''}
          {formatInr(t.amountInr)}
        </span>
      ),
    },
    {
      key: 'balanceAfterInr',
      header: 'Balance after',
      align: 'right',
      render: (t) => <span className="text-xs tabular-nums text-[#6E6556]">{formatInr(t.balanceAfterInr)}</span>,
    },
  ];

  const standingTitle = isSuspended
    ? 'Calling is suspended'
    : isOverdue
      ? 'A payment is overdue'
      : isDueSoon
        ? 'A payment is due soon'
        : 'Account in good standing';
  const standingText = isSuspended
    ? summary?.suspensionReason || 'Outbound calls are paused until open invoices are settled.'
    : isOverdue
      ? `${formatInr(summary?.overdueAmount || outstanding)} is overdue. Settle open invoices to keep calling active.`
      : isDueSoon
        ? `${formatInr(outstanding)} is due${summary?.nextDueDate ? ` on ${formatEventDate(summary.nextDueDate)}` : ''}. Calling stays active.`
        : 'Calls connect normally. Usage is billed per minute and invoiced at the end of each cycle.';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8">
      <PageHeader
        title="Billing"
        subtitle="Your balance, usage this cycle, invoices and payments. All amounts are in Indian rupees."
        badge={
          <Badge variant="neutral">
            {isPrepaid ? 'Prepaid' : 'Postpaid'}, {sentence(summary?.billingCycle || 'MONTHLY')}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchBillingData}
              loading={loading}
              leftIcon={!loading ? <RotateCw className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
            >
              Refresh
            </Button>
            <Link href="/dashboard/billing/usage">
              <Button variant="outline" size="sm" leftIcon={<History className="w-3.5 h-3.5" aria-hidden="true" />}>
                Usage by call
              </Button>
            </Link>
            <Link href="/dashboard/billing/invoices">
              <Button variant="primary" size="sm" leftIcon={<Receipt className="w-3.5 h-3.5" aria-hidden="true" />}>
                Invoices
              </Button>
            </Link>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-[#F3C9C2] bg-[#FDF1EF] text-[#A61F1F] text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Standing */}
      <section
        aria-label="Account standing"
        className={`p-4 sm:p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          isSuspended || isOverdue
            ? 'bg-[#FDF1EF] border-[#F3C9C2]'
            : isDueSoon
              ? 'bg-[#FFF7E6] border-[#F2D9A6]'
              : 'bg-[#FFFDF8] border-[#E6DFD1]'
        }`}
      >
        <div className="flex items-start gap-3">
          {isSuspended || isOverdue ? (
            <AlertCircle className="w-5 h-5 text-[#C62828] shrink-0 mt-0.5" aria-hidden="true" />
          ) : isDueSoon ? (
            <AlertTriangle className="w-5 h-5 text-[#B26A00] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-[#138A4B] shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div>
            <h2 className="text-sm font-semibold text-[#17150F]">{standingTitle}</h2>
            <p className="text-sm text-[#6E6556] mt-0.5 leading-relaxed">{standingText}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {outstanding > 0 && (
            <Link href="/dashboard/billing/invoices">
              <Button variant="primary" size="sm" leftIcon={<CreditCard className="w-3.5 h-3.5" aria-hidden="true" />}>
                View open invoices
              </Button>
            </Link>
          )}
          {canManageBilling && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleGenerateInvoice}
              loading={generatingInvoice}
              disabled={currentUsage <= 0}
              title={currentUsage <= 0 ? 'There is no unbilled usage to invoice' : undefined}
              leftIcon={!generatingInvoice ? <FileText className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
            >
              {generatingInvoice ? 'Generating...' : 'Invoice usage now'}
            </Button>
          )}
        </div>
      </section>

      {/* Key numbers */}
      <section aria-label="Key billing numbers" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Metric
          label="Wallet balance"
          value={formatInr(walletBalance)}
          hint={
            reservedBalance > 0 ? (
              <span>
                <span className="tabular-nums">{formatInr(reservedBalance)}</span> reserved,{' '}
                <span className="tabular-nums">{formatInr(Math.max(0, walletBalance - reservedBalance))}</span> available
              </span>
            ) : isPrepaid ? (
              'Calls draw from this balance.'
            ) : (
              'Credit held on account.'
            )
          }
        />
        <Metric
          label="Usage this cycle"
          value={formatInr(currentUsage)}
          hint={
            <span className="tabular-nums">
              {billableMinutes} billable min across {summary?.completedCalls || 0} completed of{' '}
              {summary?.callsProcessed ?? summary?.totalCalls ?? 0} calls
            </span>
          }
        />
        <Metric
          label="Outstanding"
          value={formatInr(outstanding)}
          hint={
            summary?.nextDueDate && outstanding > 0
              ? `Next due ${formatEventDate(summary.nextDueDate)}`
              : 'Nothing due right now.'
          }
        />
        <Metric
          label={isPrepaid ? 'Lifetime spend' : 'Credit limit'}
          value={formatInr(isPrepaid ? summary?.totalSpent || 0 : creditLimit)}
        >
          {!isPrepaid && creditLimit > 0 && (
            <div className="mt-3 space-y-1.5">
              <div
                className="w-full h-1.5 rounded-full bg-[#EDE6D8] overflow-hidden"
                role="progressbar"
                aria-valuenow={creditUtilizationPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Credit used"
              >
                <div
                  className={`h-full rounded-full motion-safe:transition-[width] duration-300 ease-calm ${
                    creditUtilizationPct >= 85 ? 'bg-[#C62828]' : creditUtilizationPct >= 60 ? 'bg-[#B26A00]' : 'bg-[#17150F]'
                  }`}
                  style={{ width: `${creditUtilizationPct}%` }}
                />
              </div>
              <p className="text-xs text-[#6E6556] tabular-nums">{creditUtilizationPct}% used, including unbilled usage</p>
            </div>
          )}
        </Metric>
      </section>

      {/* Breakdown + add funds */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-3">
          <CardHeader>
            <div>
              <CardTitle>This cycle, itemised</CardTitle>
              <CardDescription>
                {summary?.cycleStart && summary?.cycleEnd
                  ? `${formatEventDate(summary.cycleStart)} to ${formatEventDate(summary.cycleEnd)}. Not yet invoiced.`
                  : 'Usage that has not been invoiced yet.'}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-[#E6DFD1] text-sm">
              <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0">
                <dt className="text-[#6E6556]">
                  Calls{' '}
                  <span className="tabular-nums">
                    ({billableMinutes} min at {formatInr(ratePerMin)}/min)
                  </span>
                </dt>
                <dd className="tabular-nums text-[#17150F]">{formatInr(callUsageAmount)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-[#6E6556]">Managed support and setup</dt>
                <dd className="tabular-nums text-[#17150F]">{formatInr(supportCharges)}</dd>
              </div>
              {(summary?.pendingTranscriptCalls || 0) > 0 && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-[#6E6556]">
                    Calls still being reconciled{' '}
                    <span className="tabular-nums">({summary?.pendingTranscriptCalls})</span>
                  </dt>
                  <dd className="tabular-nums text-[#6E6556]">about {formatInr(summary?.pendingTranscriptBillingInr || 0)}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="font-medium text-[#17150F]">Subtotal before GST</dt>
                <dd className="font-medium tabular-nums text-[#17150F]">{formatInr(currentUsage)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-[#6E6556] leading-relaxed">
              Each call is billed per started minute, at least one minute per connected call. GST is added on the
              invoice (
              {summary?.taxBreakdown?.length
                ? summary.taxBreakdown.map((t) => `${t.name} ${t.rate}`).join(' + ')
                : 'CGST 9% + SGST 9%'}
              ).
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
                {isPrepaid ? 'Add funds' : 'Paying your invoices'}
              </CardTitle>
              <CardDescription>Online payment isn&apos;t connected yet. Contact IndiaCalling to add credit.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#6E6556] leading-relaxed">
            <p>
              There is no card or UPI checkout in IndiaCalling today, and nothing on this page will charge you.
              {isPrepaid
                ? ' To top up your wallet:'
                : ' To settle an invoice:'}
            </p>
            <ol className="list-decimal pl-5 space-y-1.5">
              {isPrepaid ? (
                <>
                  <li>Contact your IndiaCalling account manager with the amount you want to add.</li>
                  <li>Pay by bank transfer (NEFT, RTGS or UPI) using the details they share.</li>
                  <li>The IndiaCalling team confirms the transfer and credits your wallet. The credit appears under wallet transactions below.</li>
                </>
              ) : (
                <>
                  <li>Download the invoice PDF from the invoices page.</li>
                  <li>Pay by bank transfer (NEFT, RTGS or UPI) and send the UTR number to IndiaCalling.</li>
                  <li>The IndiaCalling team confirms the payment and marks the invoice paid. It then appears under payments below.</li>
                </>
              )}
            </ol>
            <div className="flex items-start gap-2 pt-1 text-xs">
              <Landmark className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#A3998A]" aria-hidden="true" />
              <span>Questions about billing? Your account manager can share bank details and statements.</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent invoices */}
      <section className="space-y-3" aria-labelledby="recent-invoices-heading">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="recent-invoices-heading" className="font-display text-xl text-[#17150F]">
              Recent invoices
            </h2>
            <p className="text-xs text-[#6E6556] mt-0.5">GST tax invoices issued to this workspace.</p>
          </div>
          <Link
            href="/dashboard/billing/invoices"
            className="text-xs font-medium text-[#E65C00] hover:text-[#C24D00] inline-flex items-center gap-1 shrink-0"
          >
            All invoices
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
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
              icon={<Receipt className="w-5 h-5" aria-hidden="true" />}
              title="No invoices yet"
              description="An invoice is issued when a billing cycle closes, or when usage is invoiced early."
            />
          }
        />
      </section>

      {/* Wallet transactions */}
      <section className="space-y-3" aria-labelledby="wallet-tx-heading">
        <div>
          <h2 id="wallet-tx-heading" className="font-display text-xl text-[#17150F]">
            Wallet transactions
          </h2>
          <p className="text-xs text-[#6E6556] mt-0.5">Credits and call charges against your wallet, newest first.</p>
        </div>
        <DataTable
          columns={txColumns}
          data={transactions}
          rowKey={(t) => t.id}
          loading={loading}
          emptyState={
            <EmptyState
              compact
              icon={<Wallet className="w-5 h-5" aria-hidden="true" />}
              title="No wallet activity yet"
              description="Credits from the IndiaCalling team and per-call charges will be listed here."
            />
          }
        />
      </section>

      {/* Payments */}
      <section className="space-y-3" aria-labelledby="payments-heading">
        <div>
          <h2 id="payments-heading" className="font-display text-xl text-[#17150F]">
            Payments
          </h2>
          <p className="text-xs text-[#6E6556] mt-0.5">Payments recorded against your invoices.</p>
        </div>
        <DataTable
          columns={paymentColumns}
          data={payments}
          rowKey={(p) => p.id}
          loading={loading}
          emptyState={
            <EmptyState
              compact
              icon={<Info className="w-5 h-5" aria-hidden="true" />}
              title="No payments recorded"
              description="Bank transfers recorded against an invoice will appear here."
            />
          }
        />
      </section>
    </div>
  );
}
