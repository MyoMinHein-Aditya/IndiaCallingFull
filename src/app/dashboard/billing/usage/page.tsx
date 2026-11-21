'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  History,
  ArrowLeft,
  RotateCw,
  PhoneCall,
  Clock,
  Calendar,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';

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

  const fetchUsage = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/billing/usage?limit=100');
      if (!res.ok) throw new Error('Failed to load call usage history');
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Error loading usage');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsage();
  }, []);

  const totalBillableSecs = data?.totalBillableSeconds || 0;
  const totalBillableMins = data?.totalBillableMinutes || 0;
  const totalCost = data?.totalExpenditure || 0;
  const calls = data?.calls || [];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-500">
        <Link href="/dashboard/billing" className="hover:text-neutral-900 flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Billing
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Call-Wise Usage History</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <History className="w-6 h-6 text-brand" />
            Telephony & Voice AI Call Usage History
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Call durations, billable minutes, and server-settled usage amounts. Unanswered or failed calls incur ₹0.00.
          </p>
        </div>

        <button
          onClick={fetchUsage}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium rounded-lg bg-neutral-100 hover:bg-zinc-700 text-neutral-700 flex items-center gap-2 transition-colors"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Aggregate Cards computed directly by server billing engine */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="text-xs text-neutral-500">Total Billable Seconds</div>
          <div className="text-2xl font-bold text-neutral-900 mt-1 font-mono">{totalBillableSecs}s</div>
          <div className="text-[11px] text-neutral-400 mt-1">Sum of verified connected voice time</div>
        </div>

        <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="text-xs text-neutral-500">Total Billable Minutes</div>
          <div className="text-2xl font-bold text-brand mt-1 font-mono">{totalBillableMins} min</div>
          <div className="text-[11px] text-neutral-400 mt-1">Commercial per-started-minute increments</div>
        </div>

        <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="text-xs text-neutral-500">Total Telephony Expenditure</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1 font-mono">₹{totalCost.toFixed(2)}</div>
          <div className="text-[11px] text-neutral-400 mt-1">Pre-tax accumulated usage</div>
        </div>
      </div>

      {/* Detailed Call Table */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-brand animate-spin" />
          <p className="text-sm text-neutral-500">Loading call usage history from server...</p>
        </div>
      ) : calls.length === 0 ? (
        <div className="py-16 text-center border border-[#E5E7EB] rounded-xl bg-[#F4F5F7]/20 text-xs text-neutral-400">
          No telephony usage recorded yet. Calls will appear here once connected.
        </div>
      ) : (
        <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F4F5F7] text-neutral-500 border-b border-[#E5E7EB] uppercase font-semibold text-[10px]">
              <tr>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Agent</th>
                <th className="py-3 px-4">Call Duration</th>
                <th className="py-3 px-4">Billable Minutes</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Billing Status</th>
                <th className="py-3 px-4 text-right">Usage Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {calls.map((call) => (
                <tr key={call.id} className="hover:bg-neutral-100/30 text-neutral-700">
                  <td className="py-3 px-4 text-neutral-500 whitespace-nowrap">
                    {call.startTime ? new Date(call.startTime).toLocaleString('en-IN') : 'Recent'}
                  </td>
                  <td className="py-3 px-4 font-mono font-medium text-neutral-900 whitespace-nowrap">
                    {call.recipientPhone}
                  </td>
                  <td className="py-3 px-4 text-neutral-500 whitespace-nowrap">
                    {call.agentName}
                  </td>
                  <td className="py-3 px-4 font-mono text-neutral-700 whitespace-nowrap">
                    {call.durationSeconds}s
                  </td>
                  <td className="py-3 px-4 font-mono text-neutral-700 whitespace-nowrap">
                    {call.billableMinutes} min
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      call.status === 'COMPLETED'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : 'bg-neutral-100 text-neutral-500'
                    }`}>
                      {call.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      call.billingStatus === 'INVOICED'
                        ? 'bg-blue-500/10 text-blue-400'
                        : 'bg-amber-500/10 text-amber-400'
                    }`}>
                      {call.billingStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-neutral-900 whitespace-nowrap">
                    ₹{call.billableAmountInr.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
