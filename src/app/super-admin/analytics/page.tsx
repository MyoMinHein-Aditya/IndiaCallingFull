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
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-xs text-neutral-400">Loading Platform Analytics...</p>
        </div>
      </div>
    );
  }

  const maxHourlyCalls = Math.max(...(data?.hourlyDistribution.map(h => h.calls) || [1]), 1);

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-slate-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Platform Usage Analytics</h2>
          <p className="text-xs text-slate-500 mt-1">
            Aggregated telephony metrics, gross margin breakdown, and platform traffic distributions.
          </p>
        </div>
        <button
          onClick={loadAnalytics}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 shadow-2xs transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-[#FF6A00]' : 'text-slate-400'}`} />
          Refresh Analytics
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Financial & Unit Economics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Revenue</span>
            <div className="h-8 w-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-200/60">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            ₹{data?.telephony.costVsRevenue.totalBilledInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Gross customer billings</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Telephony Cost</span>
            <div className="h-8 w-8 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600 border border-rose-200/60">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            ₹{data?.telephony.costVsRevenue.totalCostInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Underlying provider costs</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Gross Margin</span>
            <div className="h-8 w-8 rounded-lg bg-orange-50 flex items-center justify-center text-[#FF6A00] border border-orange-200/60">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#FF6A00]">
            ₹{data?.telephony.costVsRevenue.grossMarginInr.toLocaleString('en-IN', { minimumFractionDigits: 2 }) || '0.00'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Platform operational margin</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Margin Percentage</span>
            <div className="h-8 w-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600 border border-amber-200/60">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-amber-600">
            {data?.telephony.costVsRevenue.grossMarginPercent || 0}%
          </p>
          <p className="mt-1 text-xs text-slate-500">Effective margin rate</p>
        </div>
      </div>

      {/* Hourly Traffic Distribution */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm text-slate-900">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#FF6A00]" />
              24-Hour Call Traffic Distribution (IST)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Aggregate dispatch volume distributed by hour of the day</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200">
            <Clock className="h-3 w-3 text-[#FF6A00]" />
            09:00 - 21:00 Compliant Window
          </span>
        </div>

        <div className="h-44 flex items-end gap-1.5 sm:gap-2 pt-6">
          {data?.hourlyDistribution.map(item => {
            const pct = Math.round((item.calls / maxHourlyCalls) * 100);
            return (
              <div key={item.hour} className="flex-1 flex flex-col items-center gap-2 group relative">
                {/* Tooltip */}
                <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[10px] py-0.5 px-1.5 rounded pointer-events-none whitespace-nowrap z-10 shadow-md">
                  {item.hour.toString().padStart(2, '0')}:00 — {item.calls} calls
                </div>
                {/* Bar */}
                <div className="w-full bg-slate-100 rounded-t h-32 flex items-end overflow-hidden border-b border-slate-200">
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full transition-all duration-500 rounded-t ${
                      item.hour >= 9 && item.hour < 21
                        ? 'bg-gradient-to-t from-[#FF6A00] to-[#FFA040]'
                        : 'bg-slate-300'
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
      <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-sm text-slate-900">
        <div className="p-5 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <PieChart className="h-4 w-4 text-emerald-600" />
              Volume by Customer Industry Sector
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Calls and billable duration segmented across customer verticals</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Zero-PII Privacy Enforced
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold border-b border-slate-200 text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Industry Vertical</th>
                <th className="py-3 px-4 text-right">Total Calls</th>
                <th className="py-3 px-4 text-right">Duration (Minutes)</th>
                <th className="py-3 px-4 text-right">Avg Call Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {data?.industryBreakdown && data.industryBreakdown.length > 0 ? (
                data.industryBreakdown.map((ind, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{ind.industry}</td>
                    <td className="py-3.5 px-4 text-right text-slate-700 font-semibold">{ind.calls.toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-right text-[#FF6A00] font-bold">{ind.minutes.toLocaleString()} min</td>
                    <td className="py-3.5 px-4 text-right text-slate-500">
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
