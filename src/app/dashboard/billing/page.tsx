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
  ExternalLink,
} from 'lucide-react';

interface BillingSummary {
  billingMode: string;
  billingCycle: string;
  telephonyRatePerMin: number;
  unbilledUsage: number;
  unbilledMinutes: number;
  creditLimit: number;
  callingSuspended: boolean;
  suspensionReason?: string;
  totalSpent: number;
  totalCalls: number;
  completedCalls: number;
  totalBillableMinutes: number;
  cycleStart?: string;
  cycleEnd?: string;
}

interface Transaction {
  id: string;
  type: string;
  amountInr: number;
  balanceAfterInr: number;
  reference_id: string;
  description: string;
  created_at: string;
}

export default function BillingPage() {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatingInvoice, setGeneratingInvoice] = useState(false);
  const [invoiceMsg, setInvoiceMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchBillingData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [billRes, txRes] = await Promise.all([
        fetch('/api/billing'),
        fetch('/api/billing/transactions?limit=25'),
      ]);

      if (!billRes.ok) throw new Error('Failed to load billing metrics');
      const billData = await billRes.json();
      setSummary(billData);

      if (txRes.ok) {
        const txData = await txRes.json();
        setTransactions(txData.transactions || []);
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

      setInvoiceMsg({ text: data.message || 'Invoice generated successfully', type: 'success' });
      fetchBillingData();
    } catch (err: any) {
      setInvoiceMsg({ text: err.message || 'Error generating invoice', type: 'error' });
    } finally {
      setGeneratingInvoice(false);
    }
  };

  const unbilled = summary?.unbilledUsage || 0;
  const creditLimit = summary?.creditLimit || 25000;
  const usagePercent = Math.min(100, Math.round((unbilled / creditLimit) * 100));

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">Postpaid Usage & Billing</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold tracking-wide">
              PAY-AS-YOU-GO
            </span>
          </div>
          <p className="text-sm text-zinc-400 mt-1">
            Usage-based postpaid model. Calls accumulate in your unbilled ledger and are invoiced at cycle close.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchBillingData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 text-xs font-medium transition-colors"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/dashboard/billing/invoices"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold transition-colors"
          >
            <Receipt className="w-4 h-4 text-brand" />
            Tax Invoices & Receipts
          </Link>
        </div>
      </div>

      {invoiceMsg && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center justify-between ${
            invoiceMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span>{invoiceMsg.text}</span>
          <button onClick={() => setInvoiceMsg(null)} className="text-xs underline hover:no-underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Access Status Banner */}
      <div
        className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          summary?.callingSuspended
            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            : 'bg-emerald-500/5 border-emerald-500/20 text-emerald-200'
        }`}
      >
        <div className="flex items-start gap-3">
          {summary?.callingSuspended ? (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-semibold text-sm text-white flex items-center gap-2">
              {summary?.callingSuspended ? 'Calling Access Suspended' : 'Calling Access Active — Postpaid Unlimited'}
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {summary?.callingSuspended
                ? summary?.suspensionReason || 'Outbound calling is suspended due to an overdue invoice.'
                : 'Zero prepaid balance required. Calls proceed freely; usage is invoiced at cycle close.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleGenerateInvoice}
            disabled={generatingInvoice || unbilled <= 0}
            className="px-3.5 py-1.5 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-xs font-semibold text-white transition-colors flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-zinc-300" />
            {generatingInvoice ? 'Generating...' : 'Close Cycle & Invoice Now'}
          </button>
        </div>
      </div>

      {/* Postpaid Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Unbilled Usage */}
        <div className="p-5 rounded-xl border border-zinc-800 bg-zinc-900/60 relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Current Unbilled Usage</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">
            ₹{unbilled.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-zinc-400 mt-1 flex items-center gap-1">
            <span>{summary?.unbilledMinutes || 0} billable minutes accumulated</span>
          </div>
        </div>

        {/* Telephony Rate */}
        <div className="p-5 rounded-xl border border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Telephony Rate</span>
            <PhoneCall className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">
            ₹{(summary?.telephonyRatePerMin || 3.5).toFixed(2)}
            <span className="text-xs font-normal text-zinc-400"> / min</span>
          </div>
          <div className="text-xs text-zinc-400 mt-1">Flat usage rate. ₹0 for unanswered calls.</div>
        </div>

        {/* Credit Limit & Capacity */}
        <div className="p-5 rounded-xl border border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Credit Limit</span>
            <CreditCard className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">
            ₹{creditLimit.toLocaleString('en-IN')}
          </div>
          {/* Progress Bar */}
          <div className="mt-2">
            <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  usagePercent > 80 ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
              <span>{usagePercent}% utilized</span>
              <span>₹{(creditLimit - unbilled).toFixed(2)} remaining</span>
            </div>
          </div>
        </div>

        {/* Billing Cycle */}
        <div className="p-5 rounded-xl border border-zinc-800 bg-zinc-900/60">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Billing Cycle</span>
            <Calendar className="w-4 h-4 text-brand" />
          </div>
          <div className="text-lg font-semibold text-white mt-2">
            {summary?.billingCycle || 'MONTHLY'}
          </div>
          <div className="text-xs text-zinc-400 mt-1">
            {summary?.cycleStart && summary?.cycleEnd ? (
              <span>
                {new Date(summary.cycleStart).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} –{' '}
                {new Date(summary.cycleEnd).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </span>
            ) : (
              '1st – End of Month'
            )}
          </div>
        </div>
      </div>

      {/* Aggregate Lifetime Metrics */}
      <div className="p-6 rounded-2xl border border-zinc-800 bg-zinc-900/40">
        <h2 className="text-sm font-semibold text-zinc-200 mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4 text-zinc-400" />
          Lifetime Platform Statistics
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div className="p-3 bg-zinc-950/50 rounded-xl border border-zinc-800/80">
            <div className="text-xs text-zinc-400">Total Calls Dispatched</div>
            <div className="text-xl font-bold text-white mt-1">{summary?.totalCalls || 0}</div>
          </div>
          <div className="p-3 bg-zinc-950/50 rounded-xl border border-zinc-800/80">
            <div className="text-xs text-zinc-400">Connected Calls</div>
            <div className="text-xl font-bold text-emerald-400 mt-1">{summary?.completedCalls || 0}</div>
          </div>
          <div className="p-3 bg-zinc-950/50 rounded-xl border border-zinc-800/80">
            <div className="text-xs text-zinc-400">Total Billable Minutes</div>
            <div className="text-xl font-bold text-white mt-1">{summary?.totalBillableMinutes || 0} min</div>
          </div>
          <div className="p-3 bg-zinc-950/50 rounded-xl border border-zinc-800/80">
            <div className="text-xs text-zinc-400">Lifetime Telephony Spent</div>
            <div className="text-xl font-bold text-white mt-1">
              ₹{(summary?.totalSpent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>
      </div>

      {/* Usage Ledger */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Call Usage Ledger</h2>
            <p className="text-xs text-zinc-400">Itemized telephony usage recorded per completed call</p>
          </div>
          <Link
            href="/dashboard/calls"
            className="text-xs text-brand hover:underline flex items-center gap-1 font-medium"
          >
            View Call Transcripts
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-900/90 text-zinc-400 border-b border-zinc-800 font-medium">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Event Type</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Usage Charge</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50 text-zinc-300">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-zinc-500">
                      No call usage recorded yet. Make calls from Agent Studio to accumulate usage.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                        {new Date(tx.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-300 text-[10px] font-medium">
                          {tx.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-md truncate text-zinc-300">{tx.description}</td>
                      <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                        ₹{Math.abs(parseFloat(tx.amountInr as any || 0)).toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" />
                          Recorded
                        </span>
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
