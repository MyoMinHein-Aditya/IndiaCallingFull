'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  RotateCw,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  FileText,
  Volume2,
  ExternalLink,
  X,
  Flame,
  Sun,
  Snowflake,
  Download,
  RefreshCw,
  AlertCircle,
  HelpCircle,
  Calendar,
  User,
  Megaphone,
  Bot,
  ArrowRight,
  Check,
  AlertTriangle,
  ShieldCheck,
  ArrowUpRight,
  Copy,
} from 'lucide-react';

interface CallRecord {
  id: string;
  bolna_execution_id?: string;
  recipient_phone: string;
  maskedPhone: string;
  caller_phone?: string;
  agent_id?: string;
  agent_name?: string;
  lead_id?: string;
  lead_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  direction: string;
  call_type?: string;
  status: string;
  sync_status?: string;
  start_time: string;
  end_time?: string;
  duration_seconds: number;
  billable_seconds: number;
  billableAmountInr: number;
  recording_url: string | null;
  hasRecording?: boolean;
  hasTranscript?: boolean;
  transcript_text?: string | null;
  transcript_json?: any;
  summary?: string | null;
  qualification_status: string;
  sentiment?: string | null;
  intent?: string | null;
  termination_reason?: string | null;
  extraction_data?: any;
}

interface AgentOption {
  id: string;
  name: string;
}

interface CampaignOption {
  id: string;
  name: string;
}

export default function CallsPage() {
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [totalCalls, setTotalCalls] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [qualificationFilter, setQualificationFilter] = useState('');
  const [agentFilter, setAgentFilter] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [syncStatusFilter, setSyncStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Dropdown lists
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([]);

  // Call detail drawer state
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [selectedCall, setSelectedCall] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'transcript' | 'recording' | 'intelligence' | 'diagnostics'>('transcript');

  // Manual sync state
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);

  // Load agents and campaigns for filter dropdowns
  useEffect(() => {
    async function loadFilterMeta() {
      try {
        const [agentRes, campRes] = await Promise.all([
          fetch('/api/agents').then((r) => (r.ok ? r.json() : { agents: [] })),
          fetch('/api/campaigns').then((r) => (r.ok ? r.json() : { campaigns: [] })),
        ]);
        if (agentRes.agents) setAgents(agentRes.agents);
        if (campRes.campaigns) setCampaigns(campRes.campaigns);
      } catch (e) {
        console.error('Failed to load filter metadata:', e);
      }
    }
    loadFilterMeta();
  }, []);

  const fetchCalls = async () => {
    try {
      setLoading(true);
      setError(null);

      let url = '/api/calls?limit=50';
      if (statusFilter) url += `&status=${encodeURIComponent(statusFilter)}`;
      if (qualificationFilter) url += `&qualification=${encodeURIComponent(qualificationFilter)}`;
      if (agentFilter) url += `&agentId=${encodeURIComponent(agentFilter)}`;
      if (campaignFilter) url += `&campaignId=${encodeURIComponent(campaignFilter)}`;
      if (syncStatusFilter) url += `&syncStatus=${encodeURIComponent(syncStatusFilter)}`;
      if (startDate) url += `&startDate=${encodeURIComponent(startDate)}`;
      if (endDate) url += `&endDate=${encodeURIComponent(endDate)}`;
      if (searchQuery.trim()) url += `&search=${encodeURIComponent(searchQuery.trim())}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load call history');
      const data = await res.json();
      setCalls(data.calls || []);
      setTotalCalls(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Error loading calls');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalls();
  }, [statusFilter, qualificationFilter, agentFilter, campaignFilter, syncStatusFilter, startDate, endDate]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCalls();
  };

  const openCallDetails = async (callId: string) => {
    try {
      setSelectedCallId(callId);
      setDetailLoading(true);
      setSyncFeedback(null);
      setDetailTab('transcript');

      const res = await fetch(`/api/calls/${callId}`);
      if (!res.ok) throw new Error('Failed to fetch call details');
      const d = await res.json();
      setSelectedCall(d.call);
    } catch (err: any) {
      alert(err.message || 'Error loading call details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleManualSync = async (callId: string) => {
    if (!callId) return;
    try {
      setSyncingId(callId);
      setSyncFeedback(null);
      const res = await fetch(`/api/calls/${callId}/sync`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to synchronize with Bolna');
      }

      setSyncFeedback({
        message: 'Successfully synchronized execution data from voice gateway.',
        type: 'success',
      });

      // Refresh drawer and calls list
      openCallDetails(callId);
      fetchCalls();
    } catch (err: any) {
      setSyncFeedback({
        message: err.message || 'Sync failed',
        type: 'error',
      });
    } finally {
      setSyncingId(null);
    }
  };

  const copyTranscriptToClipboard = () => {
    if (!selectedCall?.transcriptText) return;
    navigator.clipboard.writeText(selectedCall.transcriptText);
    setCopiedTranscript(true);
    setTimeout(() => setCopiedTranscript(false), 2000);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('');
    setQualificationFilter('');
    setAgentFilter('');
    setCampaignFilter('');
    setSyncStatusFilter('');
    setStartDate('');
    setEndDate('');
  };

  const getSyncBadge = (syncStatus?: string) => {
    switch (syncStatus) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
            SYNCED
          </span>
        );
      case 'PENDING':
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/20">
            <Clock className="w-2.5 h-2.5 text-amber-500" />
            {syncStatus}
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 border border-rose-500/20">
            <XCircle className="w-2.5 h-2.5 text-rose-500" />
            FAILED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">
            {syncStatus || 'PENDING'}
          </span>
        );
    }
  };

  const getCallTypeBadge = (callType?: string) => {
    switch (callType) {
      case 'TEST':
        return (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-600 border border-purple-500/20">
            TEST
          </span>
        );
      case 'CAMPAIGN':
        return (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 border border-blue-500/20">
            CAMPAIGN
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200">
            {callType || 'OUTBOUND'}
          </span>
        );
    }
  };

  const getQualificationBadge = (qual: string) => {
    switch (qual) {
      case 'HOT':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20">
            <Flame className="w-3 h-3 text-rose-500" /> HOT
          </span>
        );
      case 'WARM':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/20">
            <Sun className="w-3 h-3 text-amber-500" /> WARM
          </span>
        );
      case 'COLD':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-600 border border-sky-500/20">
            <Snowflake className="w-3 h-3 text-sky-500" /> COLD
          </span>
        );
      case 'CALLBACK_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
            <PhoneCall className="w-3 h-3 text-indigo-500" /> CALLBACK
          </span>
        );
      case 'APPOINTMENT_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
            <Calendar className="w-3 h-3 text-emerald-500" /> APPOINTMENT
          </span>
        );
      case 'NOT_INTERESTED':
        return (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">
            NOT INTERESTED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">
            {qual || 'UNQUALIFIED'}
          </span>
        );
    }
  };

  const getSentimentBadge = (sentiment?: string | null) => {
    if (!sentiment) return null;
    const s = sentiment.toLowerCase();
    if (s.includes('positive') || s.includes('excited') || s.includes('happy')) {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200">
          Sentiment: Positive
        </span>
      );
    }
    if (s.includes('negative') || s.includes('frustrated') || s.includes('angry')) {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">
          Sentiment: Negative
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-stone-100 text-stone-600 border border-stone-200">
        Sentiment: Neutral
      </span>
    );
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2.5">
            <PhoneCall className="w-6 h-6 text-emerald-500" />
            Call History & Telephony Intelligence
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Complete multi-tenant audit trail with separate connected vs billable duration, audio streaming, verified turns, and AI extraction.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/calls/transcripts"
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#FAF7F2] text-stone-700 border border-[#EBE6DC] transition-all shadow-sm flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-[#FF6A00]" />
            Transcripts
          </Link>
          <Link
            href="/dashboard/calls/recordings"
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#FAF7F2] text-stone-700 border border-[#EBE6DC] transition-all shadow-sm flex items-center gap-1.5"
          >
            <Volume2 className="w-3.5 h-3.5 text-fuchsia-500" />
            Recordings
          </Link>
          <button
            onClick={fetchCalls}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white flex items-center gap-2 shadow-sm"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#EBE6DC] shadow-sm space-y-3">
        {/* Row 1: Search & Status */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-stone-400" />
              <input
                type="text"
                placeholder="Search phone (+91), lead name, campaign..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FF6A00]"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700"
            >
              Search
            </button>
          </form>

          {/* Quick Status Dropdowns */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700 focus:outline-none focus:border-[#FF6A00]"
            >
              <option value="">All Call Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="CONNECTED">Connected</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="INITIATED">Initiated</option>
              <option value="NO_ANSWER">No Answer</option>
              <option value="BUSY">Busy</option>
              <option value="FAILED">Failed</option>
              <option value="REJECTED">Rejected</option>
            </select>

            <select
              value={qualificationFilter}
              onChange={(e) => setQualificationFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700 focus:outline-none focus:border-[#FF6A00]"
            >
              <option value="">All Qualifications</option>
              <option value="HOT">Hot Leads 🔥</option>
              <option value="WARM">Warm Leads ☀️</option>
              <option value="COLD">Cold Leads ❄️</option>
              <option value="CALLBACK_REQUESTED">Callback Requested</option>
              <option value="APPOINTMENT_REQUESTED">Appointment Requested</option>
              <option value="NOT_INTERESTED">Not Interested</option>
            </select>
          </div>
        </div>

        {/* Row 2: Secondary Filters (Agent, Campaign, Date Range, Sync) */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EBE6DC]/60 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400">Agent:</span>
            <select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700 focus:outline-none max-w-xs"
            >
              <option value="">All Agents</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-stone-400">Campaign:</span>
            <select
              value={campaignFilter}
              onChange={(e) => setCampaignFilter(e.target.value)}
              className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700 focus:outline-none max-w-xs"
            >
              <option value="">All Campaigns</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-stone-400">Date:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700"
            />
            <span className="text-stone-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700"
            />
          </div>

          {(statusFilter || qualificationFilter || agentFilter || campaignFilter || searchQuery || startDate || endDate) && (
            <button
              onClick={resetFilters}
              className="text-[#FF6A00] hover:underline text-[11px] ml-auto font-medium"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-600 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Calls Table */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-sm text-stone-500">Loading verified call records...</p>
        </div>
      ) : calls.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#EBE6DC] rounded-3xl bg-white shadow-sm">
          <PhoneCall className="w-12 h-12 text-stone-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-stone-800">No call records found</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-5">
            Outbound calls from campaigns, test calls, and inbound calls will be logged here with complete transcripts and recordings.
          </p>
        </div>
      ) : (
        <div className="border border-[#EBE6DC] rounded-2xl overflow-hidden bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF7F2] text-stone-500 border-b border-[#EBE6DC] uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Agent / Campaign</th>
                  <th className="py-3 px-4">Duration (Connected / Billable)</th>
                  <th className="py-3 px-4">Charges</th>
                  <th className="py-3 px-4">Status & Outcome</th>
                  <th className="py-3 px-4">Qualification</th>
                  <th className="py-3 px-4">Sync</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {calls.map((call) => {
                  const connMins = Math.floor(call.duration_seconds / 60);
                  const connSecs = call.duration_seconds % 60;
                  const billMins = Math.ceil((call.billable_seconds || call.duration_seconds) / 60);

                  return (
                    <tr
                      key={call.id}
                      className="hover:bg-stone-50 transition-colors text-stone-700 cursor-pointer"
                      onClick={() => openCallDetails(call.id)}
                    >
                      <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                        {call.start_time ? new Date(call.start_time).toLocaleString() : 'Recent'}
                        <div className="text-[10px] text-stone-400 mt-0.5">{getCallTypeBadge(call.call_type)}</div>
                      </td>

                      <td className="py-3 px-4 font-mono font-medium text-stone-900 whitespace-nowrap">
                        {call.maskedPhone}
                        {call.lead_name && (
                          <span className="block text-[11px] font-sans text-stone-600 font-normal">
                            {call.lead_name}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-stone-800 block">{call.agent_name || 'AI Voice Specialist'}</span>
                        <span className="text-[11px] text-stone-400 block">{call.campaign_name || 'Direct Call'}</span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono text-stone-900 font-semibold block">
                          {connMins}m {connSecs}s connected
                        </span>
                        <span className="text-[10px] text-stone-400 block font-mono">
                          {billMins} min{billMins !== 1 ? 's' : ''} billable
                        </span>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-emerald-600 whitespace-nowrap">
                        ₹{(call.billableAmountInr || 0).toFixed(2)}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase inline-block ${
                            call.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : call.status === 'CONNECTED' || call.status === 'IN_PROGRESS'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : call.status === 'INITIATED'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {call.status}
                        </span>
                        {call.termination_reason && (
                          <span className="block text-[10px] text-stone-400 mt-0.5 max-w-[130px] truncate" title={call.termination_reason}>
                            {call.termination_reason}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {getQualificationBadge(call.qualification_status)}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {getSyncBadge(call.sync_status)}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openCallDetails(call.id)}
                          className="px-2.5 py-1 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-semibold transition-colors"
                        >
                          Intelligence
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="p-3 bg-[#FAF7F2] border-t border-[#EBE6DC] text-xs text-stone-500 flex items-center justify-between">
            <span>Showing {calls.length} of {totalCalls} call records</span>
            <span className="text-[11px] text-stone-400">All durations and amounts calculated according to Part 8 standard pricing.</span>
          </div>
        </div>
      )}

      {/* Call Details & Intelligence Drawer */}
      {selectedCallId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end">
          <div className="bg-white border-l border-[#EBE6DC] w-full max-w-3xl h-full flex flex-col shadow-2xl relative animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-[#EBE6DC] flex items-center justify-between bg-[#FAF7F2]">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="font-bold text-stone-900 text-lg">
                    {detailLoading ? 'Loading Call...' : `Call to ${selectedCall?.lead?.name || selectedCall?.recipientPhone}`}
                  </h3>
                  {selectedCall && getCallTypeBadge(selectedCall.callType)}
                  {selectedCall && getSyncBadge(selectedCall.syncStatus)}
                </div>
                <p className="text-xs text-stone-500 mt-1 font-mono">
                  Execution ID: {selectedCall?.bolnaExecutionId || selectedCall?.id}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {selectedCall?.bolnaExecutionId && (
                  <button
                    onClick={() => handleManualSync(selectedCall.id)}
                    disabled={syncingId === selectedCall.id}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-white border border-[#EBE6DC] hover:bg-stone-50 text-stone-700 flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                    title="Synchronize latest execution status and extractions from voice gateway"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingId === selectedCall.id ? 'animate-spin text-[#FF6A00]' : ''}`} />
                    {syncingId === selectedCall.id ? 'Syncing...' : 'Sync with Bolna'}
                  </button>
                )}

                <button
                  onClick={() => setSelectedCallId(null)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Sync Feedback Notice */}
            {syncFeedback && (
              <div
                className={`p-3 text-xs border-b ${
                  syncFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {syncFeedback.message}
              </div>
            )}

            {/* Top Metrics Cards */}
            {selectedCall && (
              <div className="p-5 border-b border-[#EBE6DC] grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white text-xs">
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
                  <span className="text-stone-400 block text-[10px] uppercase font-bold">Connected Duration</span>
                  <span className="text-sm font-bold text-stone-900 block mt-0.5">
                    {Math.floor((selectedCall.durationSeconds || 0) / 60)}m {(selectedCall.durationSeconds || 0) % 60}s
                  </span>
                  <span className="text-[10px] text-stone-500 font-mono">
                    {Math.ceil((selectedCall.billableSeconds || selectedCall.durationSeconds || 0) / 60)} min(s) billable
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
                  <span className="text-stone-400 block text-[10px] uppercase font-bold">Telephony Charge</span>
                  <span className="text-sm font-bold text-emerald-600 block mt-0.5">
                    ₹{(selectedCall.billableAmountInr || 0).toFixed(2)}
                  </span>
                  <span className="text-[10px] text-stone-500">Rate: ₹3.50/min</span>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
                  <span className="text-stone-400 block text-[10px] uppercase font-bold">Call Status</span>
                  <span className="text-sm font-bold text-stone-900 block mt-0.5">{selectedCall.status}</span>
                  <span className="text-[10px] text-stone-500 truncate block">
                    {selectedCall.terminationReason || 'Normal hangup'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
                  <span className="text-stone-400 block text-[10px] uppercase font-bold">Qualification</span>
                  <div className="mt-1">{getQualificationBadge(selectedCall.qualificationStatus)}</div>
                </div>
              </div>
            )}

            {/* Entity Links Bar */}
            {selectedCall && (
              <div className="px-5 py-2.5 bg-stone-50 border-b border-[#EBE6DC] flex flex-wrap items-center gap-4 text-xs">
                {selectedCall.lead && (
                  <Link
                    href={`/dashboard/leads?search=${encodeURIComponent(selectedCall.rawPhoneE164)}`}
                    className="text-stone-600 hover:text-stone-900 flex items-center gap-1 font-medium"
                  >
                    <User className="w-3.5 h-3.5 text-blue-500" />
                    Lead: <strong className="text-stone-800">{selectedCall.lead.name}</strong>
                    <ArrowUpRight className="w-3 h-3 text-stone-400" />
                  </Link>
                )}

                {selectedCall.campaign && (
                  <Link
                    href={`/dashboard/campaigns`}
                    className="text-stone-600 hover:text-stone-900 flex items-center gap-1 font-medium"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-amber-500" />
                    Campaign: <strong className="text-stone-800">{selectedCall.campaign.name}</strong>
                    <ArrowUpRight className="w-3 h-3 text-stone-400" />
                  </Link>
                )}

                {selectedCall.agent && (
                  <Link
                    href={`/dashboard/agents`}
                    className="text-stone-600 hover:text-stone-900 flex items-center gap-1 font-medium"
                  >
                    <Bot className="w-3.5 h-3.5 text-[#FF6A00]" />
                    Agent: <strong className="text-stone-800">{selectedCall.agent.name}</strong>
                    <ArrowUpRight className="w-3 h-3 text-stone-400" />
                  </Link>
                )}
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 px-5 border-b border-[#EBE6DC] bg-[#FAF7F2] text-xs font-medium">
              {[
                { id: 'transcript', label: 'Transcript & Conversation Turns', icon: FileText },
                { id: 'recording', label: 'Audio Recording', icon: Volume2 },
                { id: 'intelligence', label: 'AI Summary & Extraction', icon: Sparkles },
                { id: 'diagnostics', label: 'Provider Diagnostics', icon: AlertTriangle },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setDetailTab(tab.id as any)}
                    className={`py-3 px-3 flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                      detailTab === tab.id
                        ? 'border-[#FF6A00] text-[#FF6A00] font-semibold'
                        : 'border-transparent text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {detailLoading ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-2">
                  <RotateCw className="w-6 h-6 text-[#FF6A00] animate-spin" />
                  <p className="text-xs text-stone-500">Loading call intelligence...</p>
                </div>
              ) : !selectedCall ? (
                <div className="text-xs text-stone-500">Call record unavailable.</div>
              ) : (
                <>
                  {/* TAB 1: TRANSCRIPT TURNS */}
                  {detailTab === 'transcript' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-stone-500">
                          Verified Conversation Turns ({selectedCall.transcriptTurns?.length || 0})
                        </span>
                        {selectedCall.transcriptText && (
                          <button
                            onClick={copyTranscriptToClipboard}
                            className="px-2.5 py-1 text-xs rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-700 flex items-center gap-1.5 transition-colors"
                          >
                            {copiedTranscript ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                            {copiedTranscript ? 'Copied' : 'Copy Text'}
                          </button>
                        )}
                      </div>

                      {selectedCall.transcriptTurns?.length === 0 ? (
                        <div className="py-12 text-center border border-dashed border-stone-200 rounded-2xl bg-[#FAF7F2] text-xs text-stone-500">
                          <FileText className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                          No transcript turns recorded for this execution.
                          {selectedCall.syncStatus === 'PENDING' && (
                            <p className="text-[11px] text-amber-600 mt-1">
                              Post-processing in progress at voice gateway. Use "Sync with Bolna" to retrieve updates.
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3 pt-1">
                          {selectedCall.transcriptTurns.map((turn: any, idx: number) => {
                            const isAgent = turn.role === 'assistant' || turn.role === 'agent' || turn.role === 'bot';
                            return (
                              <div
                                key={idx}
                                className={`flex flex-col ${isAgent ? 'items-start' : 'items-end'}`}
                              >
                                <div className="flex items-center gap-1.5 text-[10px] text-stone-400 mb-1 px-1">
                                  <span className="font-semibold uppercase tracking-wider">
                                    {isAgent ? (selectedCall.agent?.name || 'AI Assistant') : (selectedCall.lead?.name || 'Customer')}
                                  </span>
                                  {turn.time && <span>• {turn.time}</span>}
                                </div>
                                <div
                                  className={`p-3.5 rounded-2xl text-xs max-w-[85%] leading-relaxed ${
                                    isAgent
                                      ? 'bg-[#FAF7F2] border border-[#EBE6DC] text-stone-800 rounded-tl-sm'
                                      : 'bg-[#18181B] text-white rounded-tr-sm'
                                  }`}
                                >
                                  {turn.content}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: AUDIO RECORDING */}
                  {detailTab === 'recording' && (
                    <div className="space-y-4">
                      {selectedCall.recordingUrl ? (
                        <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-[#EBE6DC] space-y-4">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-stone-800 flex items-center gap-2">
                              <Volume2 className="w-4 h-4 text-emerald-500" />
                              Audio Recording (Authenticated Stream)
                            </span>
                            <a
                              href={`/api/calls/${selectedCall.id}/recording?mode=download`}
                              download={`recording-${selectedCall.id}.wav`}
                              className="px-3 py-1 text-xs font-medium rounded-lg bg-white border border-[#EBE6DC] hover:bg-stone-50 text-stone-700 flex items-center gap-1.5 shadow-sm"
                            >
                              <Download className="w-3 h-3" />
                              Download Audio
                            </a>
                          </div>

                          <audio
                            controls
                            className="w-full h-10 accent-[#FF6A00]"
                            src={`/api/calls/${selectedCall.id}/recording?mode=stream`}
                          >
                            <source src={selectedCall.recordingUrl} type="audio/wav" />
                            Your browser does not support audio playback.
                          </audio>

                          <div className="text-[11px] text-stone-500">
                            Protected URL: Authenticated stream proxies provider media without exposing master credentials.
                          </div>
                        </div>
                      ) : (
                        <div className="py-12 text-center border border-dashed border-stone-200 rounded-2xl bg-[#FAF7F2] text-xs text-stone-500">
                          <Volume2 className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                          Recording is not available for this call.
                          {selectedCall.status === 'INITIATED' && (
                            <p className="text-[11px] text-amber-600 mt-1">
                              Call is currently in-flight or awaiting post-processing.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: AI SUMMARY & EXTRACTION */}
                  {detailTab === 'intelligence' && (
                    <div className="space-y-5 text-xs">
                      {/* Sentiment & Intent Chips */}
                      {(selectedCall.sentiment || selectedCall.intent) && (
                        <div className="flex flex-wrap items-center gap-2">
                          {getSentimentBadge(selectedCall.sentiment)}
                          {selectedCall.intent && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                              Intent: {selectedCall.intent}
                            </span>
                          )}
                        </div>
                      )}

                      {/* AI Executive Summary */}
                      {selectedCall.summary ? (
                        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EBE6DC] space-y-2">
                          <div className="font-bold text-stone-900 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#FF6A00]" />
                            AI Conversation Summary
                          </div>
                          <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
                            {selectedCall.summary}
                          </p>
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl border border-dashed border-stone-200 text-stone-400 text-center">
                          No AI summary generated for this call.
                        </div>
                      )}

                      {/* Structured Lead Extraction Data */}
                      <div>
                        <h4 className="font-bold text-stone-900 mb-2.5 flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-500" />
                          Lead & Conversation Extractions
                        </h4>
                        {Object.keys(selectedCall.extractionData || {}).length === 0 ? (
                          <div className="p-4 rounded-xl border border-dashed border-stone-200 text-stone-400 text-center">
                            No structured extraction fields extracted from this interaction.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {Object.entries(selectedCall.extractionData).map(([key, val]) => (
                              <div key={key} className="p-3 rounded-xl bg-white border border-[#EBE6DC]">
                                <span className="text-[10px] uppercase font-bold text-stone-400 block font-mono">
                                  {key.replace(/_/g, ' ')}
                                </span>
                                <span className="font-semibold text-stone-900 block mt-0.5">
                                  {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: PROVIDER DIAGNOSTICS */}
                  {detailTab === 'diagnostics' && (
                    <div className="space-y-4 text-xs">
                      {selectedCall.status === 'FAILED' && (
                        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1">
                          <div className="font-bold text-rose-700 flex items-center gap-2">
                            <XCircle className="w-4 h-4 text-rose-600" />
                            Call Failure Diagnostic
                          </div>
                          <p className="text-rose-600 text-[11px]">
                            {selectedCall.providerMetadata?.failure_reason ||
                              selectedCall.terminationReason ||
                              'Call was terminated or rejected by the telecom carrier.'}
                          </p>
                        </div>
                      )}

                      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EBE6DC] space-y-3">
                        <h4 className="font-bold text-stone-900">Telephony Session Diagnostics</h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-stone-400 block">Gateway Provider</span>
                            <span className="font-semibold text-stone-800">
                              {selectedCall.providerMetadata?.provider || 'Voice Gateway'}
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-400 block">Carrier Network</span>
                            <span className="font-semibold text-stone-800">
                              {selectedCall.providerMetadata?.carrier || 'Standard Indian Telephony'}
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-400 block">Call Type</span>
                            <span className="font-semibold text-stone-800">
                              {selectedCall.callType || 'OUTBOUND'}
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-400 block">Hangup Origin</span>
                            <span className="font-semibold text-stone-800">
                              {selectedCall.providerMetadata?.hangup_by || 'Normal Clearing'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-stone-400">
                        Provider credentials, internal API keys, and sensitive carrier tokens are securely filtered out.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
