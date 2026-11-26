'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  ArrowLeft,
  RotateCw,
  Flame,
  Sun,
  Snowflake,
  TrendingUp,
  PieChart,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { Skeleton, MetricCardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';
import { formatEventDateTime } from '@/lib/utils/dateTime';

export default function LeadAnalysisPage() {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalysis = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/leads/analysis');
      if (!res.ok) throw new Error('Failed to load lead analysis');
      const d = await res.json();
      setData(d);
    } catch (err: any) {
      setError(err.message || 'Error loading analysis');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalysis();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-500">
        <Link href="/dashboard/leads" className="hover:text-neutral-900 flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Leads
        </Link>
        <span>/</span>
        <span className="text-zinc-200">AI Conversation Intelligence</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-brand" />
            AI Lead Intelligence & Conversation Analysis
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Aggregated conversion funnels, intent detection, and structured parameters extracted across all calls.
          </p>
        </div>

        <button
          onClick={fetchAnalysis}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium rounded-lg bg-neutral-100 hover:bg-zinc-700 text-neutral-700 flex items-center gap-2"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Analysis
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
            <MetricCardSkeleton />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white space-y-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-full" />
            </div>
            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white space-y-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-full" />
            </div>
            <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white space-y-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-8 w-16" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
          <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white space-y-3">
            <Skeleton className="h-4 w-48" />
            <div className="flex gap-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
          <TableSkeleton rows={5} cols={6} />
        </div>
      ) : !data ? (
        <div className="text-neutral-400 text-xs">No analysis data available.</div>
      ) : (
        <div className="space-y-6">
          {/* Funnel Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="text-xs text-neutral-500">Total Leads Ingested</div>
              <div className="text-2xl font-bold text-neutral-900 mt-1">{data.funnel?.totalLeads}</div>
              <div className="text-[11px] text-neutral-400 mt-1">Multi-tenant database records</div>
            </div>

            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="text-xs text-neutral-500">Contacted via Voice</div>
              <div className="text-2xl font-bold text-sky-400 mt-1">{data.funnel?.contacted}</div>
              <div className="text-[11px] text-sky-400/80 mt-1">{data.funnel?.contactRate}% contact rate</div>
            </div>

            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="text-xs text-neutral-500">Positive Interest</div>
              <div className="text-2xl font-bold text-amber-400 mt-1">{data.funnel?.interested}</div>
              <div className="text-[11px] text-amber-400/80 mt-1">{data.funnel?.interestRate}% interest rate</div>
            </div>

            <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
              <div className="text-xs text-neutral-500">Fully Qualified Leads</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">{data.funnel?.qualified}</div>
              <div className="text-[11px] text-emerald-400/80 mt-1">{data.funnel?.qualificationRate}% conversion</div>
            </div>
          </div>

          {/* Lead Qualification Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-xl border border-rose-500/20 bg-rose-500/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
                  <Flame className="w-4 h-4" />
                  HOT Leads (Immediate Action)
                </span>
                <span className="text-xl font-bold text-rose-400">{data.qualifications?.HOT || 0}</span>
              </div>
              <p className="text-xs text-neutral-500">
                Prospects expressing immediate purchase intent, confirmed budgets, or requested instant manager callback.
              </p>
            </div>

            <div className="p-5 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                  <Sun className="w-4 h-4" />
                  WARM Leads (Nurture)
                </span>
                <span className="text-xl font-bold text-amber-400">{data.qualifications?.WARM || 0}</span>
              </div>
              <p className="text-xs text-neutral-500">
                Connected calls with high engagement and questions about pricing, requiring automated follow-up.
              </p>
            </div>

            <div className="p-5 rounded-xl border border-sky-500/20 bg-sky-500/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-sky-400 flex items-center gap-1.5">
                  <Snowflake className="w-4 h-4" />
                  COLD / Not Interested
                </span>
                <span className="text-xl font-bold text-sky-400">{data.qualifications?.COLD || 0}</span>
              </div>
              <p className="text-xs text-neutral-500">
                Short calls or prospects with low engagement; automatically deprioritized from immediate outreach.
              </p>
            </div>
          </div>

          {/* Sentiment Distribution */}
          <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm space-y-3">
            <div className="text-sm font-semibold text-neutral-900">Audience Sentiment Distribution</div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                Positive ({data.sentiments?.POSITIVE || 0})
              </div>
              <div className="flex items-center gap-1.5 text-neutral-500">
                <span className="w-2.5 h-2.5 rounded-full bg-zinc-500" />
                Neutral ({data.sentiments?.NEUTRAL || 0})
              </div>
              <div className="flex items-center gap-1.5 text-rose-400">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                Negative ({data.sentiments?.NEGATIVE || 0})
              </div>
            </div>
          </div>

          {/* Recent Extractions Table */}
          <div className="space-y-3">
            <div className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand" />
              Latest Analyzed Call Extractions
            </div>

            {data.recentExtractions?.length === 0 ? (
              <div className="p-8 text-center border border-[#E5E7EB] rounded-xl bg-[#F4F5F7]/30 text-xs text-neutral-400">
                No analyzed calls recorded yet. Complete calls to see structured extractions.
              </div>
            ) : (
              <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-sm">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F4F5F7] text-neutral-500 border-b border-[#E5E7EB] uppercase font-semibold text-[10px]">
                    <tr>
                      <th className="py-2.5 px-4">Lead</th>
                      <th className="py-2.5 px-4">Agent</th>
                      <th className="py-2.5 px-4">Intent</th>
                      <th className="py-2.5 px-4">Qualification</th>
                      <th className="py-2.5 px-4">Extracted Parameters</th>
                      <th className="py-2.5 px-4">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {data.recentExtractions?.map((call: any) => (
                      <tr key={call.id} className="hover:bg-neutral-100/30 text-neutral-700">
                        <td className="py-2.5 px-4 font-medium text-neutral-900">
                          {call.lead_name || 'Prospect'}
                        </td>
                        <td className="py-2.5 px-4 text-neutral-500">{call.agent_name || 'AI Voice'}</td>
                        <td className="py-2.5 px-4 text-neutral-700 capitalize">{call.intent || 'Inquiry'}</td>
                        <td className="py-2.5 px-4 font-semibold text-emerald-400">{call.qualification_status}</td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-neutral-500">
                          {call.extraction_data ? JSON.stringify(call.extraction_data) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-neutral-400">
                          {call.start_time ? formatEventDateTime(call.start_time) : 'Recent'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
