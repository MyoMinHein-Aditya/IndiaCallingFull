'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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
  PauseCircle,
  Bot,
  Sparkles,
  FileText,
  Sliders,
  ChevronRight,
  ArrowUpRight
} from 'lucide-react';
import { SupportPromptConfigModal } from '@/components/super-admin/SupportPromptConfigModal';

interface OrganizationPricingItem {
  id: string;
  name: string;
  legalName: string;
  slug: string;
  industry: string;
  isActive: boolean;
  callingSuspended: boolean;
  telephonyRatePerMin: number;
  unbilledUsageInr: number;
  agentsCount: number;
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  totalDurationSeconds: number;
  totalDurationMinutes: number;
  billableMinutes: number;
  subtotalInr: number;
  taxInr: number;
  totalInvoicedInr: number;
  outstandingBalanceInr: number;
  invoicesCount: number;
}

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
  organizationPricingBreakdown: OrganizationPricingItem[];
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

  // Support Configuration Modal State
  const [supportOrg, setSupportOrg] = useState<{ id: string; name: string } | null>(null);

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
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-xs text-[#78716C]">Loading Platform Telemetry...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-[#292524]">
      {/* Header and Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E7E0D5] pb-5">
        <div>
          <h2 className="text-xl font-bold text-[#292524] tracking-tight flex items-center gap-2">
            Platform Monitoring & Telemetry
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Live System
            </span>
          </h2>
          <p className="text-xs text-[#78716C] mt-1">
            Centrally oversee cross-organization operations, per-organization pricing, and financial health.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchMetrics}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#F7F5F0] px-3.5 py-2 text-xs font-semibold text-[#292524] border border-[#E7E0D5] shadow-xs transition-colors self-start sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#FF6A00] ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Metrics
          </button>
        </div>
      </div>

      {/* Privacy Shield Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-900 shadow-xs">
        <ShieldCheck className="h-5 w-5 flex-shrink-0 text-emerald-600 mt-0.5" />
        <div>
          <span className="font-bold text-emerald-800">Zero-PII Privacy Shield Enforced:</span> Super Admin telemetry displays macro-aggregates and organization-level billing metrics. End-customer phone numbers, raw conversational transcripts, and audio recordings remain strictly protected within tenant silos.
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" /> {error}
        </div>
      )}

      {/* Top 4 KPI Cards (Platform-Wide Aggregates across all created organizations) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Orgs */}
        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#78716C] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Organizations</span>
            <div className="w-8 h-8 rounded-lg bg-[#FFF1E6] flex items-center justify-center text-[#FF6A00]">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#292524]">
            {metrics?.organizations.total || 0}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-[#78716C]">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <CheckCircle2 className="h-3 w-3" /> {metrics?.organizations.active || 0} Active
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
              <PauseCircle className="h-3 w-3" /> {metrics?.organizations.paused || 0} Paused
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
              <XCircle className="h-3 w-3" /> {metrics?.organizations.deactivated || 0} Inactive
            </span>
          </div>
        </div>

        {/* Total Call Dispatches */}
        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#78716C] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Call Dispatches</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <PhoneCall className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#292524]">
            {(metrics?.dispatches.total || 0).toLocaleString()}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-[#78716C]">
            <span className="text-emerald-700 font-semibold">
              {metrics?.dispatches.successRatePercent || 0}% Success
            </span>
            <span>•</span>
            <span>{metrics?.dispatches.successful || 0} Connected</span>
            <span>•</span>
            <span className="text-rose-600">{metrics?.dispatches.failed || 0} Failed</span>
          </div>
        </div>

        {/* Telephony Duration */}
        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#78716C] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Aggregate Call Duration</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-600">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#292524]">
            {(metrics?.duration.totalMinutes || 0).toLocaleString()}{' '}
            <span className="text-sm font-normal text-[#78716C]">mins</span>
          </div>
          <div className="mt-3 text-[11px] text-[#78716C]">
            Total Telephony: ~{((metrics?.duration.totalMinutes || 0) / 60).toFixed(1)} billed hours across platform
          </div>
        </div>

        {/* Financial Aggregates */}
        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#78716C] mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Platform Receivables</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#292524]">
            ₹{(metrics?.billing.totalOutstandingInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-[#78716C]">
            <span className="text-emerald-700 font-medium">
              ₹{(metrics?.billing.totalPaidInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} Paid
            </span>
            <span>•</span>
            <span className="text-sky-700 font-medium">
              ₹{(metrics?.billing.netUnbilledUsageInr || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} Unbilled
            </span>
          </div>
        </div>
      </div>

      {/* NEW CENTRAL SECTION: Organization-Wise Telephony & Pricing Breakdown */}
      <div className="rounded-2xl border border-[#E7E0D5] bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5 pb-4 border-b border-[#E7E0D5]">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#FFF1E6] flex items-center justify-center text-[#FF6A00]">
                <IndianRupee className="h-4 w-4" />
              </div>
              <h3 className="text-base font-bold text-[#292524]">
                Organization-Wise Telephony & Pricing Breakdown
              </h3>
            </div>
            <p className="text-xs text-[#78716C] mt-1">
              Per-organization billing rate, call volume, duration, subtotal, 18% GST, and outstanding receivables (1:1 aligned with Organization Portals).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/super-admin/billing"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F5F0] hover:bg-stone-200 text-xs font-semibold text-[#292524] border border-[#E7E0D5] transition-colors"
            >
              <span>Manage Invoices</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Organizations Pricing Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7E0D5] bg-[#F7F5F0] text-[#78716C] font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3 rounded-l-xl">Organization</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Agents</th>
                <th className="py-3 px-3">Calls (Disp/Conn)</th>
                <th className="py-3 px-3">Billable Mins</th>
                <th className="py-3 px-3">Rate / Min</th>
                <th className="py-3 px-3">Subtotal (₹)</th>
                <th className="py-3 px-3">GST (18%)</th>
                <th className="py-3 px-3">Outstanding (₹)</th>
                <th className="py-3 px-3 text-right rounded-r-xl">Support & Tuning</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D5]">
              {(metrics?.organizationPricingBreakdown || []).map((org) => {
                const isNexux = org.name.toLowerCase().includes('nexux');
                return (
                  <tr key={org.id} className="hover:bg-[#FAF7F2] transition-colors">
                    {/* Organization details */}
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-[#292524] text-xs">{org.name}</div>
                      <div className="text-[10px] text-[#78716C]">{org.industry}</div>
                    </td>

                    {/* Status badge */}
                    <td className="py-3.5 px-3">
                      {org.callingSuspended ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          Paused
                        </span>
                      ) : org.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          Inactive
                        </span>
                      )}
                    </td>

                    {/* Agents */}
                    <td className="py-3.5 px-3 font-semibold text-[#292524]">
                      {org.agentsCount} {org.agentsCount === 1 ? 'agent' : 'agents'}
                    </td>

                    {/* Calls */}
                    <td className="py-3.5 px-3">
                      <span className="font-semibold text-[#292524]">{org.totalCalls} calls</span>
                      <span className="text-[10px] text-[#78716C] block">
                        {org.successfulCalls} conn • {org.failedCalls} fail
                      </span>
                    </td>

                    {/* Billable Minutes */}
                    <td className="py-3.5 px-3 font-semibold text-[#292524]">
                      {org.billableMinutes} mins
                    </td>

                    {/* Rate */}
                    <td className="py-3.5 px-3 text-[#78716C]">
                      ₹{org.telephonyRatePerMin.toFixed(2)}/min
                    </td>

                    {/* Subtotal */}
                    <td className="py-3.5 px-3 font-semibold text-[#292524]">
                      ₹{org.subtotalInr.toFixed(2)}
                    </td>

                    {/* Tax */}
                    <td className="py-3.5 px-3 text-[#78716C]">
                      ₹{org.taxInr.toFixed(2)}
                    </td>

                    {/* Outstanding */}
                    <td className="py-3.5 px-3 font-bold text-[#FF6A00]">
                      ₹{org.outstandingBalanceInr.toFixed(2)}
                    </td>

                    {/* Support Action */}
                    <td className="py-3.5 px-3 text-right">
                      <button
                        onClick={() => setSupportOrg({ id: org.id, name: org.name })}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF1E6] hover:bg-[#FFE5D3] px-3 py-1.5 text-xs font-bold text-[#FF6A00] border border-[#FFD8BF] transition-all shadow-xs"
                        title="Manage prompts and configurations for this organization (Chargeable Support Service)"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#FF6A00]" />
                        <span>Prompt Support</span>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {(!metrics?.organizationPricingBreakdown || metrics.organizationPricingBreakdown.length === 0) && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-[#78716C]">
                    No organization records available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dispatches & Telephony Trends Chart & Table */}
      <div className="rounded-2xl border border-[#E7E0D5] bg-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-bold text-[#292524] flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#FF6A00]" />
              Telephony Activity Trends
            </h3>
            <p className="text-xs text-[#78716C] mt-0.5">Historical call dispatches and usage distribution across all organizations</p>
          </div>
          <div className="inline-flex rounded-xl bg-[#F7F5F0] p-1 border border-[#E7E0D5]">
            {(['daily', 'weekly', 'monthly'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setTimeframe(tab)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-all ${
                  timeframe === tab
                    ? 'bg-[#FF6A00] text-white shadow-xs'
                    : 'text-[#78716C] hover:text-[#292524]'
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
              <tr className="border-b border-[#E7E0D5] bg-[#F7F5F0] text-[#78716C] font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3 rounded-l-xl">Period</th>
                <th className="py-3 px-3">Total Dispatches</th>
                <th className="py-3 px-3">Duration (Mins)</th>
                {timeframe === 'daily' && <th className="py-3 px-3">Usage Amount (₹)</th>}
                <th className="py-3 px-3 text-right rounded-r-xl">Intensity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D5]">
              {timeframe === 'daily' &&
                (metrics?.trends.daily || []).map((row) => (
                  <tr key={row.date} className="hover:bg-[#FAF7F2] transition-colors">
                    <td className="py-3 px-3 font-semibold text-[#292524]">{row.date}</td>
                    <td className="py-3 px-3 text-[#292524] font-bold">{row.calls} calls</td>
                    <td className="py-3 px-3 text-[#78716C]">{row.durationMinutes}m</td>
                    <td className="py-3 px-3 text-emerald-700 font-semibold">₹{row.amountInr.toFixed(2)}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-block h-2 w-28 rounded-full bg-[#F7F5F0] border border-[#E7E0D5] overflow-hidden align-middle">
                        <div
                          className="h-full bg-[#FF6A00] rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(8, (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}

              {timeframe === 'weekly' &&
                (metrics?.trends.weekly || []).map((row) => (
                  <tr key={row.week} className="hover:bg-[#FAF7F2] transition-colors">
                    <td className="py-3 px-3 font-semibold text-[#292524]">{row.week}</td>
                    <td className="py-3 px-3 text-[#292524] font-bold">{row.calls} calls</td>
                    <td className="py-3 px-3 text-[#78716C]">{row.durationMinutes}m</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-block h-2 w-28 rounded-full bg-[#F7F5F0] border border-[#E7E0D5] overflow-hidden align-middle">
                        <div
                          className="h-full bg-[#FF6A00] rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(8, (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}

              {timeframe === 'monthly' &&
                (metrics?.trends.monthly || []).map((row) => (
                  <tr key={row.month} className="hover:bg-[#FAF7F2] transition-colors">
                    <td className="py-3 px-3 font-semibold text-[#292524]">{row.month}</td>
                    <td className="py-3 px-3 text-[#292524] font-bold">{row.calls} calls</td>
                    <td className="py-3 px-3 text-[#78716C]">{row.durationMinutes}m</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-block h-2 w-28 rounded-full bg-[#F7F5F0] border border-[#E7E0D5] overflow-hidden align-middle">
                        <div
                          className="h-full bg-[#FF6A00] rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(8, (row.calls / Math.max(1, metrics?.dispatches.total || 1)) * 100))}%`,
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
                  <td colSpan={5} className="py-8 text-center text-[#78716C]">
                    No trend activity recorded for this timeframe yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Support Prompt Configuration Modal */}
      {supportOrg && (
        <SupportPromptConfigModal
          organizationId={supportOrg.id}
          organizationName={supportOrg.name}
          isOpen={true}
          onClose={() => setSupportOrg(null)}
          onSuccess={() => {
            fetchMetrics();
          }}
        />
      )}
    </div>
  );
}
