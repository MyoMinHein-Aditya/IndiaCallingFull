'use client';

import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  Clock,
  IndianRupee,
  PieChart,
  BarChart3,
  RefreshCw,
  Percent,
  Layers,
  ShieldCheck
} from 'lucide-react';

interface AnalyticsData {
  telephony: {
    totalDurationMinutes: number;
    avgDurationSeconds: number;
    totalBillableMinutes: number;
    costVsRevenue: {
      totalCostInr: number;
      totalBilledInr: number;
      grossMarginInr: number;
      grossMarginPercent: number;
    };
  };
  hourlyDistribution: Array<{ hour: number; calls: number }>;
  industryBreakdown: Array<{ industry: string; calls: number; minutes: number }>;
}

export default function SuperAdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadAnalytics() {
    try {
      setRefreshing(true);
      setError(null);
      const res = await fetch('/api/super-admin/analytics');
      if (!res.ok) throw new Error('Failed to load usage analytics');
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Error fetching analytics');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
          <p className="text-xs text-slate-400">Loading Platform Analytics...</p>
        </div>
      </div>
    );
  }

  const maxHourlyCalls = Math.max(...(data?.hourlyDistribution.map(h => h.calls) || [1]), 1);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Platform Usage Analytics</h2>
          <p className="text-xs text-slate-400 mt-1">
            Aggregated telephony metrics, gross margin breakdown, and platform traffic distributions.
          </p>
        </div>
        <button
          onClick={loadAnalytics}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:bg-slate-700 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Analytics
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-800/40 bg-red-950/20 p-4 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Financial & Unit Economics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Revenue</span>
            <IndianRupee className="h-5 w-5 text-emerald-400" />
          </div>
          <p className="mt-3 text-2xl font-black text-white">
            ₹{data?.telephony.costVsRevenue.totalBilledInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Gross customer billings</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Telephony Cost</span>
            <Layers className="h-5 w-5 text-rose-400" />
          </div>
          <p className="mt-3 text-2xl font-black text-white">
            ₹{data?.telephony.costVsRevenue.totalCostInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Underlying provider costs</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Gross Margin</span>
            <TrendingUp className="h-5 w-5 text-indigo-400" />
          </div>
          <p className="mt-3 text-2xl font-black text-white">
            ₹{data?.telephony.costVsRevenue.grossMarginInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Platform operational margin</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Margin Percentage</span>
            <Percent className="h-5 w-5 text-amber-400" />
          </div>
          <p className="mt-3 text-2xl font-black text-white">
            {data?.telephony.costVsRevenue.grossMarginPercent || 0}%
          </p>
          <p className="mt-1 text-xs text-slate-500">Effective margin rate</p>
        </div>
      </div>

      {/* Hourly Traffic Distribution */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-indigo-400" />
              24-Hour Call Traffic Distribution (IST)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Aggregate dispatch volume distributed by hour of the day</p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-md">
            <Clock className="h-3 w-3" />
            09:00 - 21:00 Compliant
          </span>
        </div>

        <div className="h-44 flex items-end gap-1.5 sm:gap-2 pt-6">
          {data?.hourlyDistribution.map(item => {
            const pct = Math.round((item.calls / maxHourlyCalls) * 100);
            return (
              <div key={item.hour} className="flex-1 flex flex-col items-center gap-2 group relative">
                {/* Tooltip */}
                <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 border border-slate-700 text-white text-[10px] py-0.5 px-1.5 rounded pointer-events-none whitespace-nowrap z-10">
                  {item.hour.toString().padStart(2, '0')}:00 — {item.calls} calls
                </div>
                {/* Bar */}
                <div className="w-full bg-slate-800/80 rounded-t h-32 flex items-end overflow-hidden">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full transition-all duration-500 rounded-t ${
                      item.hour >= 9 && item.hour < 21
                        ? 'bg-gradient-to-t from-indigo-600 to-indigo-400'
                        : 'bg-slate-600/40'
                    }`}
                  />
                </div>
                <span className="text-[10px] text-slate-500 font-mono">
                  {item.hour % 3 === 0 ? item.hour.toString().padStart(2, '0') : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Industry Breakdown Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <PieChart className="h-4 w-4 text-emerald-400" />
              Volume by Customer Industry Sector
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Calls and billable duration segmented across customer verticals</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-900/50 px-2.5 py-1 rounded-full font-medium">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero-PII Privacy Enforced
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 uppercase font-semibold border-b border-slate-800 text-[11px]">
              <tr>
                <th className="py-3 px-4">Industry Vertical</th>
                <th className="py-3 px-4 text-right">Total Calls</th>
                <th className="py-3 px-4 text-right">Duration (Minutes)</th>
                <th className="py-3 px-4 text-right">Avg Call Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {data?.industryBreakdown && data.industryBreakdown.length > 0 ? (
                data.industryBreakdown.map((ind, idx) => (
                  <tr key={idx} className="hover:bg-slate-800/30 transition">
                    <td className="py-3 px-4 font-semibold text-white">{ind.industry}</td>
                    <td className="py-3 px-4 text-right text-slate-200">{ind.calls.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right text-indigo-400 font-medium">{ind.minutes.toLocaleString()} min</td>
                    <td className="py-3 px-4 text-right text-slate-400">
                      {ind.calls > 0 ? Math.round((ind.minutes * 60) / ind.calls) : 0}s
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No industry vertical data recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
