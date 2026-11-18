'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  PhoneCall,
  Clock,
  IndianRupee,
  ShieldCheck,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  PauseCircle
} from 'lucide-react';

interface Metrics {
  organizations: {
    total: number;
    active: number;
    paused: number;
    deactivated: number;
  };
  dispatches: {
    total: number;
    successful: number;
    failed: number;
    inFlight: number;
    successRatePercent: number;
  };
  duration: {
    totalSeconds: number;
    totalMinutes: number;
  };
  billing: {
    totalBilledInr: number;
    totalPaidInr: number;
    totalOutstandingInr: number;
    netUnbilledUsageInr: number;
  };
  trends: {
    daily: Array<{ date: string; calls: number; durationMinutes: number; amountInr: number }>;
    weekly: Array<{ week: string; calls: number; durationMinutes: number }>;
    monthly: Array<{ month: string; calls: number; durationMinutes: number }>;
  };
}

export default function SuperAdminMonitoringPage() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  async function fetchMetrics() {
    try {
      setRefreshing(true);
      setError(null);
      const res = await fetch('/api/super-admin/monitoring');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to fetch platform metrics');
      }
      const data = await res.json();
      setMetrics(data);
    } catch (err: any) {
      setError(err.message || 'Error loading platform telemetry');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    fetchMetrics();
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
          <p className="text-xs text-slate-400">Loading Platform Telemetry...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header and Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Platform Monitoring & Telemetry</h2>
          <p className="text-xs text-slate-400 mt-1">
            Aggregated cross-organization operations, telephony volumes, and financial overview.
          </p>
        </div>
        <button
          onClick={fetchMetrics}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-200 border border-slate-700 transition self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Metrics
        </button>
      </div>

      {/* Privacy Shield Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-500/30 bg-indigo-950/20 p-4 text-xs text-indigo-300">
        <ShieldCheck className="h-5 w-5 flex-shrink-0 text-indigo-400 mt-0.5" />
        <div>
          <span className="font-semibold text-indigo-200">Zero-PII Privacy Shield Enforced:</span> Super Admin telemetry displays macro-aggregates across organizations only. Customer phone numbers, raw conversational transcripts, audio recordings, and private prompt instructions remain strictly isolated within individual tenant boundaries.
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-950/30 p-4 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Orgs */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Organizations</span>
            <Building2 className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {metrics?.organizations.total || 0}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="h-3 w-3" /> {metrics?.organizations.active || 0} Active
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-amber-400">
              <PauseCircle className="h-3 w-3" /> {metrics?.organizations.paused || 0} Paused
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-red-400">
              <XCircle className="h-3 w-3" /> {metrics?.organizations.deactivated || 0} Inactive
            </span>
          </div>
        </div>

        {/* Calls & Dispatches */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Total Call Dispatches</span>
            <PhoneCall className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {(metrics?.dispatches.total || 0).toLocaleString()}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="text-emerald-400 font-medium">
              {metrics?.dispatches.successRatePercent || 0}% Success
            </span>
            <span>•</span>
            <span className="text-slate-400">{metrics?.dispatches.successful || 0} Connected</span>
            <span>•</span>
            <span className="text-red-400">{metrics?.dispatches.failed || 0} Failed</span>
          </div>
        </div>

        {/* Telephony Duration */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Aggregate Call Duration</span>
            <Clock className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {(metrics?.duration.totalMinutes || 0).toLocaleString()} <span className="text-sm font-normal text-slate-400">mins</span>
          </div>
          <div className="mt-3 text-[11px] text-slate-400">
            Total Telephony: ~{((metrics?.duration.totalMinutes || 0) / 60).toFixed(1)} billed hours across platform
          </div>
        </div>

        {/* Financial Aggregates */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Platform Billing Volume</span>
            <IndianRupee className="h-4 w-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            ₹{(metrics?.billing.totalBilledInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
            <span className="text-emerald-400">
              ₹{(metrics?.billing.totalPaidInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} Paid
            </span>
            <span>•</span>
            <span className="text-amber-400">
              ₹{(metrics?.billing.totalOutstandingInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} Due
            </span>
          </div>
        </div>
      </div>

      {/* Dispatches & Telephony Trends Chart & Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-400" />
              Telephony Activity Trends
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Historical call dispatches and usage distribution</p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-950 p-1 border border-slate-800">
            {(['daily', 'weekly', 'monthly'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setTimeframe(tab)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                  timeframe === tab
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Timeline Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                <th className="pb-3 px-3">Period</th>
                <th className="pb-3 px-3">Total Dispatches</th>
                <th className="pb-3 px-3">Duration (Mins)</th>
                {timeframe === 'daily' && <th className="pb-3 px-3">Usage Amount (₹)</th>}
                <th className="pb-3 px-3">Intensity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {timeframe === 'daily' &&
                (metrics?.trends.daily || []).map((row) => (
                  <tr key={row.date} className="hover:bg-slate-800/30 transition">
                    <td className="py-2.5 px-3 font-medium text-slate-200">{row.date}</td>
                    <td className="py-2.5 px-3 text-slate-300 font-semibold">{row.calls} calls</td>
                    <td className="py-2.5 px-3 text-slate-400">{row.durationMinutes}m</td>
                    <td className="py-2.5 px-3 text-emerald-400">₹{row.amountInr.toFixed(2)}</td>
                    <td className="py-2.5 px-3">
                      <div className="h-2 w-28 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(5, (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}

              {timeframe === 'weekly' &&
                (metrics?.trends.weekly || []).map((row) => (
                  <tr key={row.week} className="hover:bg-slate-800/30 transition">
                    <td className="py-2.5 px-3 font-medium text-slate-200">{row.week}</td>
                    <td className="py-2.5 px-3 text-slate-300 font-semibold">{row.calls} calls</td>
                    <td className="py-2.5 px-3 text-slate-400">{row.durationMinutes}m</td>
                    <td className="py-2.5 px-3">
                      <div className="h-2 w-28 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(5, (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}

              {timeframe === 'monthly' &&
                (metrics?.trends.monthly || []).map((row) => (
                  <tr key={row.month} className="hover:bg-slate-800/30 transition">
                    <td className="py-2.5 px-3 font-medium text-slate-200">{row.month}</td>
                    <td className="py-2.5 px-3 text-slate-300 font-semibold">{row.calls} calls</td>
                    <td className="py-2.5 px-3 text-slate-400">{row.durationMinutes}m</td>
                    <td className="py-2.5 px-3">
                      <div className="h-2 w-28 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(5, (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}

              {((timeframe === 'daily' && (!metrics?.trends.daily || metrics.trends.daily.length === 0)) ||
                (timeframe === 'weekly' && (!metrics?.trends.weekly || metrics.trends.weekly.length === 0)) ||
                (timeframe === 'monthly' && (!metrics?.trends.monthly || metrics.trends.monthly.length === 0))) && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No trend activity recorded for this timeframe yet.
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
