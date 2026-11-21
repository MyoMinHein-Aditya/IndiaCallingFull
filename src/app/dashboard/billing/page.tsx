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
  IndianRupee,
  Headphones,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

interface BillingSummary {
  billingMode: string;
  billingCycle: string;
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[#121214] flex items-center gap-2.5">
              <CreditCard className="w-6 h-6 text-[#FF6A00]" />
              Billing &amp; Usage
            </h1>
            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold tracking-wide uppercase">
              {summary?.billingMode || 'POSTPAID'}
            </span>
          </div>
          <p className="text-xs text-[#71717A] mt-1">
            Usage-based telephony ledger, monthly tax invoices, and verified settlement records.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              fetchBillingData();
            }}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-[#121214] hover:bg-[#F4F5F7] text-xs font-semibold transition-all shadow-xs"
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
                : 'bg-white border-[#E5E7EB] text-[#121214]'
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
                <div className="font-bold text-xs sm:text-sm text-[#121214] flex items-center gap-2">
                  {summary?.callingSuspended
                    ? 'Telephony Trunk Suspended'
                    : summary?.paymentStatus === 'DUE_SOON'
                    ? 'Payment Due Soon — Calling Trunk Active'
                    : 'Account in Good Standing — Telephony Trunk Active'}
                </div>
                <p className="text-xs text-[#71717A] mt-0.5">
                  {summary?.callingSuspended
                    ? summary?.suspensionReason || 'Outbound voice traffic suspended pending payment.'
                    : 'India Calling operates on a verified enterprise billing cycle. Calls connect continuously.'}
                </p>
              </div>
            </div>

            <button
              onClick={handleGenerateInvoice}
              disabled={generatingInvoice || currentUsage <= 0}
              className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-[#F4F5F7] hover:bg-[#F4F4F5] disabled:opacity-40 text-xs font-semibold text-[#121214] transition-all flex items-center gap-2 shrink-0 self-start md:self-auto"
            >
              <FileText className="w-3.5 h-3.5 text-[#FF6A00]" />
              <span>{generatingInvoice ? 'Generating...' : 'Close Cycle & Invoice Now'}</span>
            </button>
          </div>

          {/* Critical Pricing Transparency Rule Card */}
          <div className="p-4 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-orange-100 text-[#FF6A00] flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-[#121214]">Strict Usage-Based Pricing Transparency: </span>
                <span className="text-[#71717A]">
                  Customer billing rate: <strong>Starting at ₹5/min</strong> (₹5.00 per billable minute) with CEIL rounding (<code>MAX(1, CEIL(sec / 60))</code>). Slicing or distributing calls across multiple Main Agents and Sub-Agents carries <strong>zero additional multiplier</strong>.
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold uppercase tracking-wider shrink-0 self-start sm:self-auto">
              <ShieldCheck className="w-3 h-3" />
              Verified 1:1 Billing
            </span>
          </div>

          {/* Primary Telephony Usage — TWO PRIMARY FIGURES */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#121214]">Telephony Usage Summary</h2>
                <p className="text-xs text-[#71717A] mt-0.5">Canonical unbilled call usage at platform standard rate of ₹5.00/min</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-[#FF6A00] text-[11px] font-semibold">
                Standard Platform Rate: ₹5.00/min
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Figure 1: Billable Minutes */}
              <div className="p-6 rounded-2xl border border-[#E5E7EB] bg-white shadow-xs hover:border-[#FF6A00]/50 transition-all">
                <div className="flex items-center justify-between text-xs text-[#71717A]">
                  <span className="font-bold uppercase tracking-wider text-[11px] text-[#52525B]">1. Billable Minutes</span>
                  <div className="p-2.5 rounded-xl bg-orange-50 text-[#FF6A00]">
                    <Clock className="w-5 h-5" />
                  </div>
                </div>
                <div className="text-3xl font-extrabold text-[#121214] mt-3 tracking-tight">
                  {summary?.telephonyBillableMinutes ?? summary?.currentPeriodMinutes ?? 0} <span className="text-base font-semibold text-[#71717A]">mins</span>
                </div>
                <div className="text-xs text-[#71717A] mt-2.5 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#FF6A00]" />
                  <span>Ceiling rounded: <code className="font-mono text-[11px] bg-slate-100 px-1 py-0.5 rounded text-slate-800">MAX(1, CEIL(sec / 60))</code></span>
                </div>
              </div>

              {/* Figure 2: Call Usage Amount */}
              <div className="p-6 rounded-2xl border border-[#E5E7EB] bg-white shadow-xs hover:border-[#FF6A00]/50 transition-all">
                <div className="flex items-center justify-between text-xs text-[#71717A]">
                  <span className="font-bold uppercase tracking-wider text-[11px] text-[#52525B]">2. Call Usage Amount (₹)</span>
                  <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                    <IndianRupee className="w-5 h-5" />
                  </div>
                </div>
                <div className="text-3xl font-extrabold text-[#121214] mt-3 tracking-tight">
                  ₹{((summary?.callUsageAmountInr ?? summary?.currentPeriodUsage ?? 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-xs text-[#71717A] mt-2.5 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Calculated at canonical platform rate ₹5.00 / billable minute</span>
                </div>
              </div>
            </div>

            {/* Optional Support / Setup Fee Card (when present) */}
            {(summary?.supportChargesInr || 0) > 0 && (
              <div className="p-5 rounded-2xl border border-[#FED7AA] bg-[#FFF7ED]/50 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-orange-100 text-[#FF6A00]">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#121214] flex items-center gap-2">
                      <span>Managed Support &amp; Configuration Service</span>
                      <span className="px-2 py-0.5 rounded-full bg-orange-100 text-[#FF6A00] text-[10px] font-semibold">Unbilled Service Charge</span>
                    </div>
                    <p className="text-xs text-[#71717A] mt-0.5">
                      Itemized prompt engineering and workspace setup fee will be invoiced with this cycle.
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-neutral-500 font-medium">Service Charge</div>
                  <div className="text-xl font-bold text-[#121214]">
                    ₹{(summary?.supportChargesInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            )}

            {/* Account Financial Status Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-xs">
                <span className="text-[11px] font-medium text-[#71717A]">Total Outstanding</span>
                <div className="text-lg font-bold text-[#121214] mt-1">
                  ₹{outstanding.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-[#71717A] mt-0.5">
                  {outstanding > 0 ? 'Pending invoice settlement' : 'All prior invoices settled'}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-xs">
                <span className="text-[11px] font-medium text-[#71717A]">Completed Calls</span>
                <div className="text-lg font-bold text-[#121214] mt-1">
                  {summary?.completedCalls || 0}
                </div>
                <div className="text-[10px] text-[#71717A] mt-0.5">
                  Out of {summary?.callsProcessed ?? summary?.totalCalls ?? 0} total calls
                </div>
              </div>
              <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-xs">
                <span className="text-[11px] font-medium text-[#71717A]">Settled Invoices</span>
                <div className="text-lg font-bold text-[#121214] mt-1">
                  ₹{(summary?.finalizedBillingInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-emerald-600 mt-0.5 font-medium">
                  Verified Historical Ledger
                </div>
              </div>
            </div>
          </div>

          {/* Tax Breakdown Notice */}
          <div className="p-4 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-[#71717A]">
              <Info className="w-4 h-4 text-[#FF6A00] shrink-0" />
              <span>Statutory Tax Breakdown: Goods and Services Tax (GST) is computed at 18.00% (CGST 9% + SGST 9% / IGST 18%).</span>
            </div>
            <span className="font-semibold text-[#121214]">GST 18% Applicable</span>
          </div>

          {/* Invoices List */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#121214]">Recent Invoices</h2>
                <p className="text-xs text-[#71717A] mt-0.5">Statutory tax invoices generated for your workspace</p>
              </div>
              <Link
                href="/dashboard/billing/invoices"
                className="text-xs font-semibold text-[#FF6A00] hover:text-[#E85D00]"
              >
                View All Invoices &rarr;
              </Link>
            </div>

            {recentInvoices.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#71717A]">
                No invoices have been generated yet for this workspace. Invoices generate at the conclusion of each billing cycle.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F5F7] text-[#71717A] border-b border-[#E5E7EB]">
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
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {recentInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#F4F5F7]/60 transition-colors">
                        <td className="px-5 py-3.5 font-mono font-semibold text-[#121214]">
                          {inv.invoiceNumber}
                        </td>
                        <td className="px-5 py-3.5 text-[#52525B]">
                          {inv.periodStart ? new Date(inv.periodStart).toLocaleDateString('en-IN') : 'N/A'} - {inv.periodEnd ? new Date(inv.periodEnd).toLocaleDateString('en-IN') : 'N/A'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-medium text-[#121214]">
                          {inv.billableMinutes || 0} min
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#52525B]">
                          ₹{Number(inv.subtotalInr || 0).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#52525B]">
                          ₹{Number(inv.taxInr || 0).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-[#121214]">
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
            <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E5E7EB]">
                <h2 className="text-sm font-bold text-[#121214]">Recent Payment Settlements</h2>
                <p className="text-xs text-[#71717A] mt-0.5">Verified transaction receipts credited to your account</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F5F7] text-[#71717A] border-b border-[#E5E7EB]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Payment Date</th>
                      <th className="px-5 py-3 font-semibold">Invoice #</th>
                      <th className="px-5 py-3 font-semibold">Payment Method</th>
                      <th className="px-5 py-3 font-semibold">Reference ID</th>
                      <th className="px-5 py-3 font-semibold text-right">Amount (INR)</th>
                      <th className="px-5 py-3 font-semibold text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F4F5F7]/60 transition-colors">
                        <td className="px-5 py-3.5 text-[#52525B]">
                          {new Date(p.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-[#121214]">
                          {p.invoiceNumber || 'N/A'}
                        </td>
                        <td className="px-5 py-3.5 text-[#52525B]">
                          {p.paymentMethod}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-[#71717A]">
                          {p.paymentReference}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-[#121214]">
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
