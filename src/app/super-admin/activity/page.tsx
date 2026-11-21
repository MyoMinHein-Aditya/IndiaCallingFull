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
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-xs text-neutral-400">Loading Activity Telemetry...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-slate-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Cross-Organization Activity Monitoring
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Live Health
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Real-time platform activity, tenant throughput counters, and underlying telephony infrastructure status.
          </p>
        </div>
        <button
          onClick={loadActivity}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 shadow-2xs transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#FF6A00] ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Activity
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Calls Today</span>
            <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-[#FF6A00] border border-orange-200/60">
              <PhoneCall className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{data?.summary.callsToday.toLocaleString() || '0'}</p>
          <p className="mt-1 text-xs text-slate-500">Initiated since 00:00 IST</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">7-Day Calls</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-200/60">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-600">{data?.summary.callsLast7Days.toLocaleString() || '0'}</p>
          <p className="mt-1 text-xs text-slate-500">Weekly platform volume</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Active Campaigns</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600 border border-amber-200/60">
              <Megaphone className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{data?.summary.activeCampaigns || '0'}</p>
          <p className="mt-1 text-xs text-slate-500">Running across all organizations</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-slate-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">AI Agents Active</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-600 border border-sky-200/60">
              <Bot className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-sky-600">{data?.summary.totalAgents || '0'}</p>
          <p className="mt-1 text-xs text-slate-500">Configured client agents</p>
        </div>
      </div>

      {/* System Health Section */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm text-slate-900">
        <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Server className="h-4 w-4 text-[#FF6A00]" />
          Core Platform Component Health
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data?.systemHealth.map((comp, idx) => (
            <div key={idx} className="flex items-start justify-between p-4 rounded-xl border border-slate-200 bg-slate-50">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-900">{comp.component}</span>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    comp.status === 'OPERATIONAL'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}>
                    {comp.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">{comp.description}</p>
              </div>
              <span className="text-[11px] text-slate-800 font-mono bg-white border border-slate-200 px-2 py-1 rounded shadow-2xs">
                {comp.latencyMs}ms
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Tenant Activity Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-sm text-slate-900">
        <div className="p-5 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Organization Call Volume Distribution</h3>
            <p className="text-xs text-slate-500 mt-0.5">Aggregated dispatch counters per customer tenant (Strict Zero-PII)</p>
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
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Industry</th>
                <th className="py-3 px-4 text-right">Total Calls</th>
                <th className="py-3 px-4 text-right">Completed</th>
                <th className="py-3 px-4 text-right">Failed</th>
                <th className="py-3 px-4 text-right">Duration (Mins)</th>
                <th className="py-3 px-4 text-right">Last Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {data?.orgActivity && data.orgActivity.length > 0 ? (
                data.orgActivity.map((org) => (
                  <tr key={org.organizationId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#FF6A00] shrink-0" />
                        <div>
                          <p className="font-bold text-slate-900">{org.organizationName}</p>
                          <p className="text-[10px] text-slate-500 font-mono">{org.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{org.industry}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900">{org.totalCalls.toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-600">{org.completedCalls.toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-rose-600">{org.failedCalls.toLocaleString()}</td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-900">{org.durationMinutes.toLocaleString()} min</td>
                    <td className="py-3.5 px-4 text-right text-slate-500">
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
