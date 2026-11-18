'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  Bot,
  Users,
  Clock,
  IndianRupee,
  Activity,
  CheckCircle2,
  XCircle,
  PhoneMissed,
  RotateCw,
  Eye,
  FileText,
  Volume2,
  Calendar,
  X,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useToast } from '@/components/ui/Toast';

interface DashboardMetrics {
  totalCalls: number;
  totalMainAgents: number;
  activeSubAgents: number;
  totalDuration: number;
  estimatedChargesInr: number;
  activeCalls: number;
  successfulCalls: number;
  failedCalls: number;
  noAnswer: number;
  recentCalls: Array<{
    id: string;
    call_sid: string;
    status: string;
    duration_seconds: number;
    started_at: string | null;
    created_at: string;
    agent_name: string;
    project_name: string;
  }>;
}

interface CallDetail {
  id: string;
  call_sid: string;
  status: string;
  duration_seconds: number;
  created_at: string;
  agent_name?: string;
  agent_language?: string;
  project_name?: string;
  lead_name?: string;
  campaign_name?: string;
  recording_url?: string | null;
  extracted_data?: Record<string, any> | null;
  transcriptTurns?: Array<{ role: string; content: string; time?: string }>;
}

export default function DashboardPage() {
  const { user, organization } = useAuth();
  const { toast } = useToast();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Call detail modal state
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [callDetail, setCallDetail] = useState<CallDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const fetchMetrics = async (refresh = false) => {
    try {
      if (refresh) setIsRefreshing(true);
      else setLoading(true);
      setError(null);

      const res = await fetch(`/api/dashboard/summary?range=${dateRange}&refresh=${refresh}`);
      if (!res.ok) {
        throw new Error('Failed to load dashboard metrics');
      }
      const data = await res.json();
      setMetrics(data.metrics);
    } catch (err: any) {
      setError(err.message || 'Error loading dashboard metrics');
      toast.error('Unable to fetch dashboard metrics');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, [dateRange]);

  const openCallDetail = async (callId: string) => {
    try {
      setSelectedCallId(callId);
      setLoadingDetail(true);
      setCallDetail(null);
      const res = await fetch(`/api/calls/${callId}`);
      if (!res.ok) throw new Error('Could not load call details');
      const data = await res.json();
      setCallDetail(data);
    } catch (err: any) {
      toast.error(err.message || 'Error loading call details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '0s';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  };

  const getStatusBadge = (status: string) => {
    const s = (status || '').toUpperCase();
    if (s === 'COMPLETED' || s === 'SUCCESS') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3" />
          Completed
        </span>
      );
    }
    if (s === 'IN_PROGRESS' || s === 'ACTIVE' || s === 'RINGING') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-orange-50 text-[#FF6A00] border border-orange-200">
          <Activity className="w-3 h-3 animate-pulse" />
          Active
        </span>
      );
    }
    if (s === 'FAILED' || s === 'BUSY') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3 h-3" />
          Failed
        </span>
      );
    }
    if (s === 'NO_ANSWER' || s === 'UNANSWERED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <PhoneMissed className="w-3 h-3" />
          Unanswered
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-stone-100 text-stone-700">
        {status}
      </span>
    );
  };

  if (loading && !metrics) {
    return (
      <div className="p-16 flex flex-col items-center justify-center space-y-3">
        <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
        <p className="text-xs text-[#78716C]">Loading five core metrics and live calling overview...</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E7E0D5] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#292524]">Dashboard</h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
              Live Overview
            </span>
          </div>
          <p className="text-xs text-[#78716C] mt-1">
            Five key metrics and live calling overview for {organization?.displayName || organization?.name}.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Date range selector */}
          <div className="flex items-center bg-white border border-[#E7E0D5] rounded-xl p-1 text-xs shadow-xs">
            {(['today', '7d', '30d', 'all'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setDateRange(r)}
                className={`px-3 py-1 rounded-lg font-medium transition-all ${
                  dateRange === r
                    ? 'bg-[#FF6A00] text-white shadow-xs font-semibold'
                    : 'text-[#78716C] hover:text-[#292524] hover:bg-[#F7F5F0]'
                }`}
              >
                {r === 'today' ? 'Today' : r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : 'All Time'}
              </button>
            ))}
          </div>

          <button
            onClick={() => fetchMetrics(true)}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D5] bg-white text-[#292524] hover:bg-[#F7F5F0] text-xs font-semibold transition-all shadow-xs disabled:opacity-50"
            title="Refresh dashboard metrics"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#FF6A00]' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-700 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* SECTION 1: EXACTLY FIVE CORE PRIMARY KPI CARDS */}
      <div>
        <div className="text-xs font-bold text-[#78716C] uppercase tracking-wider mb-3">
          Five Core Metrics
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {/* Card 1: Total Calls */}
          <div className="bg-white rounded-2xl border border-[#E7E0D5] p-4 shadow-xs hover:border-[#FF6A00]/40 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#78716C]">Total Calls</span>
              <div className="w-8 h-8 rounded-xl bg-orange-50 text-[#FF6A00] flex items-center justify-center">
                <PhoneCall className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-[#292524]">
              {metrics?.totalCalls ?? 0}
            </div>
            <div className="text-[10px] text-[#78716C] mt-1">
              Organization total dispatched
            </div>
          </div>

          {/* Card 2: Total Main Agents */}
          <div className="bg-white rounded-2xl border border-[#E7E0D5] p-4 shadow-xs hover:border-[#FF6A00]/40 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#78716C]">Total Main Agents</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-[#292524]">
              {metrics?.totalMainAgents ?? 0}
            </div>
            <div className="text-[10px] text-[#78716C] mt-1">
              Primary voice configurations
            </div>
          </div>

          {/* Card 3: Active Sub-Agents */}
          <div className="bg-white rounded-2xl border border-[#E7E0D5] p-4 shadow-xs hover:border-[#FF6A00]/40 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#78716C]">Active Sub-Agents</span>
              <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-[#292524]">
              {metrics?.activeSubAgents ?? 0}
            </div>
            <div className="text-[10px] text-[#78716C] mt-1">
              Optional workload assistants
            </div>
          </div>

          {/* Card 4: Total Connected Talk Time */}
          <div className="bg-white rounded-2xl border border-[#E7E0D5] p-4 shadow-xs hover:border-[#FF6A00]/40 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#78716C]">Connected Talk Time</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-[#292524]">
              {formatDuration(metrics?.totalDuration ?? 0)}
            </div>
            <div className="text-[10px] text-[#78716C] mt-1">
              Verified call audio duration
            </div>
          </div>

          {/* Card 5: Estimated Call Charges */}
          <div className="bg-white rounded-2xl border border-[#E7E0D5] p-4 shadow-xs hover:border-[#FF6A00]/40 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#78716C]">Estimated Charges</span>
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-[#292524]">
              ₹{(metrics?.estimatedChargesInr ?? 0).toFixed(2)}
            </div>
            <div className="text-[10px] text-[#78716C] mt-1">
              Per-call billable rate only
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: LIVE CALLING ACTIVITY */}
      <div className="bg-white rounded-2xl border border-[#E7E0D5] p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#FF6A00]" />
            <h3 className="text-sm font-bold text-[#292524]">Live Calling Activity</h3>
          </div>
          <span className="text-[11px] text-[#78716C]">Real-time telephony status breakdown</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Active Calls */}
          <div className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FF6A00]">
              <span className="w-2 h-2 rounded-full bg-[#FF6A00] animate-ping inline-block" />
              <span>Currently Active</span>
            </div>
            <div className="text-xl font-bold text-[#292524] mt-1">
              {metrics?.activeCalls ?? 0}
            </div>
            <div className="text-[10px] text-[#78716C] mt-0.5">Live on provider line</div>
          </div>

          {/* Completed Calls */}
          <div className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Completed Calls</span>
            </div>
            <div className="text-xl font-bold text-[#292524] mt-1">
              {metrics?.successfulCalls ?? 0}
            </div>
            <div className="text-[10px] text-[#78716C] mt-0.5">Finished conversations</div>
          </div>

          {/* Failed Calls */}
          <div className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
              <XCircle className="w-3.5 h-3.5" />
              <span>Failed Calls</span>
            </div>
            <div className="text-xl font-bold text-[#292524] mt-1">
              {metrics?.failedCalls ?? 0}
            </div>
            <div className="text-[10px] text-[#78716C] mt-0.5">Network / carrier drops</div>
          </div>

          {/* Unanswered Calls */}
          <div className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700">
              <PhoneMissed className="w-3.5 h-3.5" />
              <span>Unanswered Calls</span>
            </div>
            <div className="text-xl font-bold text-[#292524] mt-1">
              {metrics?.noAnswer ?? 0}
            </div>
            <div className="text-[10px] text-[#78716C] mt-0.5">No pick / busy tone</div>
          </div>
        </div>
      </div>

      {/* SECTION 3: RECENT AGENT-INITIATED CALLS */}
      <div className="bg-white rounded-2xl border border-[#E7E0D5] p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#292524]">Recent Agent-Initiated Calls</h3>
            <p className="text-xs text-[#78716C] mt-0.5">
              Latest voice conversations with contextual access to transcripts, recordings, and lead extractions.
            </p>
          </div>
          <Link
            href="/dashboard/campaigns"
            className="text-xs font-semibold text-[#FF6A00] hover:text-[#E85D00] flex items-center gap-1"
          >
            <span>View All in Campaigns</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        {(!metrics?.recentCalls || metrics.recentCalls.length === 0) ? (
          <div className="p-8 text-center border border-dashed border-[#E7E0D5] rounded-xl bg-[#F7F5F0]">
            <PhoneCall className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <div className="text-xs font-semibold text-[#292524]">No recent calls recorded</div>
            <div className="text-[11px] text-[#78716C] mt-1">
              Initiate an outbound campaign or run a single test call from the AI Agents studio to see live calls here.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#E7E0D5] rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F5F0] border-b border-[#E7E0D5] text-[#78716C] uppercase font-semibold text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Agent Name</th>
                  <th className="py-2.5 px-4">Project</th>
                  <th className="py-2.5 px-4">Call Status</th>
                  <th className="py-2.5 px-4">Duration</th>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D5]">
                {metrics.recentCalls.map((call) => (
                  <tr key={call.id} className="hover:bg-[#F7F5F0]/50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#292524] flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-orange-100 text-[#FF6A00] flex items-center justify-center text-[10px]">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                      <span className="truncate max-w-[160px]">{call.agent_name}</span>
                    </td>
                    <td className="py-3 px-4 text-[#78716C]">
                      <span className="px-2 py-0.5 rounded-md bg-[#F7F5F0] border border-[#E7E0D5] text-[11px] font-medium text-[#292524]">
                        {call.project_name}
                      </span>
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(call.status)}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#292524]">
                      {formatDuration(call.duration_seconds)}
                    </td>
                    <td className="py-3 px-4 text-[#78716C] whitespace-nowrap text-[11px]">
                      {new Date(call.created_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => openCallDetail(call.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E7E0D5] bg-white hover:bg-[#F7F5F0] text-[#292524] text-[11px] font-medium transition-colors shadow-xs"
                      >
                        <Eye className="w-3 h-3 text-[#FF6A00]" />
                        <span>Details</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CALL DETAIL INSPECTOR MODAL */}
      {selectedCallId && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E7E0D5] shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 bg-[#F7F5F0] border-b border-[#E7E0D5] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#FF6A00] text-white flex items-center justify-center">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#292524]">Call Record Inspector</h3>
                  <p className="text-[11px] text-[#78716C] font-mono">ID: {selectedCallId}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCallId(null)}
                className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500 transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingDetail ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2">
                  <RotateCw className="w-6 h-6 animate-spin text-[#FF6A00]" />
                  <span className="text-xs text-[#78716C]">Loading call details...</span>
                </div>
              ) : callDetail ? (
                <>
                  {/* Summary Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-xs">
                    <div>
                      <div className="text-[10px] text-[#78716C]">Status</div>
                      <div className="mt-0.5">{getStatusBadge(callDetail.status)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#78716C]">Duration</div>
                      <div className="font-semibold text-[#292524] mt-0.5">
                        {formatDuration(callDetail.duration_seconds)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#78716C]">Agent</div>
                      <div className="font-semibold text-[#292524] mt-0.5 truncate">
                        {callDetail.agent_name || 'Voice Agent'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#78716C]">Language</div>
                      <div className="font-semibold text-[#292524] mt-0.5">
                        {callDetail.agent_language || 'Indic'}
                      </div>
                    </div>
                  </div>

                  {/* Audio Recording */}
                  {callDetail.recording_url ? (
                    <div className="p-3.5 rounded-xl border border-[#E7E0D5] bg-white space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#292524]">
                        <Volume2 className="w-4 h-4 text-[#FF6A00]" />
                        <span>Call Audio Recording</span>
                      </div>
                      <audio controls className="w-full h-9" src={callDetail.recording_url}>
                        Your browser does not support audio playback.
                      </audio>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-xs text-[#78716C] flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-stone-400" />
                      <span>Audio recording is either processing or unavailable for this short/unconnected call.</span>
                    </div>
                  )}

                  {/* Extracted Structured Data */}
                  {callDetail.extracted_data && Object.keys(callDetail.extracted_data).length > 0 && (
                    <div className="p-3.5 rounded-xl border border-[#E7E0D5] bg-white space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#292524]">
                        <FileText className="w-4 h-4 text-emerald-600" />
                        <span>AI Lead Extractions &amp; Variables</span>
                      </div>
                      <pre className="p-2.5 rounded-lg bg-[#F7F5F0] text-[11px] font-mono text-[#292524] overflow-x-auto border border-[#E7E0D5]">
                        {JSON.stringify(callDetail.extracted_data, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* Transcript */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#292524]">
                      <FileText className="w-4 h-4 text-[#FF6A00]" />
                      <span>Conversation Transcript</span>
                    </div>

                    {callDetail.transcriptTurns && callDetail.transcriptTurns.length > 0 ? (
                      <div className="space-y-2 max-h-60 overflow-y-auto p-3 rounded-xl border border-[#E7E0D5] bg-[#F7F5F0]">
                        {callDetail.transcriptTurns.map((turn, i) => (
                          <div
                            key={i}
                            className={`p-2.5 rounded-lg text-xs leading-relaxed ${
                              turn.role === 'assistant' || turn.role === 'agent'
                                ? 'bg-white border border-[#E7E0D5] text-[#292524]'
                                : 'bg-[#FFF1E6] border border-[#FFD8BF] text-[#292524]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-bold text-[#78716C] mb-1 uppercase">
                              <span>{turn.role}</span>
                              {turn.time && <span>{turn.time}</span>}
                            </div>
                            <div>{turn.content}</div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl border border-dashed border-[#E7E0D5] bg-[#F7F5F0] text-center text-xs text-[#78716C]">
                        No dialog turns logged for this call.
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="p-6 text-center text-xs text-rose-600">
                  Failed to load details for this call.
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-[#F7F5F0] border-t border-[#E7E0D5] flex justify-end">
              <button
                onClick={() => setSelectedCallId(null)}
                className="px-4 py-1.5 rounded-xl bg-white border border-[#E7E0D5] hover:bg-stone-50 text-xs font-semibold text-[#292524] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
