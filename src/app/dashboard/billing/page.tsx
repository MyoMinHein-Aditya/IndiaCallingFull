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
  Calendar,
  CreditCard,
  ShieldCheck,
  TrendingUp,
  Download,
  History,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

interface BillingSummary {
  billingMode: string;
  billingCycle: string;
  currentPeriodUsage: number;
  currentPeriodMinutes: number;
  totalBillableMinutes: number;
  totalCalls: number;
  callsProcessed?: number;
  completedCalls: number;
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

export default function BillingPage() {
  const { toast } = useToast();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatingInvoice, setGeneratingInvoice] = useState(false);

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
        setRecentInvoices((invData.invoices || []).slice(0, 10));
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
      const res = await fetch('/api/billing/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate invoice');

      toast.success(data.message || 'Invoice generated successfully');
      await fetchBillingData();
    } catch (err: any) {
      toast.error(err.message || 'Error generating invoice');
    } finally {
      setGeneratingInvoice(false);
    }
  };

  const currentUsage = summary?.currentPeriodUsage || 0;
  const outstanding = summary?.outstandingAmount || 0;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E7E0D5] pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[#292524] flex items-center gap-2.5">
              <CreditCard className="w-6 h-6 text-[#FF6A00]" />
              Billing &amp; Usage
            </h1>
            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold tracking-wide uppercase">
              {summary?.billingMode || 'POSTPAID'}
            </span>
          </div>
          <p className="text-xs text-[#78716C] mt-1">
            Usage-based telephony ledger, monthly tax invoices, and verified settlement records.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              fetchBillingData();
            }}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D5] bg-white text-[#292524] hover:bg-[#F7F5F0] text-xs font-semibold transition-all shadow-xs"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6A00]' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/dashboard/billing/invoices"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold transition-all shadow-xs"
          >
            <Receipt className="w-4 h-4" />
            <span>All Invoices</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Production Financial Ledger */}
      <div className="space-y-6">
          {/* Account Standing Banner */}
          <div
            className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs ${
              summary?.callingSuspended
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : summary?.paymentStatus === 'DUE_SOON'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-[#E7E0D5] text-[#292524]'
            }`}
          >
            <div className="flex items-start gap-3">
              {summary?.callingSuspended ? (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              ) : summary?.paymentStatus === 'DUE_SOON' ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-bold text-xs sm:text-sm text-[#292524] flex items-center gap-2">
                  {summary?.callingSuspended
                    ? 'Telephony Trunk Suspended'
                    : summary?.paymentStatus === 'DUE_SOON'
                    ? 'Payment Due Soon — Calling Trunk Active'
                    : 'Account in Good Standing — Telephony Trunk Active'}
                </div>
                <p className="text-xs text-[#78716C] mt-0.5">
                  {summary?.callingSuspended
                    ? summary?.suspensionReason || 'Outbound voice traffic suspended pending payment.'
                    : 'India Calling operates on a verified enterprise billing cycle. Calls connect continuously.'}
                </p>
              </div>
            </div>

            <button
              onClick={handleGenerateInvoice}
              disabled={generatingInvoice || currentUsage <= 0}
              className="px-3.5 py-2 rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] hover:bg-[#F3F0E9] disabled:opacity-40 text-xs font-semibold text-[#292524] transition-all flex items-center gap-2 shrink-0 self-start md:self-auto"
            >
              <FileText className="w-3.5 h-3.5 text-[#FF6A00]" />
              <span>{generatingInvoice ? 'Generating...' : 'Close Cycle & Invoice Now'}</span>
            </button>
          </div>

          {/* Critical Pricing Transparency Rule Card */}
          <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-orange-100 text-[#FF6A00] flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-[#292524]">Strict Usage-Based Pricing Transparency: </span>
                <span className="text-[#78716C]">
                  Customer billing rate: <strong>Starting at ₹5/min</strong> (₹5.00 per billable minute) with CEIL rounding (<code>MAX(1, CEIL(sec / 60))</code>). Slicing or distributing calls across multiple Main Agents and Sub-Agents carries <strong>zero additional multiplier</strong>.
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold uppercase tracking-wider shrink-0 self-start sm:self-auto">
              <ShieldCheck className="w-3 h-3" />
              Verified 1:1 Billing
            </span>
          </div>

          {/* 6 Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Card 1: Current Period Usage */}
            <div className="p-5 rounded-2xl border border-[#E7E0D5] bg-white shadow-xs">
              <div className="flex items-center justify-between text-xs text-[#78716C]">
                <span>Current Period Usage</span>
                <TrendingUp className="w-4 h-4 text-[#FF6A00]" />
              </div>
              <div className="text-2xl font-bold text-[#292524] mt-2">
                ₹{currentUsage.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-[#78716C] mt-1">
                {summary?.currentPeriodMinutes || 0} billable minutes accumulated
              </div>
            </div>

            {/* Card 2: Total Outstanding Amount */}
            <div className="p-5 rounded-2xl border border-[#E7E0D5] bg-white shadow-xs">
              <div className="flex items-center justify-between text-xs text-[#78716C]">
                <span>Total Outstanding Amount</span>
                <Receipt className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-[#292524] mt-2">
                ₹{outstanding.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-[#78716C] mt-1">
                {outstanding > 0 ? 'Pending invoice settlement' : 'All prior invoices settled'}
              </div>
            </div>

            {/* Card 3: Total Billable Minutes */}
            <div className="p-5 rounded-2xl border border-[#E7E0D5] bg-white shadow-xs">
              <div className="flex items-center justify-between text-xs text-[#78716C]">
                <span>Total Billable Minutes</span>
                <Clock className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-2xl font-bold text-[#292524] mt-2">
                {summary?.totalBillableMinutes || 0} mins
              </div>
              <div className="text-[11px] text-[#78716C] mt-1">
                Ceiling rounding: MAX(1, CEIL(sec/60))
              </div>
            </div>

            {/* Card 4: Calls Processed */}
            <div className="p-5 rounded-2xl border border-[#E7E0D5] bg-white shadow-xs">
              <div className="flex items-center justify-between text-xs text-[#78716C]">
                <span>Calls Processed</span>
                <History className="w-4 h-4 text-purple-600" />
              </div>
              <div className="text-2xl font-bold text-[#292524] mt-2">
                {summary?.callsProcessed ?? summary?.totalCalls ?? 0}
              </div>
              <div className="text-[11px] text-[#78716C] mt-1">
                {summary?.completedCalls || 0} completed calls
              </div>
            </div>

            {/* Card 5: Finalized Billing */}
            <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 shadow-xs">
              <div className="flex items-center justify-between text-xs text-emerald-800">
                <span className="font-semibold">Finalized Billing</span>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-emerald-900 mt-2">
                ₹{(summary?.finalizedBillingInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-emerald-700 mt-1 flex items-center justify-between">
                <span>{summary?.finalizedCalls || 0} calls finalized</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[10px] font-semibold text-emerald-800">Verified Ledger</span>
              </div>
            </div>

            {/* Card 6: Pending Transcript Billing */}
            <div className="p-5 rounded-2xl border border-amber-200 bg-amber-50/50 shadow-xs">
              <div className="flex items-center justify-between text-xs text-amber-800">
                <span className="font-semibold">Pending Transcript Billing</span>
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold text-amber-900 mt-2">
                ₹{(summary?.pendingTranscriptBillingInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="text-[11px] text-amber-700 mt-1 flex items-center justify-between">
                <span>{summary?.pendingTranscriptCalls || 0} call(s) waiting transcript</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-[10px] font-semibold text-amber-800">Pending Reconciliation</span>
              </div>
            </div>
          </div>

          {/* Tax Breakdown Notice */}
          <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-[#78716C]">
              <Info className="w-4 h-4 text-[#FF6A00] shrink-0" />
              <span>Statutory Tax Breakdown: Goods and Services Tax (GST) is computed at 18.00% (CGST 9% + SGST 9% / IGST 18%).</span>
            </div>
            <span className="font-semibold text-[#292524]">GST 18% Applicable</span>
          </div>

          {/* Invoices List */}
          <div className="bg-white rounded-2xl border border-[#E7E0D5] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E7E0D5] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#292524]">Recent Invoices</h2>
                <p className="text-xs text-[#78716C] mt-0.5">Statutory tax invoices generated for your workspace</p>
              </div>
              <Link
                href="/dashboard/billing/invoices"
                className="text-xs font-semibold text-[#FF6A00] hover:text-[#E85D00]"
              >
                View All Invoices &rarr;
              </Link>
            </div>

            {recentInvoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#78716C]">
                No invoices have been generated yet for this workspace. Invoices generate at the conclusion of each billing cycle.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F5F0] text-[#78716C] border-b border-[#E7E0D5]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Invoice #</th>
                      <th className="px-5 py-3 font-semibold">Billing Period</th>
                      <th className="px-5 py-3 font-semibold text-right">Minutes</th>
                      <th className="px-5 py-3 font-semibold text-right">Subtotal</th>
                      <th className="px-5 py-3 font-semibold text-right">Tax (18%)</th>
                      <th className="px-5 py-3 font-semibold text-right">Total INR</th>
                      <th className="px-5 py-3 font-semibold text-center">Status</th>
                      <th className="px-5 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D5]">
                    {recentInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#F7F5F0]/60 transition-colors">
                        <td className="px-5 py-3.5 font-mono font-semibold text-[#292524]">
                          {inv.invoiceNumber}
                        </td>
                        <td className="px-5 py-3.5 text-[#57534E]">
                          {inv.periodStart ? new Date(inv.periodStart).toLocaleDateString('en-IN') : 'N/A'} - {inv.periodEnd ? new Date(inv.periodEnd).toLocaleDateString('en-IN') : 'N/A'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-medium text-[#292524]">
                          {inv.billableMinutes || 0} min
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#57534E]">
                          ₹{Number(inv.subtotalInr || 0).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#57534E]">
                          ₹{Number(inv.taxInr || 0).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-[#292524]">
                          ₹{Number(inv.totalAmountInr || 0).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                              inv.status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : inv.status === 'OVERDUE'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <a
                            href={`/api/billing/invoices/${inv.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF6A00] hover:text-[#E85D00]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Payment History */}
          {payments.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E7E0D5] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E7E0D5]">
                <h2 className="text-sm font-bold text-[#292524]">Recent Payment Settlements</h2>
                <p className="text-xs text-[#78716C] mt-0.5">Verified transaction receipts credited to your account</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F5F0] text-[#78716C] border-b border-[#E7E0D5]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Payment Date</th>
                      <th className="px-5 py-3 font-semibold">Invoice #</th>
                      <th className="px-5 py-3 font-semibold">Payment Method</th>
                      <th className="px-5 py-3 font-semibold">Reference ID</th>
                      <th className="px-5 py-3 font-semibold text-right">Amount (INR)</th>
                      <th className="px-5 py-3 font-semibold text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D5]">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F7F5F0]/60 transition-colors">
                        <td className="px-5 py-3.5 text-[#57534E]">
                          {new Date(p.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-[#292524]">
                          {p.invoiceNumber || 'N/A'}
                        </td>
                        <td className="px-5 py-3.5 text-[#57534E]">
                          {p.paymentMethod}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-[#78716C]">
                          {p.paymentReference}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-[#292524]">
                          ₹{Number(p.amountInr).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" />
                            Settled
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

    </div>
  );
}
