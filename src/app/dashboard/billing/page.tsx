'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  Clock,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  Receipt,
  PhoneCall,
  Calendar,
  CreditCard,
  ShieldCheck,
  TrendingUp,
  ArrowRight,
  Download,
  History,
  AlertTriangle,
} from 'lucide-react';

interface BillingSummary {
  billingMode: string;
  billingCycle: string;
  currentPeriodUsage: number;
  currentPeriodMinutes: number;
  totalBillableMinutes: number;
  totalCalls: number;
  completedCalls: number;
  outstandingAmount: number;
  overdueAmount: number;
  nextDueDate: string | null;
  paymentStatus: 'UP_TO_DATE' | 'DUE_SOON' | 'OVERDUE';
  callingSuspended: boolean;
  suspensionReason?: string;
  cycleStart?: string;
  cycleEnd?: string;
  taxBreakdown: Array<{ name: string; rate: string }>;
  totalSpent?: number;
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
  paidAt?: string;
}

export default function BillingPage() {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatingInvoice, setGeneratingInvoice] = useState(false);
  const [invoiceMsg, setInvoiceMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchBillingData = async () => {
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
        setRecentInvoices((invData.invoices || []).slice(0, 5));
      }
    } catch (err: any) {
      setError(err.message || 'Error loading billing data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBillingData();
  }, []);

  const handleGenerateInvoice = async () => {
    try {
      setGeneratingInvoice(true);
      setInvoiceMsg(null);
      const res = await fetch('/api/billing/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate invoice');

      setInvoiceMsg({
        text: data.message || 'Invoice generated successfully',
        type: data.generated ? 'success' : 'error',
      });
      fetchBillingData();
    } catch (err: any) {
      setInvoiceMsg({ text: err.message || 'Error generating invoice', type: 'error' });
    } finally {
      setGeneratingInvoice(false);
    }
  };

  const currentUsage = summary?.currentPeriodUsage || 0;
  const outstanding = summary?.outstandingAmount || 0;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">Postpaid Usage & Billing</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold tracking-wide">
              PAY-AS-YOU-GO
            </span>
          </div>
          <p className="text-sm text-stone-500 mt-1">
            Usage-based postpaid model. Actual usage accumulates in your unbilled ledger and is invoiced at cycle close.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchBillingData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EBE6DC] bg-[#FAF7F2] text-stone-700 hover:text-stone-900 hover:bg-stone-100 text-xs font-medium transition-colors"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/dashboard/billing/usage"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#EBE6DC] bg-[#FAF7F2] hover:bg-stone-100 text-stone-900 text-xs font-semibold transition-colors"
          >
            <History className="w-4 h-4 text-stone-500" />
            Call-Wise Usage
          </Link>
          <Link
            href="/dashboard/billing/invoices"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-stone-900 text-xs font-semibold transition-colors"
          >
            <Receipt className="w-4 h-4" />
            Invoices & Receipts
          </Link>
        </div>
      </div>

      {invoiceMsg && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center justify-between ${
            invoiceMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          }`}
        >
          <span>{invoiceMsg.text}</span>
          <button onClick={() => setInvoiceMsg(null)} className="text-xs underline hover:no-underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl border bg-rose-500/10 border-rose-500/30 text-rose-300 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Postpaid Calling Access Status Banner */}
      <div
        className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          summary?.callingSuspended
            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            : summary?.paymentStatus === 'DUE_SOON'
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-200'
        }`}
      >
        <div className="flex items-start gap-3">
          {summary?.callingSuspended ? (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          ) : summary?.paymentStatus === 'DUE_SOON' ? (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-semibold text-sm text-stone-900 flex items-center gap-2">
              {summary?.callingSuspended
                ? 'Calling Access Suspended'
                : summary?.paymentStatus === 'DUE_SOON'
                ? 'Payment Due Soon — Calling Access Active'
                : 'Calling Access Active — Postpaid Unlimited'}
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              {summary?.callingSuspended
                ? summary?.suspensionReason || 'Outbound calling is suspended due to an overdue invoice.'
                : 'Zero prepaid balance or recharge required. ₹0 wallet balance never blocks a call.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleGenerateInvoice}
            disabled={generatingInvoice || currentUsage <= 0}
            className="px-3.5 py-1.5 rounded-lg border border-zinc-700 bg-stone-100 hover:bg-zinc-700 disabled:opacity-50 text-xs font-semibold text-stone-900 transition-colors flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-stone-700" />
            {generatingInvoice ? 'Generating...' : 'Close Cycle & Invoice Now'}
          </button>
        </div>
      </div>

      {/* Primary KPI Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Current Period Usage */}
        <div className="p-5 rounded-xl border border-[#EBE6DC] bg-[#FAF7F2]/60 relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Current Period Usage</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-stone-900 mt-2">
            ₹{currentUsage.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-stone-500 mt-1 flex items-center gap-1">
            <span>{summary?.currentPeriodMinutes || 0} billable minutes accumulated</span>
          </div>
        </div>

        {/* Total Outstanding Amount */}
        <div className="p-5 rounded-xl border border-[#EBE6DC] bg-[#FAF7F2]/60">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Total Outstanding Amount</span>
            <CreditCard className={`w-4 h-4 ${outstanding > 0 ? 'text-amber-400' : 'text-emerald-400'}`} />
          </div>
          <div className={`text-2xl font-bold mt-2 ${outstanding > 0 ? 'text-amber-400' : 'text-stone-900'}`}>
            ₹{outstanding.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-stone-500 mt-1">
            {outstanding > 0 ? (
              <span className="text-amber-400/80">Pending invoice settlement</span>
            ) : (
              <span className="text-emerald-400/80">All invoices settled</span>
            )}
          </div>
        </div>

        {/* Payment Due Date & Status */}
        <div className="p-5 rounded-xl border border-[#EBE6DC] bg-[#FAF7F2]/60">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Payment Due Date</span>
            <Calendar className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-lg font-semibold text-stone-900 mt-2">
            {summary?.nextDueDate
              ? new Date(summary.nextDueDate).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : 'No Pending Invoices'}
          </div>
          <div className="text-xs mt-1">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide ${
                summary?.paymentStatus === 'OVERDUE'
                  ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                  : summary?.paymentStatus === 'DUE_SOON'
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              }`}
            >
              {summary?.paymentStatus === 'OVERDUE'
                ? 'OVERDUE'
                : summary?.paymentStatus === 'DUE_SOON'
                ? 'DUE SOON'
                : 'ACCOUNT IN GOOD STANDING'}
            </span>
          </div>
        </div>

        {/* Billing Cycle & Tax Info */}
        <div className="p-5 rounded-xl border border-[#EBE6DC] bg-[#FAF7F2]/60">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Billing Cycle</span>
            <Clock className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-lg font-semibold text-stone-900 mt-2">
            {summary?.billingCycle || 'MONTHLY'}
          </div>
          <div className="text-xs text-stone-500 mt-1">
            Taxes: CGST (9%) + SGST (9%) on invoices
          </div>
        </div>
      </div>

      {/* Lifetime Usage Statistics */}
      <div className="p-6 rounded-2xl border border-[#EBE6DC] bg-[#FAF7F2]/40">
        <h2 className="text-sm font-semibold text-zinc-200 mb-4 flex items-center gap-2">
          <PhoneCall className="w-4 h-4 text-stone-500" />
          Platform Lifetime Voice Usage
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
            <div className="text-xs text-stone-500">Total Calls Dispatched</div>
            <div className="text-xl font-bold text-stone-900 mt-1">{summary?.totalCalls || 0}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
            <div className="text-xs text-stone-500">Connected Conversations</div>
            <div className="text-xl font-bold text-stone-900 mt-1">{summary?.completedCalls || 0}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
            <div className="text-xs text-stone-500">Total Billable Minutes</div>
            <div className="text-xl font-bold text-brand mt-1">{summary?.totalBillableMinutes || 0} min</div>
          </div>
          <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
            <div className="text-xs text-stone-500">Lifetime Invoiced Spend</div>
            <div className="text-xl font-bold text-emerald-400 mt-1">
              ₹{(summary?.totalSpent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>
      </div>

      {/* Invoices & Statements Overview */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-stone-900 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-brand" />
            Recent Tax Invoices
          </h2>
          <Link
            href="/dashboard/billing/invoices"
            className="text-xs text-brand hover:underline flex items-center gap-1 font-medium"
          >
            View all invoices
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="rounded-xl border border-[#EBE6DC] bg-[#FAF7F2]/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2]/90 text-stone-500 border-b border-[#EBE6DC] font-medium">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Usage (Calls/Mins)</th>
                  <th className="py-3 px-4">Total Amount</th>
                  <th className="py-3 px-4">Paid</th>
                  <th className="py-3 px-4">Outstanding</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50 text-stone-700">
                {recentInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-stone-400">
                      No invoices generated yet. Ongoing usage accumulates in your unbilled ledger above.
                    </td>
                  </tr>
                ) : (
                  recentInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-stone-100/30 transition-colors">
                      <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                        {new Date(inv.periodStart).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} –{' '}
                        {new Date(inv.periodEnd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                      </td>
                      <td className="py-3 px-4 text-stone-700">
                        {inv.connectedCalls} calls ({inv.billableMinutes} mins)
                      </td>
                      <td className="py-3 px-4 font-bold text-stone-900 whitespace-nowrap">
                        ₹{inv.totalAmountInr.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-emerald-400 whitespace-nowrap">
                        ₹{inv.amountPaidInr.toFixed(2)}
                      </td>
                      <td className={`py-3 px-4 font-bold whitespace-nowrap ${inv.outstandingBalanceInr > 0 ? 'text-amber-400' : 'text-stone-500'}`}>
                        ₹{inv.outstandingBalanceInr.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                        {new Date(inv.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide ${
                            inv.status === 'PAID'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : inv.status === 'PARTIALLY_PAID'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : inv.status === 'OVERDUE'
                              ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <a
                          href={`/api/billing/invoices/${inv.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-100 hover:bg-zinc-700 text-zinc-200 hover:text-stone-900 text-[11px] font-medium transition-colors"
                        >
                          <Download className="w-3 h-3" />
                          PDF
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Payment History Section */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-stone-900 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-purple-400" />
          Recent Payment Receipts
        </h2>

        <div className="rounded-xl border border-[#EBE6DC] bg-[#FAF7F2]/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2]/90 text-stone-500 border-b border-[#EBE6DC] font-medium">
                <tr>
                  <th className="py-3 px-4">Payment Date</th>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Reference Number</th>
                  <th className="py-3 px-4 text-right">Settled Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50 text-stone-700">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-stone-400">
                      No recorded payments yet.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-stone-100/30 transition-colors">
                      <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                        {new Date(p.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                        {p.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 text-stone-700">
                        {p.paymentMethod}
                      </td>
                      <td className="py-3 px-4 font-mono text-stone-500">
                        {p.paymentReference}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-400 whitespace-nowrap">
                        ₹{p.amountInr.toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
