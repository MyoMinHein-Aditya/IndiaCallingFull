'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  PhoneCall,
  CheckCircle2,
  XCircle,
  Server,
  RefreshCw,
  Building2,
  Bot,
  Megaphone,
  Clock,
  ShieldCheck
} from 'lucide-react';

interface ActivityData {
  summary: {
    callsToday: number;
    callsLast7Days: number;
    activeCampaigns: number;
    totalAgents: number;
  };
  orgActivity: Array<{
    organizationId: string;
    organizationName: string;
    slug: string;
    industry: string;
    totalCalls: number;
    completedCalls: number;
    failedCalls: number;
    durationMinutes: number;
    lastActivityAt?: string;
  }>;
  systemHealth: Array<{
    component: string;
    status: 'OPERATIONAL' | 'DEGRADED' | 'DOWN';
    latencyMs: number;
    description: string;
  }>;
}

export default function SuperAdminActivityPage() {
  const [data, setData] = useState<ActivityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadActivity() {
    try {
      setRefreshing(true);
      setError(null);
      const res = await fetch('/api/super-admin/activity');
      if (!res.ok) throw new Error('Failed to load activity telemetry');
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Error fetching activity');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadActivity();
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
          <p className="text-xs text-slate-400">Loading Activity Telemetry...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Cross-Organization Activity Monitoring</h2>
          <p className="text-xs text-slate-400 mt-1">
            Real-time platform activity, tenant throughput counters, and underlying infrastructure status (Zero-PII).
          </p>
        </div>
        <button
          onClick={loadActivity}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:bg-slate-700 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Activity
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-800/40 bg-red-950/20 p-4 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Calls Today</span>
            <PhoneCall className="h-5 w-5 text-indigo-400" />
          </div>
          <p className="mt-3 text-2xl font-black text-white">{data?.summary.callsToday.toLocaleString() || '0'}</p>
          <p className="mt-1 text-xs text-slate-500">Initiated since 00:00 IST</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">7-Day Calls</span>
            <Activity className="h-5 w-5 text-emerald-400" />
          </div>
          <p className="mt-3 text-2xl font-black text-white">{data?.summary.callsLast7Days.toLocaleString() || '0'}</p>
          <p className="mt-1 text-xs text-slate-500">Weekly platform volume</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active Campaigns</span>
            <Megaphone className="h-5 w-5 text-amber-400" />
          </div>
          <p className="mt-3 text-2xl font-black text-white">{data?.summary.activeCampaigns || '0'}</p>
          <p className="mt-1 text-xs text-slate-500">Running across all organizations</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">AI Agents Active</span>
            <Bot className="h-5 w-5 text-cyan-400" />
          </div>
          <p className="mt-3 text-2xl font-black text-white">{data?.summary.totalAgents || '0'}</p>
          <p className="mt-1 text-xs text-slate-500">Deployed customer agents</p>
        </div>
      </div>

      {/* System Health Section */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur">
        <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
          <Server className="h-4 w-4 text-indigo-400" />
          Core Platform Component Health
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.systemHealth.map((comp, idx) => (
            <div key={idx} className="flex items-start justify-between p-4 rounded-xl border border-slate-800/80 bg-slate-950/40">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white">{comp.component}</span>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    comp.status === 'OPERATIONAL'
                      ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800'
                      : 'bg-amber-950/80 text-amber-400 border border-amber-800'
                  }`}>
                    {comp.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">{comp.description}</p>
              </div>
              <span className="text-[11px] text-slate-400 font-mono bg-slate-800/60 px-2 py-1 rounded">
                {comp.latencyMs}ms
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Tenant Activity Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Organization Call Volume Distribution</h3>
            <p className="text-xs text-slate-400 mt-0.5">Aggregated dispatch counters per customer tenant (Strict Zero-PII)</p>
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
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Industry</th>
                <th className="py-3 px-4 text-right">Total Calls</th>
                <th className="py-3 px-4 text-right">Completed</th>
                <th className="py-3 px-4 text-right">Failed</th>
                <th className="py-3 px-4 text-right">Duration (Mins)</th>
                <th className="py-3 px-4 text-right">Last Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {data?.orgActivity && data.orgActivity.length > 0 ? (
                data.orgActivity.map((org) => (
                  <tr key={org.organizationId} className="hover:bg-slate-800/30 transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                        <div>
                          <p className="font-semibold text-white">{org.organizationName}</p>
                          <p className="text-[10px] text-slate-500 font-mono">{org.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">{org.industry}</td>
                    <td className="py-3.5 px-4 text-right font-medium text-white">{org.totalCalls.toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-right font-medium text-emerald-400">{org.completedCalls.toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-right font-medium text-rose-400">{org.failedCalls.toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-right text-slate-300">{org.durationMinutes.toLocaleString()} min</td>
                    <td className="py-3.5 px-4 text-right text-slate-400">
                      {org.lastActivityAt ? new Date(org.lastActivityAt).toLocaleDateString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'No calls yet'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No active call activity recorded yet.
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
