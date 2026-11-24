'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useToast } from '@/components/ui/Toast';
import { TableSkeleton, DetailPanelSkeleton } from '@/components/ui/Skeleton';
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
  RefreshCw,
  AlertCircle,
  Calendar,
  User,
  Megaphone,
  Bot,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Play,
  Briefcase,
  Layers,
  ArrowUpRight,
  ArrowDownLeft,
  Tag,
  AlertTriangle,
  PhoneForwarded,
  PhoneOff,
} from 'lucide-react';

interface CallListItem {
  id: string;
  organizationId: string;
  bolnaExecutionId?: string;
  recipientPhone: string;
  maskedPhone: string;
  callerPhone?: string;
  customerName?: string;
  direction: string;
  callType?: string;
  status: string;
  syncStatus: string;
  durationSeconds: number;
  billableSeconds: number;
  billableAmountInr: number;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  agentId?: string;
  agentName: string;
  isSubagent: boolean;
  agentRole?: string;
  parentAgentId?: string;
  parentAgentName?: string;
  campaignId?: string;
  campaignName?: string;
  projectId?: string;
  projectName?: string;
  hasTranscript: boolean;
  hasRecording: boolean;
  summary?: string;
  terminationReason?: string;
  transferStatus?: string | null;
  transferDestination?: string | null;
}

interface StructuredTurn {
  role: 'assistant' | 'user' | 'system';
  speaker: string;
  content: string;
  time?: string | null;
  sequenceId?: number;
}

interface CallDetailView {
  id: string;
  organizationId: string;
  bolnaExecutionId?: string;
  recipientPhone: string;
  maskedPhone: string;
  callerPhone?: string;
  customerName?: string;
  direction: string;
  callType: string;
  status: string;
  syncStatus: string;
  startTime?: string;
  endTime?: string;
  durationSeconds: number;
  billableSeconds: number;
  billableAmountInr: number;
  terminationReason?: string;
  transferStatus?: string | null;
  transferDestination?: string | null;
  transferData?: any;
  hasRecording: boolean;
  recordingUrl?: string | null;
  hasTranscript: boolean;
  transcriptText?: string | null;
  transcriptTurns: StructuredTurn[];
  transcriptStatus: 'AVAILABLE' | 'PENDING' | 'UNAVAILABLE';
  lastSyncedAt?: string;
  summary?: string | null;
  sentiment?: string | null;
  intent?: string | null;
  qualificationStatus: string;
  extractionData: Record<string, any>;
  missingFields: string[];
  aiAnalysis?: {
    comprehensiveParagraph: string;
    classification: 'HOT' | 'WARM' | 'COLD' | 'INSUFFICIENT INFORMATION';
    classificationReasoning: string;
    sentiment: string;
    sentimentReasoning: string;
    detectedIntent: string;
    recommendedNextAction: string;
    analyzedAt?: string;
    status: string;
  } | null;
  safeProviderMetadata: {
    provider: string;
    carrier?: string | null;
    hangupReason?: string | null;
    hangupBy?: string | null;
    latency?: any;
    costCurrency?: string;
    providerCost?: number;
  };
  agent: {
    id?: string;
    name: string;
    isSubagent: boolean;
    agentRole?: string;
    parentAgentId?: string;
    parentAgentName?: string;
    primaryLanguage?: string;
    voiceId?: string;
  } | null;
  campaign: {
    id: string;
    name: string;
  } | null;
  project: {
    id: string;
    name: string;
  } | null;
  lead: {
    id: string;
    name: string;
    email?: string;
    status?: string;
  } | null;
}

interface FilterOptions {
  agents: Array<{ id: string; name: string; isSubagent: boolean; role?: string }>;
  campaigns: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; name: string }>;
}

export default function CallHistoryPage() {
  const { toast } = useToast();

  // Data state
  const [calls, setCalls] = useState<CallListItem[]>([]);
  const [totalCalls, setTotalCalls] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination state
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Filter options loaded from server
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    agents: [],
    campaigns: [],
    projects: [],
  });

  // Active filters
  const [searchQuery, setSearchQuery] = useState('');
  const [agentFilter, setAgentFilter] = useState('');
  const [agentTypeFilter, setAgentTypeFilter] = useState<'ALL' | 'MAIN' | 'SUB'>('ALL');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [syncStatusFilter, setSyncStatusFilter] = useState('');
  const [transferStatusFilter, setTransferStatusFilter] = useState('');
  const [transcriptFilter, setTranscriptFilter] = useState<'ALL' | 'TRUE' | 'FALSE'>('ALL');
  const [recordingFilter, setRecordingFilter] = useState<'ALL' | 'TRUE' | 'FALSE'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Drawer / Detail modal state
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [selectedCall, setSelectedCall] = useState<CallDetailView | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'info' | 'transcript' | 'recording' | 'extraction'>('info');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (selectedCallId) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedCallId]);

  // Sync state
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [copiedParagraph, setCopiedParagraph] = useState(false);

  // Load filter metadata
  useEffect(() => {
    async function loadMeta() {
      try {
        const res = await fetch('/api/calls?mode=filters');
        if (res.ok) {
          const data = await res.json();
          setFilterOptions({
            agents: data.agents || [],
            campaigns: data.campaigns || [],
            projects: data.projects || [],
          });
        }
      } catch (err) {
        console.error('Failed to load filter options:', err);
      }
    }
    loadMeta();
  }, []);

  // Fetch calls with server-side pagination and filters
  const fetchCalls = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const offset = (page - 1) * pageSize;
      const params = new URLSearchParams();
      params.set('limit', String(pageSize));
      params.set('offset', String(offset));

      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (agentFilter) params.set('agentId', agentFilter);
      if (agentTypeFilter !== 'ALL') params.set('agentType', agentTypeFilter);
      if (campaignFilter) params.set('campaignId', campaignFilter);
      if (projectFilter) params.set('projectId', projectFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (syncStatusFilter) params.set('syncStatus', syncStatusFilter);
      if (transferStatusFilter) params.set('transferStatus', transferStatusFilter);
      if (transcriptFilter === 'TRUE') params.set('hasTranscript', 'true');
      if (transcriptFilter === 'FALSE') params.set('hasTranscript', 'false');
      if (recordingFilter === 'TRUE') params.set('hasRecording', 'true');
      if (recordingFilter === 'FALSE') params.set('hasRecording', 'false');
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const res = await fetch(`/api/calls?${params.toString()}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to fetch call history');
      }

      const data = await res.json();
      setCalls(data.calls || []);
      setTotalCalls(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Error loading calls');
    } finally {
      setLoading(false);
    }
  }, [
    page,
    searchQuery,
    agentFilter,
    agentTypeFilter,
    campaignFilter,
    projectFilter,
    statusFilter,
    syncStatusFilter,
    transferStatusFilter,
    transcriptFilter,
    recordingFilter,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    fetchCalls();
  }, [fetchCalls]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchCalls();
  };

  const resetFilters = () => {
    setSearchQuery('');
    setAgentFilter('');
    setAgentTypeFilter('ALL');
    setCampaignFilter('');
    setProjectFilter('');
    setStatusFilter('');
    setSyncStatusFilter('');
    setTranscriptFilter('ALL');
    setRecordingFilter('ALL');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const openCallDetails = async (callId: string) => {
    setSelectedCallId(callId);
    setDetailLoading(true);
    setDetailTab('info');
    try {
      const res = await fetch(`/api/calls/${callId}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to load call details');
      }
      const data = await res.json();
      setSelectedCall(data.call);
    } catch (err: any) {
      toast.error(err.message || 'Error opening call details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSyncCall = async (callId: string) => {
    if (!callId) return;
    try {
      setSyncingId(callId);
      const res = await fetch(`/api/calls/${callId}/sync`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to synchronize with voice gateway');
      }

      toast.success('Call synchronized successfully with provider');

      // Refresh drawer details if open
      if (selectedCallId === callId) {
        setSelectedCall(data.call);
      }
      fetchCalls();
    } catch (err: any) {
      toast.error(err.message || 'Sync failed');
    } finally {
      setSyncingId(null);
    }
  };

  const handleReanalyzeCall = async (callId: string) => {
    if (!callId) return;
    try {
      setAnalyzingId(callId);
      const res = await fetch(`/api/calls/${callId}/analyze`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to analyze transcript');
      }

      toast.success('Transcript analyzed with Groq AI successfully');

      if (data.call) {
        setSelectedCall(data.call);
      }
      fetchCalls();
    } catch (err: any) {
      toast.error(err.message || 'Analysis failed');
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleBulkSyncEligible = async () => {
    const eligibleCalls = calls.filter(
      (c) => c.bolnaExecutionId && (c.syncStatus === 'PENDING' || !c.hasTranscript || !c.hasRecording)
    );

    if (eligibleCalls.length === 0) {
      toast.info('No calls currently pending synchronization.');
      return;
    }

    try {
      setBulkSyncing(true);
      let successCount = 0;
      for (const call of eligibleCalls.slice(0, 5)) {
        try {
          const res = await fetch(`/api/calls/${call.id}/sync`, { method: 'POST' });
          if (res.ok) successCount++;
        } catch {}
      }
      toast.success(`Synchronized ${successCount} calls.`);
      fetchCalls();
    } finally {
      setBulkSyncing(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const copyTranscriptText = () => {
    if (!selectedCall?.transcriptText) return;
    navigator.clipboard.writeText(selectedCall.transcriptText);
    setCopiedTranscript(true);
    setTimeout(() => setCopiedTranscript(false), 2000);
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || seconds <= 0) return '0s';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${secs}s`;
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (status: string) => {
    const s = (status || '').toUpperCase();
    switch (s) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Completed
          </span>
        );
      case 'IN_PROGRESS':
      case 'CONNECTED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="w-3 h-3 text-blue-600 animate-spin" />
            In Progress
          </span>
        );
      case 'RINGING':
      case 'INITIATED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-600" />
            {s === 'RINGING' ? 'Ringing' : 'Initiated'}
          </span>
        );
      case 'BUSY':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
            <AlertCircle className="w-3 h-3 text-orange-600" />
            Busy
          </span>
        );
      case 'NO_ANSWER':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200">
            <XCircle className="w-3 h-3 text-neutral-500" />
            No Answer
          </span>
        );
      case 'FAILED':
      case 'REJECTED':
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3 h-3 text-rose-600" />
            {s.charAt(0) + s.slice(1).toLowerCase()}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-neutral-50 text-neutral-600 border border-neutral-200">
            {status}
          </span>
        );
    }
  };

  const getSyncBadge = (syncStatus: string) => {
    const s = (syncStatus || '').toUpperCase();
    switch (s) {
      case 'SYNCED':
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
            SYNCED
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-2.5 h-2.5 text-amber-600" />
            PENDING
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
            FAILED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-neutral-100 text-neutral-600">
            {s}
          </span>
        );
    }
  };

  const getTransferBadge = (transferStatus?: string | null, dest?: string | null) => {
    if (!transferStatus || transferStatus === 'NOT_REQUESTED') return null;
    const s = transferStatus.toUpperCase();
    switch (s) {
      case 'TRANSFERRED':
      case 'COMPLETED':
        return (
          <span
            title={dest ? `Call transferred to ${dest}` : 'Call transferred'}
            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
          >
            <PhoneForwarded className="w-2.5 h-2.5 text-emerald-600" />
            Transferred
          </span>
        );
      case 'INITIATED':
        return (
          <span
            title={dest ? `Transferring to ${dest}` : 'Transfer initiated'}
            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200"
          >
            <RotateCw className="w-2.5 h-2.5 text-amber-600 animate-spin" />
            Transferring
          </span>
        );
      case 'REQUESTED':
        return (
          <span
            title="AI requested transfer"
            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200"
          >
            <PhoneForwarded className="w-2.5 h-2.5 text-blue-600" />
            Transfer Req
          </span>
        );
      case 'BUSY':
        return (
          <span
            title={dest ? `Transfer target ${dest} was busy` : 'Destination busy'}
            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200"
          >
            <PhoneOff className="w-2.5 h-2.5 text-orange-600" />
            Transfer Busy
          </span>
        );
      case 'NO_ANSWER':
        return (
          <span
            title={dest ? `Transfer target ${dest} did not answer` : 'Destination unanswered'}
            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200"
          >
            <Clock className="w-2.5 h-2.5 text-neutral-500" />
            No Answer
          </span>
        );
      case 'FAILED':
      case 'REJECTED':
        return (
          <span
            title="Transfer attempt failed or was rejected by telephony provider"
            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200"
          >
            <AlertTriangle className="w-2.5 h-2.5 text-rose-600" />
            Transfer Failed
          </span>
        );
      default:
        return null;
    }
  };

  const totalPages = Math.ceil(totalCalls / pageSize) || 1;

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#084835]/10 flex items-center justify-center text-[#084835]">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#121214] tracking-tight">Call History</h1>
              <p className="text-sm text-[#71717A] mt-0.5">
                Full relational logs, transcripts, recordings, and AI extractions across all Main Agents and Sub-Agents.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchCalls()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#3F3F46] bg-white border border-[#E5E7EB] rounded-lg hover:bg-neutral-50 transition-colors shadow-sm disabled:opacity-50"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#084835]' : ''}`} />
            Refresh
          </button>

          <button
            onClick={handleBulkSyncEligible}
            disabled={bulkSyncing || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#084835] hover:bg-[#063828] rounded-lg transition-colors shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${bulkSyncing ? 'animate-spin' : ''}`} />
            Sync Pending
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 shadow-sm space-y-4">
        {/* Row 1: Search and Primary Entity Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Input */}
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search phone, recipient, or execution ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#121214] placeholder-[#A1A1AA] focus:outline-none focus:ring-1 focus:ring-[#084835] focus:bg-white transition-all"
            />
          </form>

          {/* Agent Type Filter */}
          <div>
            <select
              value={agentTypeFilter}
              onChange={(e) => {
                setAgentTypeFilter(e.target.value as any);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#084835] focus:bg-white transition-all"
            >
              <option value="ALL">All Agent Types</option>
              <option value="MAIN">Main Agents Only</option>
              <option value="SUB">Sub-Agents Only</option>
            </select>
          </div>

          {/* Specific Agent Dropdown */}
          <div>
            <select
              value={agentFilter}
              onChange={(e) => {
                setAgentFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#084835] focus:bg-white transition-all"
            >
              <option value="">All Individual Agents</option>
              {filterOptions.agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} {a.isSubagent ? `(Sub-Agent: ${a.role || 'Assistant'})` : '(Main)'}
                </option>
              ))}
            </select>
          </div>

          {/* Campaign Dropdown */}
          <div>
            <select
              value={campaignFilter}
              onChange={(e) => {
                setCampaignFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#084835] focus:bg-white transition-all"
            >
              <option value="">All Campaigns</option>
              {filterOptions.campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Secondary Filters (Project, Status, Transfer, Media, Dates) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 pt-2 border-t border-neutral-100">
          {/* Project Dropdown */}
          <select
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#3F3F46] focus:outline-none focus:ring-1 focus:ring-[#084835]"
          >
            <option value="">All Projects</option>
            {filterOptions.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* Call Status */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#3F3F46] focus:outline-none focus:ring-1 focus:ring-[#084835]"
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
            <option value="BUSY">Busy</option>
            <option value="NO_ANSWER">No Answer</option>
            <option value="IN_PROGRESS">In Progress</option>
          </select>

          {/* Transfer Status Filter */}
          <select
            value={transferStatusFilter}
            onChange={(e) => {
              setTransferStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#3F3F46] focus:outline-none focus:ring-1 focus:ring-[#084835]"
          >
            <option value="">All Transfers</option>
            <option value="TRANSFERRED">Transferred</option>
            <option value="INITIATED">Transferring</option>
            <option value="REQUESTED">Requested</option>
            <option value="FAILED">Transfer Failed</option>
            <option value="BUSY">Transfer Busy</option>
            <option value="NO_ANSWER">Transfer Unanswered</option>
          </select>

          {/* Transcript Filter */}
          <select
            value={transcriptFilter}
            onChange={(e) => {
              setTranscriptFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#3F3F46] focus:outline-none focus:ring-1 focus:ring-[#084835]"
          >
            <option value="ALL">Transcript: All</option>
            <option value="TRUE">Transcript Available</option>
            <option value="FALSE">No Transcript</option>
          </select>

          {/* Recording Filter */}
          <select
            value={recordingFilter}
            onChange={(e) => {
              setRecordingFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#3F3F46] focus:outline-none focus:ring-1 focus:ring-[#084835]"
          >
            <option value="ALL">Recording: All</option>
            <option value="TRUE">Recording Available</option>
            <option value="FALSE">No Recording</option>
          </select>

          {/* Start Date */}
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#3F3F46] focus:outline-none focus:ring-1 focus:ring-[#084835]"
            placeholder="From Date"
          />

          {/* End Date */}
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-neutral-50 border border-[#E5E7EB] rounded-lg text-[#3F3F46] focus:outline-none focus:ring-1 focus:ring-[#084835]"
              placeholder="To Date"
            />
            <button
              onClick={resetFilters}
              title="Reset Filters"
              className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors shrink-0"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-700 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => fetchCalls()}
            className="font-semibold underline hover:text-rose-900"
          >
            Retry
          </button>
        </div>
      )}

      {/* Calls Table Card */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={8} cols={7} />
          </div>
        ) : calls.length === 0 ? (
          <div className="py-16 text-center px-4">
            <div className="w-12 h-12 rounded-full bg-neutral-100 mx-auto flex items-center justify-center text-neutral-400 mb-3">
              <PhoneCall className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-[#121214]">No call records found</h3>
            <p className="text-xs text-[#71717A] max-w-sm mx-auto mt-1">
              No calls match the selected filters. Try broadening your search or resetting filters.
            </p>
            <button
              onClick={resetFilters}
              className="mt-4 px-3.5 py-1.5 text-xs font-medium text-[#084835] bg-[#084835]/10 hover:bg-[#084835]/20 rounded-lg transition-colors"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#121214]">
              <thead className="bg-[#FAF8F5] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#71717A] uppercase tracking-wider select-none">
                <tr>
                  <th className="py-3 px-4">Customer / Recipient</th>
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Campaign / Project</th>
                  <th className="py-3 px-3">Direction</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-3">Duration</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-3 text-center">Transcript</th>
                  <th className="py-3 px-3 text-center">Recording</th>
                  <th className="py-3 px-3 text-center">Sync</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {calls.map((call) => (
                  <tr
                    key={call.id}
                    onClick={() => openCallDetails(call.id)}
                    className="hover:bg-[#FAF8F5]/80 cursor-pointer transition-colors group"
                  >
                    {/* Customer & Masked Phone */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-neutral-900 group-hover:text-[#084835] transition-colors">
                        {call.customerName || 'Direct Outbound'}
                      </div>
                      <div className="text-[11px] text-[#71717A] font-mono mt-0.5">
                        {call.maskedPhone}
                      </div>
                    </td>

                    {/* Agent Name & Main/Sub-agent indicator */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <Bot className="w-3.5 h-3.5 text-[#084835] shrink-0" />
                        <span className="font-medium text-neutral-900">{call.agentName}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        {call.isSubagent ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 border border-purple-200">
                            <Layers className="w-2.5 h-2.5" />
                            Sub-Agent
                            {call.agentRole ? ` (${call.agentRole})` : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[10px] font-medium px-1.5 py-0.2 rounded bg-neutral-100 text-neutral-600">
                            Main Agent
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Campaign & Project */}
                    <td className="py-3.5 px-4">
                      {call.campaignName ? (
                        <div className="flex items-center gap-1 text-neutral-800 font-medium truncate max-w-[150px]">
                          <Megaphone className="w-3 h-3 text-neutral-400 shrink-0" />
                          <span className="truncate">{call.campaignName}</span>
                        </div>
                      ) : (
                        <span className="text-[#A1A1AA] italic text-[11px]">Direct Outbound</span>
                      )}
                      {call.projectName && call.projectName !== 'Direct' && (
                        <div className="flex items-center gap-1 text-[10px] text-[#71717A] mt-0.5">
                          <Briefcase className="w-2.5 h-2.5 text-neutral-400 shrink-0" />
                          <span className="truncate">{call.projectName}</span>
                        </div>
                      )}
                    </td>

                    {/* Direction */}
                    <td className="py-3.5 px-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600">
                        {call.direction === 'INBOUND' ? (
                          <>
                            <ArrowDownLeft className="w-3 h-3 text-blue-600" />
                            In
                          </>
                        ) : (
                          <>
                            <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                            Out
                          </>
                        )}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        {getStatusBadge(call.status)}
                        {getTransferBadge(call.transferStatus, call.transferDestination)}
                      </div>
                    </td>

                    {/* Duration */}
                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-neutral-700">
                      {formatDuration(call.durationSeconds)}
                    </td>

                    {/* Date and Time */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-[#71717A] text-[11px]">
                      {formatDateTime(call.createdAt)}
                    </td>

                    {/* Transcript Status Indicator */}
                    <td className="py-3.5 px-3 text-center">
                      {call.hasTranscript ? (
                        <span className="inline-flex p-1 rounded-md bg-emerald-50 text-emerald-600" title="Transcript Available">
                          <FileText className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <span className="inline-flex p-1 rounded-md bg-neutral-100 text-neutral-300" title="Transcript Pending / Unavailable">
                          <FileText className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </td>

                    {/* Recording Status Indicator */}
                    <td className="py-3.5 px-3 text-center">
                      {call.hasRecording ? (
                        <span className="inline-flex p-1 rounded-md bg-emerald-50 text-emerald-600" title="Recording Available">
                          <Volume2 className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <span className="inline-flex p-1 rounded-md bg-neutral-100 text-neutral-300" title="Recording Unavailable">
                          <Volume2 className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </td>

                    {/* Sync Status */}
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {getSyncBadge(call.syncStatus)}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleSyncCall(call.id)}
                          disabled={syncingId === call.id}
                          title="Sync with Voice Gateway"
                          className="p-1.5 text-neutral-400 hover:text-[#084835] hover:bg-neutral-100 rounded-lg transition-colors disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${syncingId === call.id ? 'animate-spin text-[#084835]' : ''}`} />
                        </button>
                        <button
                          onClick={() => openCallDetails(call.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-[#084835] bg-[#084835]/5 hover:bg-[#084835]/15 rounded-md transition-colors"
                        >
                          View
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-Side Pagination Bar */}
        <div className="px-4 py-3 bg-[#FAF8F5] border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#71717A]">
          <div>
            Showing{' '}
            <span className="font-semibold text-neutral-800">
              {totalCalls === 0 ? 0 : (page - 1) * pageSize + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-neutral-800">
              {Math.min(page * pageSize, totalCalls)}
            </span>{' '}
            of <span className="font-semibold text-neutral-800">{totalCalls}</span> total calls
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page <= 1 || loading}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E5E7EB] rounded-lg bg-white text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 transition-colors shadow-sm"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>

            <span className="px-3 py-1.5 font-medium text-neutral-800">
              Page {page} of {totalPages}
            </span>

            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page >= totalPages || loading}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E5E7EB] rounded-lg bg-white text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 transition-colors shadow-sm"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* CALL DETAILS DRAWER / MODAL - Rendered above navbar via Portal */}
      {selectedCallId && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] overflow-hidden bg-black/50 backdrop-blur-xs flex justify-end transition-opacity">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-[#E5E7EB] animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#FAF8F5]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#084835]/10 flex items-center justify-center text-[#084835]">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-neutral-900">
                      {selectedCall?.customerName || 'Call Record Details'}
                    </h2>
                    {selectedCall && getStatusBadge(selectedCall.status)}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#71717A] mt-0.5">
                    <span className="font-mono">{selectedCall?.maskedPhone}</span>
                    {selectedCall?.bolnaExecutionId && (
                      <span className="text-[11px] font-mono text-neutral-400">
                        • Exec: {selectedCall.bolnaExecutionId.slice(0, 12)}...
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => selectedCall && handleSyncCall(selectedCall.id)}
                  disabled={syncingId === selectedCall?.id || detailLoading}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#084835] bg-[#084835]/10 hover:bg-[#084835]/20 rounded-lg transition-colors disabled:opacity-50"
                  title="Force Sync with Provider"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingId === selectedCall?.id ? 'animate-spin' : ''}`} />
                  Sync / Retry
                </button>
                <button
                  onClick={() => {
                    setSelectedCallId(null);
                    setSelectedCall(null);
                  }}
                  className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 px-5 border-b border-[#E5E7EB] bg-white text-xs font-medium">
              <button
                onClick={() => setDetailTab('info')}
                className={`py-3 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                  detailTab === 'info'
                    ? 'border-[#084835] text-[#084835] font-semibold'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Call Information
              </button>
              <button
                onClick={() => setDetailTab('transcript')}
                className={`py-3 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                  detailTab === 'transcript'
                    ? 'border-[#084835] text-[#084835] font-semibold'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Transcript
                {selectedCall?.hasTranscript && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                )}
              </button>
              <button
                onClick={() => setDetailTab('recording')}
                className={`py-3 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                  detailTab === 'recording'
                    ? 'border-[#084835] text-[#084835] font-semibold'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                Recording
                {selectedCall?.hasRecording && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                )}
              </button>
              <button
                onClick={() => setDetailTab('extraction')}
                className={`py-3 px-3 border-b-2 transition-colors flex items-center gap-1.5 ${
                  detailTab === 'extraction'
                    ? 'border-[#084835] text-[#084835] font-semibold'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                AI Analysis & Extraction
              </button>
            </div>

            {/* Drawer Body Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {detailLoading ? (
                <DetailPanelSkeleton />
              ) : !selectedCall ? (
                <div className="text-center py-10 text-neutral-500 text-xs">Call details not found</div>
              ) : (
                <>
                  {/* TAB A: CALL INFORMATION */}
                  {detailTab === 'info' && (
                    <div className="space-y-5">
                      {/* Grid 1: Basic Identifiers */}
                      <div className="bg-[#FAF8F5] rounded-xl p-4 border border-[#E5E7EB] space-y-3">
                        <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">Telephony Identifiers</h4>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-neutral-500 text-[11px]">Customer Phone:</span>
                            <div className="font-mono font-semibold text-neutral-900 mt-0.5">{selectedCall.maskedPhone}</div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Caller CLI:</span>
                            <div className="font-mono text-neutral-800 mt-0.5">{selectedCall.callerPhone || '+91-INDIACALLING'}</div>
                          </div>
                          <div className="col-span-2">
                            <span className="text-neutral-500 text-[11px]">Telephony Execution ID:</span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-xs bg-white px-2 py-1 rounded border border-[#E5E7EB] text-neutral-800 break-all select-all">
                                {selectedCall.bolnaExecutionId || '—'}
                              </span>
                              {selectedCall.bolnaExecutionId && (
                                <button
                                  onClick={() => copyToClipboard(selectedCall.bolnaExecutionId!, 'exec')}
                                  className="p-1 text-neutral-400 hover:text-neutral-700 rounded transition-colors shrink-0"
                                  title="Copy Execution ID"
                                >
                                  {copiedId === 'exec' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Live Call Transfer & Human Escalation Card */}
                      {(selectedCall.transferStatus || selectedCall.transferDestination || (selectedCall.safeProviderMetadata as any)?.transfer_call_data) && (
                        <div className="bg-[#F4F5F7] rounded-xl p-4 border border-[#E5E7EB] space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-[#121214] uppercase tracking-wider flex items-center gap-1.5">
                              <PhoneForwarded className="w-3.5 h-3.5 text-[#FF6A00]" />
                              Live Call Transfer &amp; Escalation
                            </h4>
                            {getTransferBadge(selectedCall.transferStatus, selectedCall.transferDestination)}
                          </div>
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-neutral-500 text-[11px]">Transfer Target:</span>
                              <div className="font-mono font-semibold text-neutral-900 mt-0.5">
                                {selectedCall.transferDestination ? (selectedCall.transferDestination.length > 5 ? selectedCall.transferDestination.slice(0, 3) + '••••' + selectedCall.transferDestination.slice(-4) : selectedCall.transferDestination) : 'Not configured'}
                              </div>
                            </div>
                            <div>
                              <span className="text-neutral-500 text-[11px]">Handoff Status:</span>
                              <div className="font-semibold text-neutral-900 mt-0.5">
                                {selectedCall.transferStatus || 'NOT_REQUESTED'}
                              </div>
                            </div>
                            {selectedCall.transferData && (
                              <div className="col-span-2 pt-2 border-t border-[#E5E7EB]/60 text-[11px] text-neutral-600 space-y-1">
                                {selectedCall.transferData.duration && (
                                  <div>Transferred Talk Time: <span className="font-mono font-semibold">{selectedCall.transferData.duration}s</span></div>
                                )}
                                {selectedCall.transferData.provider_call_id && (
                                  <div>Provider Call Leg: <span className="font-mono">{selectedCall.transferData.provider_call_id}</span></div>
                                )}
                                {selectedCall.transferData.termination_reason && (
                                  <div>Transfer Termination: <span className="font-mono">{selectedCall.transferData.termination_reason}</span></div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Grid 2: Agent & Organization Relationship */}
                      <div className="bg-white rounded-xl p-4 border border-[#E5E7EB] space-y-3">
                        <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">Agent & Association</h4>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-neutral-500 text-[11px]">Assigned Agent:</span>
                            <div className="font-semibold text-neutral-900 mt-0.5 flex items-center gap-1.5">
                              <Bot className="w-3.5 h-3.5 text-[#084835]" />
                              {selectedCall.agent?.name || 'Default Voice Agent'}
                            </div>
                            {selectedCall.agent?.isSubagent && (
                              <div className="mt-1 text-[11px] text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded inline-block">
                                Sub-Agent of: {selectedCall.agent.parentAgentName || 'Main Agent'}
                              </div>
                            )}
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Role / Type:</span>
                            <div className="text-neutral-800 mt-0.5 font-medium">
                              {selectedCall.agent?.isSubagent ? `Sub-Agent (${selectedCall.agent.agentRole || 'Assistant'})` : 'Main Voice Agent'}
                            </div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Campaign:</span>
                            <div className="text-neutral-800 font-medium mt-0.5">
                              {selectedCall.campaign?.name || 'Direct Outbound'}
                            </div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Project:</span>
                            <div className="text-neutral-800 font-medium mt-0.5">
                              {selectedCall.project?.name || 'Standard Calling'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Grid 3: Call Timing & Duration */}
                      <div className="bg-white rounded-xl p-4 border border-[#E5E7EB] space-y-3">
                        <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">Timing & Billing</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-neutral-500 text-[11px]">Start Time:</span>
                            <div className="text-neutral-800 mt-0.5 text-[11px] font-mono">{formatDateTime(selectedCall.startTime)}</div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">End Time:</span>
                            <div className="text-neutral-800 mt-0.5 text-[11px] font-mono">{formatDateTime(selectedCall.endTime)}</div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Actual Duration:</span>
                            <div className="font-semibold text-neutral-900 mt-0.5 font-mono">{formatDuration(selectedCall.durationSeconds)}</div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Billable Seconds:</span>
                            <div className="text-neutral-800 mt-0.5 font-mono">{selectedCall.billableSeconds}s</div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Usage Charge:</span>
                            <div className="font-semibold text-[#084835] mt-0.5">₹{selectedCall.billableAmountInr.toFixed(2)}</div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Termination Reason:</span>
                            <div className="text-neutral-800 mt-0.5 text-[11px] font-mono bg-neutral-100 px-1.5 py-0.5 rounded inline-block">
                              {selectedCall.terminationReason || 'normal_clearing'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Grid 4: Telephony Network Diagnostics */}
                      <div className="bg-[#FAF8F5] rounded-xl p-4 border border-[#E5E7EB] space-y-2">
                        <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">Telephony Diagnostics</h4>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-neutral-500 text-[11px]">Provider:</span>
                            <div className="font-medium text-neutral-800">{selectedCall.safeProviderMetadata.provider}</div>
                          </div>
                          <div>
                            <span className="text-neutral-500 text-[11px]">Carrier:</span>
                            <div className="font-medium text-neutral-800">{selectedCall.safeProviderMetadata.carrier || 'Standard Telecom'}</div>
                          </div>
                          {selectedCall.safeProviderMetadata.hangupBy && (
                            <div>
                              <span className="text-neutral-500 text-[11px]">Disconnected By:</span>
                              <div className="text-neutral-800">{selectedCall.safeProviderMetadata.hangupBy}</div>
                            </div>
                          )}
                          {selectedCall.lastSyncedAt && (
                            <div>
                              <span className="text-neutral-500 text-[11px]">Last Sync Timestamp:</span>
                              <div className="text-neutral-800 text-[11px] font-mono">{formatDateTime(selectedCall.lastSyncedAt)}</div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB B: TRANSCRIPT */}
                  {detailTab === 'transcript' && (
                    <div className="space-y-4">
                      {/* Transcript Header Actions */}
                      <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-neutral-800">Conversation Turns</span>
                          {selectedCall.transcriptStatus === 'AVAILABLE' ? (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Verified
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                              {selectedCall.transcriptStatus}
                            </span>
                          )}
                        </div>
                        {selectedCall.hasTranscript && (
                          <button
                            onClick={copyTranscriptText}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-neutral-600 bg-neutral-100 hover:bg-neutral-200 rounded transition-colors"
                          >
                            {copiedTranscript ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            {copiedTranscript ? 'Copied' : 'Copy Full Transcript'}
                          </button>
                        )}
                      </div>

                      {/* Transcript Content or States */}
                      {selectedCall.transcriptStatus === 'PENDING' ? (
                        <div className="p-8 text-center bg-amber-50/50 rounded-xl border border-amber-200 space-y-2">
                          <Clock className="w-8 h-8 text-amber-600 mx-auto animate-pulse" />
                          <h4 className="text-xs font-bold text-amber-900">
                            Call completed — provider data processing pending
                          </h4>
                          <p className="text-[11px] text-amber-700 max-w-sm mx-auto">
                            Voice AI gateway is compiling the transcript audio chunks. Click Sync below to re-check.
                          </p>
                          <button
                            onClick={() => handleSyncCall(selectedCall.id)}
                            disabled={syncingId === selectedCall.id}
                            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors shadow-sm"
                          >
                            <RefreshCw className={`w-3 h-3 ${syncingId === selectedCall.id ? 'animate-spin' : ''}`} />
                            Sync Now
                          </button>
                        </div>
                      ) : selectedCall.transcriptStatus === 'UNAVAILABLE' ? (
                        <div className="p-8 text-center bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
                          <AlertCircle className="w-8 h-8 text-neutral-400 mx-auto" />
                          <h4 className="text-xs font-bold text-neutral-800">
                            Transcript unavailable — retry synchronization
                          </h4>
                          <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
                            No transcript was captured or the call ended prior to speech exchange.
                          </p>
                          <button
                            onClick={() => handleSyncCall(selectedCall.id)}
                            disabled={syncingId === selectedCall.id}
                            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#084835] hover:bg-[#063828] rounded-lg transition-colors shadow-sm"
                          >
                            <RefreshCw className={`w-3 h-3 ${syncingId === selectedCall.id ? 'animate-spin' : ''}`} />
                            Retry Synchronization
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {selectedCall.transcriptTurns.map((turn, i) => (
                            <div
                              key={i}
                              className={`p-3.5 rounded-xl text-xs space-y-1 ${
                                turn.role === 'assistant'
                                  ? 'bg-[#FAF8F5] border border-[#E5E7EB] ml-4'
                                  : 'bg-white border border-neutral-200 mr-4 shadow-2xs'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-neutral-900 flex items-center gap-1">
                                  {turn.role === 'assistant' ? (
                                    <>
                                      <Bot className="w-3.5 h-3.5 text-[#084835]" />
                                      {turn.speaker}
                                    </>
                                  ) : (
                                    <>
                                      <User className="w-3.5 h-3.5 text-neutral-500" />
                                      {turn.speaker}
                                    </>
                                  )}
                                </span>
                                {turn.time && (
                                  <span className="text-[10px] text-neutral-400 font-mono">{turn.time}</span>
                                )}
                              </div>
                              <p className="text-neutral-800 leading-relaxed whitespace-pre-wrap">{turn.content}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB C: RECORDING */}
                  {detailTab === 'recording' && (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                        <h4 className="text-xs font-semibold text-neutral-800">Voice Recording Playback</h4>
                        {selectedCall.hasRecording && (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Available
                          </span>
                        )}
                      </div>

                      {selectedCall.hasRecording && selectedCall.recordingUrl ? (
                        <div className="bg-[#FAF8F5] rounded-xl p-6 border border-[#E5E7EB] space-y-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-[#084835] text-white flex items-center justify-center">
                              <Volume2 className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="text-xs font-bold text-neutral-900">Audio Telephony Recording</div>
                              <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                                Duration: {formatDuration(selectedCall.durationSeconds)}
                              </div>
                            </div>
                          </div>

                          {/* Authenticated HTML5 Audio Player */}
                          <div className="pt-2">
                            <audio
                              controls
                              preload="metadata"
                              className="w-full h-10 rounded-lg focus:outline-none"
                              src={selectedCall.recordingUrl}
                            >
                              Your browser does not support the audio element.
                            </audio>
                          </div>

                          <div className="pt-2 flex items-center justify-between text-xs text-neutral-500 border-t border-neutral-200">
                            <span>Hosted Telephony Media</span>
                            <a
                              href={selectedCall.recordingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#084835] hover:underline"
                            >
                              Open in New Tab
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      ) : selectedCall.status === 'IN_PROGRESS' || selectedCall.syncStatus === 'PENDING' ? (
                        <div className="p-8 text-center bg-amber-50/50 rounded-xl border border-amber-200 space-y-2">
                          <Clock className="w-8 h-8 text-amber-600 mx-auto animate-pulse" />
                          <h4 className="text-xs font-bold text-amber-900">
                            Call completed — provider data processing pending
                          </h4>
                          <p className="text-[11px] text-amber-700 max-w-sm mx-auto">
                            The recording file is currently being finalized on the voice carrier gateway.
                          </p>
                          <button
                            onClick={() => handleSyncCall(selectedCall.id)}
                            disabled={syncingId === selectedCall.id}
                            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors shadow-sm"
                          >
                            <RefreshCw className={`w-3 h-3 ${syncingId === selectedCall.id ? 'animate-spin' : ''}`} />
                            Sync Now
                          </button>
                        </div>
                      ) : (
                        <div className="p-8 text-center bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
                          <AlertCircle className="w-8 h-8 text-neutral-400 mx-auto" />
                          <h4 className="text-xs font-bold text-neutral-800">
                            Recording not available from provider
                          </h4>
                          <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
                            No recording was retained for this call session or call terminated before audio connection.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB D: AI EXTRACTION & ANALYSIS */}
                  {detailTab === 'extraction' && (
                    <div className="space-y-4">
                      {/* Top Action Bar */}
                      <div className="flex items-center justify-between pb-1">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-500" />
                          <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
                            Comprehensive Call Intelligence
                          </h4>
                        </div>
                        <button
                          onClick={() => handleReanalyzeCall(selectedCall.id)}
                          disabled={analyzingId === selectedCall.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50 transition shadow-sm"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${analyzingId === selectedCall.id ? 'animate-spin' : ''}`} />
                          {analyzingId === selectedCall.id ? 'Analyzing with Groq...' : 'Re-analyze Transcript'}
                        </button>
                      </div>

                      {/* Card A: Complete Conversation Analysis Narrative */}
                      <div className="bg-[#FAF8F5] rounded-xl p-4 border border-[#E5E7EB] space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-amber-600" /> Complete Conversation Analysis
                          </span>
                          {(selectedCall.aiAnalysis?.comprehensiveParagraph || selectedCall.summary) && (
                            <button
                              onClick={() => {
                                const textToCopy = selectedCall.aiAnalysis?.comprehensiveParagraph || selectedCall.summary || '';
                                navigator.clipboard.writeText(textToCopy);
                                setCopiedParagraph(true);
                                setTimeout(() => setCopiedParagraph(false), 2000);
                              }}
                              className="text-[11px] text-neutral-500 hover:text-neutral-900 flex items-center gap-1 font-medium transition"
                            >
                              {copiedParagraph ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                              {copiedParagraph ? 'Copied' : 'Copy'}
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-neutral-800 leading-relaxed font-normal whitespace-pre-line">
                          {selectedCall.aiAnalysis?.comprehensiveParagraph ||
                           selectedCall.summary ||
                           'No comprehensive narrative analysis generated yet. Click "Re-analyze Transcript" above to evaluate with Groq.'}
                        </p>
                      </div>

                      {/* Card B: Lead Qualification & Classification */}
                      <div className="p-4 bg-white border border-[#E5E7EB] rounded-xl space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                            Lead Qualification & Classification
                          </span>
                          <span className={`px-2.5 py-1 text-xs font-bold rounded-md border ${
                            (selectedCall.aiAnalysis?.classification || selectedCall.qualificationStatus) === 'HOT'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : (selectedCall.aiAnalysis?.classification || selectedCall.qualificationStatus) === 'WARM'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : (selectedCall.aiAnalysis?.classification || selectedCall.qualificationStatus) === 'COLD'
                              ? 'bg-slate-100 text-slate-800 border-slate-300'
                              : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                          }`}>
                            {selectedCall.aiAnalysis?.classification || selectedCall.qualificationStatus || 'INSUFFICIENT INFORMATION'}
                          </span>
                        </div>
                        <div className="text-xs text-neutral-600 bg-neutral-50 p-2.5 rounded-lg border border-neutral-100">
                          <span className="font-semibold text-neutral-700">Classification Reasoning: </span>
                          {selectedCall.aiAnalysis?.classificationReasoning ||
                           'Evaluated based on customer verbal responses and expressed sales intent.'}
                        </div>
                      </div>

                      {/* Card C: Customer Sentiment & Detected Intent */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3.5 bg-white border border-[#E5E7EB] rounded-xl text-xs space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-neutral-500 text-[11px] font-semibold uppercase">Customer Sentiment</span>
                            <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${
                              (selectedCall.aiAnalysis?.sentiment || selectedCall.sentiment) === 'POSITIVE'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : (selectedCall.aiAnalysis?.sentiment || selectedCall.sentiment) === 'NEGATIVE'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : (selectedCall.aiAnalysis?.sentiment || selectedCall.sentiment) === 'MIXED'
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                            }`}>
                              {selectedCall.aiAnalysis?.sentiment || selectedCall.sentiment || 'NEUTRAL'}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-600 line-clamp-2">
                            {selectedCall.aiAnalysis?.sentimentReasoning || 'Assessed through tonal inflection and customer responses.'}
                          </p>
                        </div>

                        <div className="p-3.5 bg-white border border-[#E5E7EB] rounded-xl text-xs space-y-1.5">
                          <span className="text-neutral-500 text-[11px] font-semibold uppercase">Detected Intent</span>
                          <div className="font-bold text-neutral-900 text-xs">
                            {selectedCall.aiAnalysis?.detectedIntent || selectedCall.intent || 'General Inquiry'}
                          </div>
                          <p className="text-[11px] text-neutral-500">
                            Primary customer objective identified from transcript turns.
                          </p>
                        </div>
                      </div>

                      {/* Card D: Recommended Next Action */}
                      <div className="p-4 bg-white border border-[#E5E7EB] rounded-xl space-y-1.5">
                        <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-neutral-700" /> Recommended Next Action
                        </span>
                        <p className="text-xs text-neutral-800 font-medium">
                          {selectedCall.aiAnalysis?.recommendedNextAction ||
                           selectedCall.extractionData?.recommended_next_action ||
                           'Review call details and coordinate follow-up with the account owner.'}
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
