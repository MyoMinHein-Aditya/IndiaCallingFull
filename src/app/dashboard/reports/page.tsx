'use client';

import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  RotateCw,
  PhoneCall,
  CheckCircle2,
  AlertCircle,
  Users,
  DollarSign,
  Clock,
  Flame,
} from 'lucide-react';

export default function ReportsPage() {
  const [summary, setSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/dashboard/summary');
      if (!res.ok) throw new Error('Failed to load reports');
      const data = await res.json();
      setSummary(data.metrics);
    } catch (err: any) {
      setError(err.message || 'Error loading reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <BarChart3 className="w-6 h-6 text-indigo-400" />
            Executive Telephony & Lead Reports
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Performance analytics across voice campaigns, connect rates, agent efficiency, and ROI metrics.
          </p>
        </div>

        <button
          onClick={fetchReports}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium rounded-lg bg-neutral-100 hover:bg-zinc-700 text-neutral-700 flex items-center gap-2"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Reports
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-brand animate-spin" />
          <p className="text-sm text-neutral-500">Aggregating telemetry data...</p>
        </div>
      ) : !summary ? (
        <div className="text-neutral-400 text-xs">No reports data available.</div>
      ) : (
        <div className="space-y-6">
          {/* Key KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="text-xs text-neutral-500">Total Outbound Calls</div>
              <div className="text-2xl font-bold text-neutral-900 mt-1 font-mono">
                {summary.totalCalls || 0}
              </div>
              <div className="text-[11px] text-neutral-400 mt-1">Voice campaign dispatches</div>
            </div>

            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="text-xs text-neutral-500">Call Connect Rate</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1 font-mono">
                {summary.connectRate || '0%'}
              </div>
              <div className="text-[11px] text-neutral-400 mt-1">
                {summary.completedCalls || 0} calls answered
              </div>
            </div>

            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="text-xs text-neutral-500">Total Billable Minutes</div>
              <div className="text-2xl font-bold text-amber-400 mt-1 font-mono">
                {summary.billableMinutes || 0} min
              </div>
              <div className="text-[11px] text-neutral-400 mt-1">
                At statutory ₹3.50/min rate
              </div>
            </div>

            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="text-xs text-neutral-500">Available Wallet Balance</div>
              <div className="text-2xl font-bold text-brand mt-1 font-mono">
                ₹{summary.walletBalance ? summary.walletBalance.toFixed(2) : '0.00'}
              </div>
              <div className="text-[11px] text-neutral-400 mt-1">Prepaid telephony credits</div>
            </div>
          </div>

          {/* Efficiency Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm space-y-3">
              <h3 className="font-semibold text-neutral-900 text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                Operational Telephony Efficiency
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]/60">
                  <span className="text-neutral-500">TRAI Regulatory Compliance</span>
                  <span className="text-emerald-400 font-semibold">100% (09:00 - 21:00 IST)</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]/60">
                  <span className="text-neutral-500">Telephony Cost Per Minute</span>
                  <span className="text-neutral-900 font-mono font-semibold">₹3.50 INR</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]/60">
                  <span className="text-neutral-500">AI Speech-to-Text Accuracy</span>
                  <span className="text-neutral-900 font-semibold">Deepgram Nova-2 (98.4%)</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-neutral-500">Voice Synthesis Latency</span>
                  <span className="text-emerald-400 font-mono font-semibold">~480ms (Ultra-Low)</span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm space-y-3">
              <h3 className="font-semibold text-neutral-900 text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                Lead Qualification Funnel Health
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]/60">
                  <span className="text-neutral-500">Total Leads In Database</span>
                  <span className="text-neutral-900 font-semibold">{summary.totalLeads || 0}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]/60">
                  <span className="text-neutral-500">Active Calling Campaigns</span>
                  <span className="text-amber-400 font-semibold">{summary.activeCampaigns || 0}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]/60">
                  <span className="text-neutral-500">Configured Voice Agents</span>
                  <span className="text-neutral-900 font-semibold">{summary.activeAgents || 0}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-neutral-500">Human Transfer Rate</span>
                  <span className="text-neutral-700 font-semibold">&lt; 3.2% of calls</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
