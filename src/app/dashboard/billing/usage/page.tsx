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
} from 'lucide-react';

export default function UsageHistoryPage() {
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsage = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/calls?limit=100');
      if (!res.ok) throw new Error('Failed to load usage history');
      const data = await res.json();
      setCalls(data.calls || []);
    } catch (err: any) {
      setError(err.message || 'Error loading usage');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsage();
  }, []);

  const totalBillableSecs = calls.reduce((acc, c) => acc + (c.duration_seconds || 0), 0);
  const totalBillableMins = Math.ceil(totalBillableSecs / 60);
  const totalCost = calls.reduce((acc, c) => acc + (c.billableAmountInr || 0), 0);

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-zinc-400">
        <Link href="/dashboard/billing" className="hover:text-white flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Billing
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Telephony Usage</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <History className="w-6 h-6 text-brand" />
            Telephony Usage & Call-Wise Deductions
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Exact call durations, billed minutes (rounded up to nearest whole minute), and verified charges at ₹3.50/min.
          </p>
        </div>

        <button
          onClick={fetchUsage}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center gap-2"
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

      {/* Aggregate Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-zinc-800 bg-[#121215]">
          <div className="text-xs text-zinc-400">Total Billable Seconds</div>
          <div className="text-2xl font-bold text-white mt-1 font-mono">{totalBillableSecs}s</div>
          <div className="text-[11px] text-zinc-500 mt-1">Sum of connected voice time</div>
        </div>

        <div className="p-4 rounded-xl border border-zinc-800 bg-[#121215]">
          <div className="text-xs text-zinc-400">Billed Minutes</div>
          <div className="text-2xl font-bold text-brand mt-1 font-mono">{totalBillableMins} min</div>
          <div className="text-[11px] text-zinc-500 mt-1">Per-minute rounding applied</div>
        </div>

        <div className="p-4 rounded-xl border border-zinc-800 bg-[#121215]">
          <div className="text-xs text-zinc-400">Telephony Expenditure</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1 font-mono">₹{totalCost.toFixed(2)}</div>
          <div className="text-[11px] text-zinc-500 mt-1">At statutory ₹3.50/min rate</div>
        </div>
      </div>

      {/* Detailed Call Deductions Table */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-brand animate-spin" />
          <p className="text-sm text-zinc-400">Loading call usage...</p>
        </div>
      ) : calls.length === 0 ? (
        <div className="py-16 text-center border border-zinc-800 rounded-xl bg-zinc-900/20 text-xs text-zinc-500">
          No telephony usage recorded yet.
        </div>
      ) : (
        <div className="border border-zinc-800 rounded-xl overflow-hidden bg-[#121215]">
          <table className="w-full text-xs text-left">
            <thead className="bg-zinc-900/80 text-zinc-400 border-b border-zinc-800 uppercase font-semibold text-[10px]">
              <tr>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Agent</th>
                <th className="py-3 px-4">Raw Duration</th>
                <th className="py-3 px-4">Billed Min</th>
                <th className="py-3 px-4">Rate</th>
                <th className="py-3 px-4 text-right">Deducted Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {calls.map((call) => {
                const billedMin = call.duration_seconds > 0 ? Math.ceil(call.duration_seconds / 60) : 0;
                return (
                  <tr key={call.id} className="hover:bg-zinc-800/30 text-zinc-300">
                    <td className="py-3 px-4 text-zinc-500 whitespace-nowrap">
                      {call.start_time ? new Date(call.start_time).toLocaleString() : 'Recent'}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-white whitespace-nowrap">
                      {call.maskedPhone}
                    </td>
                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                      {call.agent_name || 'AI Voice'}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-300 whitespace-nowrap">
                      {call.duration_seconds}s
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-300 whitespace-nowrap">
                      {billedMin} min
                    </td>
                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                      ₹3.50/m
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                      ₹{call.billableAmountInr.toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
