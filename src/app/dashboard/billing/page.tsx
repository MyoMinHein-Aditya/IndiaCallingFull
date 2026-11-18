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
  Sliders,
  Sparkles,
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
  const [activeTab, setActiveTab] = useState<'PRODUCTION' | 'DEMO'>('PRODUCTION');
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatingInvoice, setGeneratingInvoice] = useState(false);

  // Demo Mode State (Task 3)
  const [demoData, setDemoData] = useState<any>(null);
  const [demoTaxRate, setDemoTaxRate] = useState<number>(18.0);
  const [demoPeriod, setDemoPeriod] = useState<string>('CURRENT_MONTH');
  const [generatingDemoInvoice, setGeneratingDemoInvoice] = useState(false);
  const [simulatingPaymentId, setSimulatingPaymentId] = useState<string | null>(null);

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

  const fetchDemoData = async (taxRate = demoTaxRate) => {
    try {
      const res = await fetch(`/api/billing/demo?taxRate=${taxRate}`);
      if (res.ok) {
        const data = await res.json();
        setDemoData(data);
      }
    } catch (err) {
      console.error('Error fetching demo data:', err);
    }
  };

  useEffect(() => {
    fetchBillingData();
    fetchDemoData();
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

  const handleGenerateDemoInvoice = async () => {
    try {
      setGeneratingDemoInvoice(true);
      let periodStart = new Date(Date.now() - 30 * 86400000).toISOString();
      let periodEnd = new Date().toISOString();

      if (demoPeriod === 'CURRENT_MONTH') {
        const now = new Date();
        periodStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        periodEnd = now.toISOString();
      } else if (demoPeriod === 'PREVIOUS_MONTH') {
        const now = new Date();
        periodStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
        periodEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).toISOString();
      }

      const res = await fetch('/api/billing/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'GENERATE_INVOICE',
          periodStart,
          periodEnd,
          taxRatePercent: demoTaxRate,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate demo invoice');

      toast.success('Demo Invoice generated (Stamped: DEMO — NOT A TAX INVOICE)');
      await fetchDemoData(demoTaxRate);
    } catch (err: any) {
      toast.error(err.message || 'Error generating demo invoice');
    } finally {
      setGeneratingDemoInvoice(false);
    }
  };

  const handleSimulateDemoPayment = async (invId: string, amount: number) => {
    try {
      setSimulatingPaymentId(invId);
      const res = await fetch('/api/billing/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SIMULATE_PAYMENT',
          demoInvoiceId: invId,
          amountInr: amount,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to simulate payment');

      toast.success('Simulated demo payment recorded! (Zero actual money collected)');
      await fetchDemoData(demoTaxRate);
    } catch (err: any) {
      toast.error(err.message || 'Error simulating payment');
    } finally {
      setSimulatingPaymentId(null);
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
              fetchDemoData();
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

      {/* Mode Switcher: Production Ledger vs Demo Sandbox */}
      <div className="flex items-center gap-2 bg-[#F7F5F0] p-1.5 rounded-2xl border border-[#E7E0D5] w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('PRODUCTION')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'PRODUCTION'
              ? 'bg-white text-[#292524] shadow-xs'
              : 'text-[#78716C] hover:text-[#292524]'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Production Financial Ledger</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('DEMO')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'DEMO'
              ? 'bg-[#FF6A00] text-white shadow-xs'
              : 'text-[#78716C] hover:text-[#292524]'
          }`}
        >
          <Sparkles className="w-4 h-4 text-white" />
          <span>Demo Mode (Payment, GST &amp; Invoices)</span>
          <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${activeTab === 'DEMO' ? 'bg-orange-600 text-white' : 'bg-orange-100 text-[#FF6A00]'}`}>
            Task 3
          </span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 1: PRODUCTION FINANCIAL LEDGER                            */}
      {/* ============================================================= */}
      {activeTab === 'PRODUCTION' && (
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
      )}

      {/* ============================================================= */}
      {/* TAB 2: DEMO MODE (PAYMENT, GST & INVOICE MODULE - TASK 3)     */}
      {/* ============================================================= */}
      {activeTab === 'DEMO' && (
        <div className="space-y-6">
          {/* Data Isolation Alert Banner */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs shadow-xs space-y-1">
            <div className="font-bold flex items-center gap-2 text-sm text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              DEMO MODE ACTIVATED — STRICT AUDIT ISOLATION
            </div>
            <p className="text-amber-800">
              Zero actual money collection occurs in Demo Mode. Real organization ledger balance, accounting periods, and production tax invoices remain 100% untouched and unclosed. All demo invoices generated are prominently stamped with <strong>&ldquo;DEMO — NOT A TAX INVOICE&rdquo;</strong>.
            </p>
          </div>

          {/* 3 Core Demo Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. DEMO PAYMENT CARD */}
            <div className="p-5 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#E7E0D5]">
                  <div>
                    <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#FF6A00]" />
                      Demo Payment
                    </h3>
                    <p className="text-[11px] text-[#78716C] mt-0.5">Simulated UPI &amp; Netbanking collection</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 border border-stone-200">
                    Payment Gateway: Not Integrated
                  </span>
                </div>

                {/* Decorative Non-Payable QR Code */}
                <div className="mt-4 flex flex-col items-center">
                  <div className="relative p-3 bg-white rounded-2xl border-2 border-dashed border-rose-300 shadow-xs flex flex-col items-center group">
                    {/* SVG Stylized QR Pattern */}
                    <svg
                      className="w-36 h-36 text-stone-800"
                      viewBox="0 0 100 100"
                      fill="currentColor"
                    >
                      {/* Top-left marker */}
                      <rect x="5" y="5" width="26" height="26" rx="3" fill="#1c1917" />
                      <rect x="9" y="9" width="18" height="18" rx="2" fill="white" />
                      <rect x="13" y="13" width="10" height="10" rx="1" fill="#ea580c" />

                      {/* Top-right marker */}
                      <rect x="69" y="5" width="26" height="26" rx="3" fill="#1c1917" />
                      <rect x="73" y="9" width="18" height="18" rx="2" fill="white" />
                      <rect x="77" y="13" width="10" height="10" rx="1" fill="#ea580c" />

                      {/* Bottom-left marker */}
                      <rect x="5" y="69" width="26" height="26" rx="3" fill="#1c1917" />
                      <rect x="9" y="73" width="18" height="18" rx="2" fill="white" />
                      <rect x="13" y="77" width="10" height="10" rx="1" fill="#ea580c" />

                      {/* Data dots pattern */}
                      <rect x="36" y="8" width="6" height="6" rx="1" fill="#78716c" />
                      <rect x="46" y="8" width="8" height="6" rx="1" fill="#78716c" />
                      <rect x="58" y="8" width="6" height="6" rx="1" fill="#78716c" />
                      <rect x="36" y="18" width="10" height="6" rx="1" fill="#78716c" />
                      <rect x="50" y="18" width="14" height="6" rx="1" fill="#78716c" />
                      <rect x="36" y="28" width="6" height="14" rx="1" fill="#78716c" />
                      <rect x="46" y="28" width="14" height="6" rx="1" fill="#78716c" />
                      <rect x="64" y="28" width="6" height="14" rx="1" fill="#78716c" />

                      <rect x="8" y="36" width="6" height="12" rx="1" fill="#78716c" />
                      <rect x="18" y="36" width="12" height="6" rx="1" fill="#78716c" />
                      <rect x="74" y="36" width="8" height="8" rx="1" fill="#78716c" />
                      <rect x="86" y="36" width="6" height="12" rx="1" fill="#78716c" />

                      <rect x="36" y="46" width="14" height="8" rx="1" fill="#ea580c" />
                      <rect x="54" y="46" width="12" height="8" rx="1" fill="#ea580c" />
                      <rect x="36" y="58" width="8" height="14" rx="1" fill="#78716c" />
                      <rect x="48" y="58" width="18" height="8" rx="1" fill="#78716c" />
                      <rect x="50" y="70" width="16" height="6" rx="1" fill="#78716c" />

                      <rect x="74" y="52" width="18" height="6" rx="1" fill="#78716c" />
                      <rect x="74" y="62" width="10" height="12" rx="1" fill="#78716c" />
                      <rect x="88" y="62" width="6" height="20" rx="1" fill="#78716c" />
                      <rect x="74" y="78" width="10" height="8" rx="1" fill="#78716c" />

                      <rect x="36" y="78" width="10" height="14" rx="1" fill="#78716c" />
                      <rect x="50" y="80" width="16" height="12" rx="1" fill="#78716c" />
                    </svg>

                    {/* Stamped Red Overlay */}
                    <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] flex items-center justify-center rounded-2xl">
                      <span className="px-2.5 py-1 rounded bg-rose-600 text-white font-extrabold text-[10px] tracking-wider uppercase shadow-md rotate-[-12deg] border border-rose-700">
                        DEMO — NOT FOR PAYMENT
                      </span>
                    </div>
                  </div>

                  <span className="text-[11px] font-bold text-rose-600 mt-2">
                    Decorative QR Code • Non-Payable
                  </span>
                  <p className="text-[10px] text-[#78716C] text-center mt-0.5">
                    No money will be debited. Zero integration with live banking APIs.
                  </p>
                </div>
              </div>

              <div className="p-3 bg-[#F7F5F0] rounded-xl border border-[#E7E0D5] text-[11px] space-y-1">
                <div className="flex justify-between text-[#78716C]">
                  <span>Status:</span>
                  <span className="font-semibold text-emerald-700">Zero Financial Liability</span>
                </div>
                <div className="flex justify-between text-[#78716C]">
                  <span>Real Ledger Impact:</span>
                  <span className="font-semibold text-[#292524]">₹0.00 (Isolated)</span>
                </div>
              </div>
            </div>

            {/* 2. DEMO GST & TAX CARD */}
            <div className="p-5 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#E7E0D5]">
                  <div>
                    <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#FF6A00]" />
                      Demo GST &amp; Tax
                    </h3>
                    <p className="text-[11px] text-[#78716C] mt-0.5">Illustrative statutory tax calculation</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                    Mode: Demonstration Only
                  </span>
                </div>

                {/* GST Meta Info */}
                <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5]">
                    <span className="text-[10px] text-[#78716C] block uppercase font-bold">Registration Status</span>
                    <span className="font-bold text-rose-700">Not Registered</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5]">
                    <span className="text-[10px] text-[#78716C] block uppercase font-bold">GSTIN</span>
                    <span className="font-mono font-bold text-[#292524]">DEMO-NOT-REGISTERED</span>
                  </div>
                </div>

                {/* Configurable Illustrative Tax Percentage */}
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#292524]">Illustrative Tax Rate (%)</span>
                    <span className="font-mono font-bold text-[#FF6A00]">{demoTaxRate}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="28"
                    step="1"
                    value={demoTaxRate}
                    onChange={(e) => {
                      const r = parseFloat(e.target.value);
                      setDemoTaxRate(r);
                      fetchDemoData(r);
                    }}
                    className="w-full accent-[#FF6A00]"
                  />
                  <div className="flex justify-between text-[10px] text-[#78716C]">
                    <span>0% (Exempt)</span>
                    <span className="font-semibold text-[#FF6A00]">18% (Standard GST)</span>
                    <span>28% (Luxury)</span>
                  </div>
                </div>

                {/* Live Tax Breakdown Preview */}
                <div className="mt-4 p-3 bg-[#F7F5F0] rounded-xl border border-[#E7E0D5] text-xs space-y-1.5">
                  <div className="flex justify-between text-[#78716C]">
                    <span>Taxable Amount (Pre-Tax):</span>
                    <span className="font-medium text-[#292524]">₹{(demoData?.demoGst?.taxableAmountInr || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#78716C]">
                    <span>CGST ({(demoTaxRate / 2).toFixed(1)}%):</span>
                    <span className="font-medium text-[#292524]">₹{(demoData?.demoGst?.cgstInr || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#78716C]">
                    <span>SGST ({(demoTaxRate / 2).toFixed(1)}%):</span>
                    <span className="font-medium text-[#292524]">₹{(demoData?.demoGst?.sgstInr || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#78716C] border-t border-[#E7E0D5] pt-1">
                    <span>Total Illustrative Tax:</span>
                    <span className="font-medium text-[#292524]">₹{(demoData?.demoGst?.totalTaxInr || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#292524] border-t border-[#E7E0D5] pt-1.5">
                    <span>Total Illustrative Amount:</span>
                    <span className="text-[#FF6A00] text-sm">₹{(demoData?.demoGst?.totalIllustrativeAmountInr || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. DEMO INVOICE GENERATOR CARD */}
            <div className="p-5 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-[#E7E0D5]">
                  <div>
                    <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#FF6A00]" />
                      Demo Invoice Generator
                    </h3>
                    <p className="text-[11px] text-[#78716C] mt-0.5">Calculated using verified ₹5.00/min ceiling rule</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Formula Verified
                  </span>
                </div>

                {/* Period Selector */}
                <div className="mt-4 space-y-2">
                  <label className="block text-xs font-semibold text-[#292524]">Select Billing Period</label>
                  <select
                    value={demoPeriod}
                    onChange={(e) => setDemoPeriod(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                  >
                    <option value="CURRENT_MONTH">Current Month to Date</option>
                    <option value="LAST_30_DAYS">Rolling Last 30 Days</option>
                    <option value="PREVIOUS_MONTH">Previous Calendar Month</option>
                  </select>
                </div>

                {/* Rule Breakdown Box */}
                <div className="mt-4 p-3 bg-[#F7F5F0] rounded-xl border border-[#E7E0D5] text-[11px] text-[#78716C] space-y-1">
                  <div className="font-bold text-[#292524]">Mandatory Billing Formula Applied:</div>
                  <div className="font-mono text-[10px] text-[#FF6A00]">billable_minutes = MAX(1, CEIL(sec / 60))</div>
                  <div className="font-mono text-[10px] text-[#FF6A00]">call_amount = billable_minutes × ₹5.00</div>
                  <div className="text-[10px] text-stone-500 pt-1">
                    Based on {demoData?.totalEligibleCalls || 0} eligible call attempts ({demoData?.totalBillableMinutes || 0} billable minutes).
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateDemoInvoice}
                disabled={generatingDemoInvoice}
                className="w-full py-2.5 px-4 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {generatingDemoInvoice ? (
                  <>
                    <RotateCw className="w-4 h-4 animate-spin" />
                    <span>Generating Demo Invoice...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Generate Demo Invoice</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Demo Invoices Table */}
          <div className="bg-white rounded-2xl border border-[#E7E0D5] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E7E0D5] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#FF6A00]" />
                  Simulated Demo Invoices (Stamped &ldquo;DEMO — NOT A TAX INVOICE&rdquo;)
                </h3>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Generated invoices for simulation purposes only. Fully isolated from production ledger.
                </p>
              </div>
              <span className="text-xs text-[#78716C]">
                {demoData?.demoInvoices?.length || 0} demo invoice(s)
              </span>
            </div>

            {(!demoData?.demoInvoices || demoData.demoInvoices.length === 0) ? (
              <div className="p-8 text-center text-xs text-[#78716C] space-y-2">
                <p>No demo invoices generated yet.</p>
                <button
                  onClick={handleGenerateDemoInvoice}
                  className="px-3.5 py-1.5 rounded-xl bg-[#FF6A00] text-white font-semibold text-xs inline-flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Generate First Demo Invoice</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F5F0] text-[#78716C] border-b border-[#E7E0D5]">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Demo Invoice #</th>
                      <th className="px-5 py-3 font-semibold">Period</th>
                      <th className="px-5 py-3 font-semibold text-right">Minutes</th>
                      <th className="px-5 py-3 font-semibold text-right">Subtotal</th>
                      <th className="px-5 py-3 font-semibold text-right">Illustrative Tax</th>
                      <th className="px-5 py-3 font-semibold text-right">Total Amount</th>
                      <th className="px-5 py-3 font-semibold text-center">Status</th>
                      <th className="px-5 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D5]">
                    {demoData.demoInvoices.map((inv: any) => (
                      <tr key={inv.id} className="hover:bg-[#F7F5F0]/60 transition-colors">
                        <td className="px-5 py-3.5 font-mono font-bold text-rose-700">
                          {inv.invoiceNumber}
                        </td>
                        <td className="px-5 py-3.5 text-[#57534E]">
                          {new Date(inv.periodStart).toLocaleDateString('en-IN')} – {new Date(inv.periodEnd).toLocaleDateString('en-IN')}
                        </td>
                        <td className="px-5 py-3.5 text-right font-medium text-[#292524]">
                          {inv.billableMinutes} mins
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#57534E]">
                          ₹{inv.subtotalInr.toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-right text-[#57534E]">
                          ₹{inv.taxInr.toFixed(2)} ({inv.taxRatePercent}%)
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-[#292524]">
                          ₹{inv.totalAmountInr.toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              inv.status === 'DEMO_PAID'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right space-x-2">
                          <a
                            href={`/api/billing/demo/invoices/${inv.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF6A00] hover:text-[#E85D00] bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-200"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download PDF</span>
                          </a>

                          {inv.status !== 'DEMO_PAID' && (
                            <button
                              type="button"
                              disabled={simulatingPaymentId === inv.id}
                              onClick={() => handleSimulateDemoPayment(inv.id, inv.totalAmountInr)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{simulatingPaymentId === inv.id ? 'Settling...' : 'Simulate Pay'}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Demo Payment History Table */}
          <div className="bg-white rounded-2xl border border-[#E7E0D5] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E7E0D5]">
              <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2">
                <History className="w-4 h-4 text-[#FF6A00]" />
                Demo Payment History (Sample Reference IDs)
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Decorative sample transaction receipts. Zero funds debited from bank or customer cards.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F5F0] text-[#78716C] border-b border-[#E7E0D5]">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Payment Date</th>
                    <th className="px-5 py-3 font-semibold">Demo Invoice #</th>
                    <th className="px-5 py-3 font-semibold">Payment Method</th>
                    <th className="px-5 py-3 font-semibold">Reference ID</th>
                    <th className="px-5 py-3 font-semibold text-right">Amount (INR)</th>
                    <th className="px-5 py-3 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D5]">
                  {(demoData?.demoPayments || []).map((p: any) => (
                    <tr key={p.id} className="hover:bg-[#F7F5F0]/60 transition-colors">
                      <td className="px-5 py-3.5 text-[#57534E]">
                        {new Date(p.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#292524]">
                        {p.demoInvoiceNumber || 'SAMPLE-01'}
                      </td>
                      <td className="px-5 py-3.5 text-[#57534E]">
                        {p.paymentMethod}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-stone-600 font-semibold">
                        {p.paymentReference}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-[#292524]">
                        ₹{Number(p.amountInr).toFixed(2)}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" />
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
