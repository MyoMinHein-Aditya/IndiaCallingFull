'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  PhoneCall,
  RotateCw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Volume2,
  ExternalLink,
  X,
  RefreshCw,
  AlertCircle,
  Megaphone,
  Bot,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  Layers,
  ArrowUpRight,
  ArrowDownLeft,
  AlertTriangle,
  PhoneForwarded,
  PhoneOff,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Tabs,
  TableSkeleton,
  DetailPanelSkeleton,
  useToast,
} from '@/components/ui';
import { SingleCustomerCallModal } from '@/components/calling/SingleCustomerCallModal';
import TranscriptChat from '@/components/calls/TranscriptChat';
import { formatEventDateTime } from '@/lib/utils/dateTime';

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
  const [detailTab, setDetailTab] = useState<'info' | 'transcript' | 'recording'>('info');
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedCallId) {
        setSelectedCallId(null);
        setSelectedCall(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCallId]);

  // Sync state
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [singleCallModalOpen, setSingleCallModalOpen] = useState(false);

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
    setTransferStatusFilter('');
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

  const handleBulkSyncEligible = async () => {
    try {
      setBulkSyncing(true);
      const eligibleCalls = calls.filter(
        (c) => c.bolnaExecutionId && (c.syncStatus === 'PENDING' || !c.hasTranscript || !c.hasRecording)
      );

      let successCount = 0;
      for (const call of eligibleCalls.slice(0, 5)) {
        try {
          const res = await fetch(`/api/calls/${call.id}/sync`, { method: 'POST' });
          if (res.ok) successCount++;
        } catch {}
      }

      const recRes = await fetch('/api/calls/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const recData = await recRes.json().catch(() => ({}));

      if (recRes.ok) {
        toast.success(
          recData.message || `Synchronized ${successCount} call(s).`
        );
      } else if (successCount > 0) {
        toast.success(`Synchronized ${successCount} call(s).`);
      } else {
        toast.info('No calls currently pending synchronization.');
      }
      fetchCalls();
    } catch (err: any) {
      toast.error(err.message || 'Reconciliation failed');
    } finally {
      setBulkSyncing(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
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
    return formatEventDateTime(dateStr, true);
  };

  const getStatusBadge = (status: string) => {
    const s = (status || '').toUpperCase();
    switch (s) {
      case 'COMPLETED':
        return (
          <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
            Completed
          </Badge>
        );
      case 'IN_PROGRESS':
      case 'CONNECTED':
        return (
          <Badge variant="info" icon={<Clock className="w-3 h-3 animate-spin" />}>
            In Progress
          </Badge>
        );
      case 'RINGING':
      case 'INITIATED':
        return (
          <Badge variant="warning" icon={<Clock className="w-3 h-3" />}>
            {s === 'RINGING' ? 'Ringing' : 'Initiated'}
          </Badge>
        );
      case 'BUSY':
        return (
          <Badge variant="orange" icon={<AlertCircle className="w-3 h-3" />}>
            Busy
          </Badge>
        );
      case 'NO_ANSWER':
        return (
          <Badge variant="neutral" icon={<XCircle className="w-3 h-3" />}>
            No Answer
          </Badge>
        );
      case 'FAILED':
      case 'REJECTED':
      case 'CANCELLED':
        return (
          <Badge variant="error" icon={<XCircle className="w-3 h-3" />}>
            {s.charAt(0) + s.slice(1).toLowerCase()}
          </Badge>
        );
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  const getSyncBadge = (syncStatus: string) => {
    const s = (syncStatus || '').toUpperCase();
    switch (s) {
      case 'SYNCED':
      case 'COMPLETED':
        return (
          <Badge variant="success" icon={<CheckCircle2 className="w-2.5 h-2.5" />}>
            SYNCED
          </Badge>
        );
      case 'PENDING':
        return (
          <Badge variant="warning" icon={<Clock className="w-2.5 h-2.5" />}>
            PENDING
          </Badge>
        );
      case 'FAILED':
        return (
          <Badge variant="error" icon={<AlertCircle className="w-2.5 h-2.5" />}>
            FAILED
          </Badge>
        );
      default:
        return <Badge variant="neutral">{s}</Badge>;
    }
  };

  const getTransferBadge = (transferStatus?: string | null, dest?: string | null) => {
    if (!transferStatus || transferStatus === 'NOT_REQUESTED') return null;
    const s = transferStatus.toUpperCase();
    switch (s) {
      case 'TRANSFERRED':
      case 'COMPLETED':
        return (
          <Badge
            variant="success"
            icon={<PhoneForwarded className="w-2.5 h-2.5" />}
            title={dest ? `Call transferred to ${dest}` : 'Call transferred'}
          >
            Transferred
          </Badge>
        );
      case 'INITIATED':
        return (
          <Badge
            variant="warning"
            icon={<RotateCw className="w-2.5 h-2.5 animate-spin" />}
            title={dest ? `Transferring to ${dest}` : 'Transfer initiated'}
          >
            Transferring
          </Badge>
        );
      case 'REQUESTED':
        return (
          <Badge variant="info" icon={<PhoneForwarded className="w-2.5 h-2.5" />}>
            Transfer Req
          </Badge>
        );
      case 'BUSY':
        return (
          <Badge variant="orange" icon={<PhoneOff className="w-2.5 h-2.5" />}>
            Transfer Busy
          </Badge>
        );
      case 'NO_ANSWER':
        return (
          <Badge variant="neutral" icon={<Clock className="w-2.5 h-2.5" />}>
            No Answer
          </Badge>
        );
      case 'FAILED':
      case 'REJECTED':
        return (
          <Badge variant="error" icon={<AlertTriangle className="w-2.5 h-2.5" />}>
            Transfer Failed
          </Badge>
        );
      default:
        return null;
    }
  };

  const totalPages = Math.ceil(totalCalls / pageSize) || 1;

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <PageHeader
        title="Call History"
        subtitle="Full relational logs, transcripts, and recordings across all Main Agents and Sub-Agents."
        badge={
          <Badge variant="neutral" icon={<PhoneCall className="w-3 h-3 text-[#EA580C]" />}>
            {totalCalls} Calls
          </Badge>
        }
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setSingleCallModalOpen(true)}
              leftIcon={<PhoneCall className="w-3.5 h-3.5" />}
            >
              New Call
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchCalls()}
              disabled={loading}
              leftIcon={
                <RotateCw
                  className={`w-3.5 h-3.5 ${
                    loading ? 'animate-spin text-[#EA580C]' : ''
                  }`}
                />
              }
            >
              Refresh
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleBulkSyncEligible}
              loading={bulkSyncing}
              disabled={loading}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Reconcile / Sync
            </Button>
          </>
        }
      />

      {/* Filter Toolbar */}
      <Card padding="sm" className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <form onSubmit={handleSearchSubmit}>
            <Input
              type="text"
              placeholder="Search phone, customer, or exec ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-3.5 h-3.5" />}
            />
          </form>

          <Select
            value={agentTypeFilter}
            onChange={(e) => {
              setAgentTypeFilter(e.target.value as any);
              setPage(1);
            }}
          >
            <option value="ALL">All Agent Types</option>
            <option value="MAIN">Main Agents Only</option>
            <option value="SUB">Sub-Agents Only</option>
          </Select>

          <Select
            value={agentFilter}
            onChange={(e) => {
              setAgentFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Individual Agents</option>
            {filterOptions.agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}{' '}
                {a.isSubagent ? `(Sub-Agent: ${a.role || 'Assistant'})` : '(Main)'}
              </option>
            ))}
          </Select>

          <Select
            value={campaignFilter}
            onChange={(e) => {
              setCampaignFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Campaigns</option>
            {filterOptions.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-[#E4E4E7]">
          <Select
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Projects</option>
            {filterOptions.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
            <option value="BUSY">Busy</option>
            <option value="NO_ANSWER">No Answer</option>
            <option value="IN_PROGRESS">In Progress</option>
          </Select>

          <Select
            value={transferStatusFilter}
            onChange={(e) => {
              setTransferStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Transfers</option>
            <option value="TRANSFERRED">Transferred</option>
            <option value="INITIATED">Transferring</option>
            <option value="REQUESTED">Requested</option>
            <option value="FAILED">Transfer Failed</option>
            <option value="BUSY">Transfer Busy</option>
            <option value="NO_ANSWER">Transfer Unanswered</option>
          </Select>

          <Select
            value={transcriptFilter}
            onChange={(e) => {
              setTranscriptFilter(e.target.value as any);
              setPage(1);
            }}
          >
            <option value="ALL">Transcript: All</option>
            <option value="TRUE">Transcript Available</option>
            <option value="FALSE">No Transcript</option>
          </Select>

          <Select
            value={recordingFilter}
            onChange={(e) => {
              setRecordingFilter(e.target.value as any);
              setPage(1);
            }}
          >
            <option value="ALL">Recording: All</option>
            <option value="TRUE">Recording Available</option>
            <option value="FALSE">No Recording</option>
          </Select>

          <Input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            title="From Date"
          />

          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="flex-1"
              title="To Date"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={resetFilters}
              title="Reset Filters"
              className="px-2.5 shrink-0"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Error Banner */}
      {error && (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex items-center justify-between text-[#B91C1C] text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchCalls()}>
            Retry
          </Button>
        </div>
      )}

      {/* Calls Table + Mobile Cards */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={8} cols={7} />
          </div>
        ) : calls.length === 0 ? (
          <EmptyState
            icon={<PhoneCall className="w-5 h-5" />}
            title="No call records found"
            description="No calls match the selected filters. Try broadening your search or resetting filters."
            action={
              <Button variant="outline" size="sm" onClick={resetFilters}>
                Reset All Filters
              </Button>
            }
          />
        ) : (
          <>
            {/* Mobile Stacked Cards (< md) */}
            <div className="md:hidden divide-y divide-[#E4E4E7]">
              {calls.map((call) => (
                <div
                  key={call.id}
                  onClick={() => openCallDetails(call.id)}
                  className="p-4 space-y-2.5 hover:bg-[#FAFAFA] cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-xs text-[#18181B]">
                        {call.customerName || 'Direct Outbound'}
                      </div>
                      <div className="text-[11px] font-mono text-[#71717A]">
                        {call.maskedPhone}
                      </div>
                    </div>
                    {getStatusBadge(call.status)}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#71717A]">
                    <span className="inline-flex items-center gap-1 text-[#18181B] font-medium">
                      <Bot className="w-3 h-3 text-[#EA580C]" />
                      {call.agentName}
                    </span>
                    <span>•</span>
                    <span>{call.campaignName || 'Direct Outbound'}</span>
                    <span>•</span>
                    <span className="font-mono">{formatDuration(call.durationSeconds)}</span>
                    <span>•</span>
                    <span className="font-mono font-semibold text-[#18181B]">
                      ₹{Number(call.billableAmountInr || 0).toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#71717A]">
                      {formatDateTime(call.startTime || call.createdAt)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {call.hasTranscript && (
                        <span className="p-1 rounded-md bg-[#F0FDF4] text-[#16A34A]">
                          <FileText className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {call.hasRecording && (
                        <span className="p-1 rounded-md bg-[#F0FDF4] text-[#16A34A]">
                          <Volume2 className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {getSyncBadge(call.syncStatus)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-[#18181B]">
                <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[11px] font-semibold text-[#71717A] uppercase tracking-wider select-none">
                  <tr>
                    <th className="py-3 px-3">Customer / Phone</th>
                    <th className="py-3 px-3">Agent</th>
                    <th className="py-3 px-3">Campaign</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Duration / Cost</th>
                    <th className="py-3 px-3">Timestamp</th>
                    <th className="py-3 px-3 text-center">Media & Sync</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {calls.map((call) => (
                    <tr
                      key={call.id}
                      onClick={() => openCallDetails(call.id)}
                      className="hover:bg-[#FAFAFA] cursor-pointer transition-colors group"
                    >
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-[#18181B] group-hover:text-[#EA580C] transition-colors flex items-center gap-1.5">
                          <span className="truncate max-w-[150px]">{call.customerName || 'Direct Outbound'}</span>
                          {call.direction === 'INBOUND' ? (
                            <span title="Inbound Call" className="inline-flex shrink-0">
                              <ArrowDownLeft className="w-3 h-3 text-[#2563EB]" />
                            </span>
                          ) : (
                            <span title="Outbound Call" className="inline-flex shrink-0">
                              <ArrowUpRight className="w-3 h-3 text-[#16A34A]" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#71717A] font-mono mt-0.5">
                          {call.maskedPhone}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <Bot className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                          <span className="font-medium text-[#18181B] truncate max-w-[140px]">
                            {call.agentName}
                          </span>
                        </div>
                        <div className="mt-1">
                          {call.isSubagent ? (
                            <Badge variant="info" icon={<Layers className="w-2.5 h-2.5" />}>
                              Sub-Agent{call.agentRole ? ` (${call.agentRole})` : ''}
                            </Badge>
                          ) : (
                            <Badge variant="neutral">Main Agent</Badge>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        {call.campaignName ? (
                          <div className="flex items-center gap-1 text-[#18181B] font-medium truncate max-w-[140px]">
                            <Megaphone className="w-3 h-3 text-[#71717A] shrink-0" />
                            <span className="truncate">{call.campaignName}</span>
                          </div>
                        ) : (
                          <span className="text-[#71717A] italic text-[11px]">
                            Direct Outbound
                          </span>
                        )}
                        {call.projectName && call.projectName !== 'Direct' && (
                          <div className="flex items-center gap-1 text-[10px] text-[#71717A] mt-0.5">
                            <Briefcase className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{call.projectName}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          {getStatusBadge(call.status)}
                          {getTransferBadge(call.transferStatus, call.transferDestination)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-mono text-[#18181B] font-medium">
                          {formatDuration(call.durationSeconds)}
                        </div>
                        <div className="font-mono text-[11px] font-semibold text-[#71717A] mt-0.5">
                          ₹{Number(call.billableAmountInr || 0).toFixed(2)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap text-[#71717A] text-[11px]">
                        {formatDateTime(call.startTime || call.createdAt)}
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <span
                            className={`inline-flex p-1 rounded-md ${
                              call.hasTranscript
                                ? 'bg-[#F0FDF4] text-[#16A34A]'
                                : 'bg-[#F4F4F5] text-[#D4D4D8]'
                            }`}
                            title={
                              call.hasTranscript
                                ? 'Transcript Available'
                                : 'Transcript Unavailable'
                            }
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </span>
                          <span
                            className={`inline-flex p-1 rounded-md ${
                              call.hasRecording
                                ? 'bg-[#F0FDF4] text-[#16A34A]'
                                : 'bg-[#F4F4F5] text-[#D4D4D8]'
                            }`}
                            title={
                              call.hasRecording
                                ? 'Recording Available'
                                : 'Recording Unavailable'
                            }
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </span>
                          {getSyncBadge(call.syncStatus)}
                        </div>
                      </td>

                      <td
                        className="py-3.5 px-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleSyncCall(call.id)}
                            disabled={syncingId === call.id}
                            title="Sync with Voice Gateway"
                            className="h-7 px-2"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                syncingId === call.id
                                  ? 'animate-spin text-[#EA580C]'
                                  : 'text-[#71717A]'
                              }`}
                            />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openCallDetails(call.id)}
                            className="h-7 px-2.5 text-[11px]"
                          >
                            View
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Server-Side Pagination Bar */}
        <div className="px-4 py-3 bg-[#FAFAFA] border-t border-[#E4E4E7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#71717A]">
          <div>
            Showing{' '}
            <span className="font-semibold text-[#18181B] font-mono">
              {totalCalls === 0 ? 0 : (page - 1) * pageSize + 1}
            </span>{' '}
            to{' '}
            <span className="font-semibold text-[#18181B] font-mono">
              {Math.min(page * pageSize, totalCalls)}
            </span>{' '}
            of{' '}
            <span className="font-semibold text-[#18181B] font-mono">
              {totalCalls}
            </span>{' '}
            total calls
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page <= 1 || loading}
              leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            >
              Previous
            </Button>

            <span className="px-3 py-1.5 font-mono font-medium text-[#18181B]">
              {page} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page >= totalPages || loading}
              rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {/* CALL DETAILS SIDE DRAWER */}
      {selectedCallId &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] overflow-hidden bg-black/50 backdrop-blur-xs flex justify-end"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedCallId(null);
                setSelectedCall(null);
              }
            }}
          >
            <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-[#E4E4E7]">
              {/* Drawer Header */}
              <div className="p-5 border-b border-[#E4E4E7] flex items-center justify-between bg-[#FAFAFA]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C] shrink-0">
                    <PhoneCall className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-semibold text-[#18181B] truncate">
                        {selectedCall?.customerName || 'Call Record Details'}
                      </h2>
                      {selectedCall && getStatusBadge(selectedCall.status)}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#71717A] mt-0.5">
                      <span className="font-mono">{selectedCall?.maskedPhone}</span>
                      {selectedCall?.bolnaExecutionId && (
                        <span className="text-[11px] font-mono">
                          • Exec: {selectedCall.bolnaExecutionId.slice(0, 12)}...
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => selectedCall && handleSyncCall(selectedCall.id)}
                    loading={syncingId === selectedCall?.id}
                    disabled={detailLoading}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    title="Force Sync with Provider"
                  >
                    Sync
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCallId(null);
                      setSelectedCall(null);
                    }}
                    className="p-1.5 text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5] rounded-lg transition-colors"
                    aria-label="Close drawer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="px-5 pt-2 bg-white">
                <Tabs
                  value={detailTab}
                  onChange={(id) => setDetailTab(id as any)}
                  items={[
                    {
                      id: 'info',
                      label: 'Call Information',
                      icon: <PhoneCall className="w-3.5 h-3.5" />,
                    },
                    {
                      id: 'transcript',
                      label: 'Transcript',
                      icon: <FileText className="w-3.5 h-3.5" />,
                    },
                    {
                      id: 'recording',
                      label: 'Recording',
                      icon: <Volume2 className="w-3.5 h-3.5" />,
                    },
                  ]}
                />
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                {detailLoading ? (
                  <DetailPanelSkeleton />
                ) : !selectedCall ? (
                  <div className="text-center py-10 text-[#71717A] text-xs">
                    Call details not found
                  </div>
                ) : (
                  <>
                    {/* TAB A: CALL INFORMATION */}
                    {detailTab === 'info' && (
                      <div className="space-y-5">
                        {/* AI Summary, Sentiment & Intent Banner */}
                        {(selectedCall.summary ||
                          selectedCall.sentiment ||
                          selectedCall.intent) && (
                          <div className="p-4 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] space-y-2">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <span className="text-xs font-semibold text-[#C2410C] flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-[#EA580C]" />
                                AI Call Summary &amp; Signals
                              </span>
                              <div className="flex items-center gap-1.5">
                                {selectedCall.sentiment && (
                                  <Badge variant="success">{selectedCall.sentiment}</Badge>
                                )}
                                {selectedCall.intent && (
                                  <Badge variant="orange">{selectedCall.intent}</Badge>
                                )}
                              </div>
                            </div>
                            {selectedCall.summary && (
                              <p className="text-xs text-[#18181B] leading-relaxed">
                                {selectedCall.summary}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Telephony Identifiers */}
                        <div className="bg-[#FAFAFA] rounded-2xl p-4 border border-[#E4E4E7] space-y-3">
                          <h4 className="text-[11px] font-semibold text-[#71717A] uppercase tracking-wider">
                            Telephony Identifiers
                          </h4>
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Customer Phone:
                              </span>
                              <div className="font-mono font-semibold text-[#18181B] mt-0.5">
                                {selectedCall.maskedPhone}
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Caller CLI:
                              </span>
                              <div className="font-mono text-[#18181B] mt-0.5">
                                {selectedCall.callerPhone || '+91-INDIACALLING'}
                              </div>
                            </div>
                            <div className="col-span-2">
                              <span className="text-[#71717A] text-[11px]">
                                Telephony Execution ID:
                              </span>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="font-mono text-xs bg-white px-2.5 py-1 rounded-lg border border-[#E4E4E7] text-[#18181B] break-all select-all">
                                  {selectedCall.bolnaExecutionId || '—'}
                                </span>
                                {selectedCall.bolnaExecutionId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyToClipboard(
                                        selectedCall.bolnaExecutionId!,
                                        'exec'
                                      )
                                    }
                                    className="p-1.5 text-[#71717A] hover:text-[#18181B] rounded-lg transition-colors shrink-0"
                                    title="Copy Execution ID"
                                  >
                                    {copiedId === 'exec' ? (
                                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Live Call Transfer Card */}
                        {(selectedCall.transferStatus ||
                          selectedCall.transferDestination ||
                          (selectedCall.safeProviderMetadata as any)
                            ?.transfer_call_data) && (
                          <div className="bg-[#FAFAFA] rounded-2xl p-4 border border-[#E4E4E7] space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="text-[11px] font-semibold text-[#18181B] uppercase tracking-wider flex items-center gap-1.5">
                                <PhoneForwarded className="w-3.5 h-3.5 text-[#EA580C]" />
                                Live Call Transfer &amp; Escalation
                              </h4>
                              {getTransferBadge(
                                selectedCall.transferStatus,
                                selectedCall.transferDestination
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs">
                              <div>
                                <span className="text-[#71717A] text-[11px]">
                                  Transfer Target:
                                </span>
                                <div className="font-mono font-semibold text-[#18181B] mt-0.5">
                                  {selectedCall.transferDestination
                                    ? selectedCall.transferDestination.length > 5
                                      ? selectedCall.transferDestination.slice(0, 3) +
                                        '••••' +
                                        selectedCall.transferDestination.slice(-4)
                                      : selectedCall.transferDestination
                                    : 'Not configured'}
                                </div>
                              </div>
                              <div>
                                <span className="text-[#71717A] text-[11px]">
                                  Handoff Status:
                                </span>
                                <div className="font-semibold text-[#18181B] mt-0.5">
                                  {selectedCall.transferStatus || 'NOT_REQUESTED'}
                                </div>
                              </div>
                              {selectedCall.transferData && (
                                <div className="col-span-2 pt-2 border-t border-[#E4E4E7] text-[11px] text-[#71717A] space-y-1">
                                  {selectedCall.transferData.duration && (
                                    <div>
                                      Transferred Talk Time:{' '}
                                      <span className="font-mono font-semibold text-[#18181B]">
                                        {selectedCall.transferData.duration}s
                                      </span>
                                    </div>
                                  )}
                                  {selectedCall.transferData.provider_call_id && (
                                    <div>
                                      Provider Call Leg:{' '}
                                      <span className="font-mono">
                                        {selectedCall.transferData.provider_call_id}
                                      </span>
                                    </div>
                                  )}
                                  {selectedCall.transferData.termination_reason && (
                                    <div>
                                      Transfer Termination:{' '}
                                      <span className="font-mono">
                                        {selectedCall.transferData.termination_reason}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Agent & Association */}
                        <div className="bg-white rounded-2xl p-4 border border-[#E4E4E7] space-y-3">
                          <h4 className="text-[11px] font-semibold text-[#71717A] uppercase tracking-wider">
                            Agent &amp; Association
                          </h4>
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Assigned Agent:
                              </span>
                              <div className="font-semibold text-[#18181B] mt-0.5 flex items-center gap-1.5">
                                <Bot className="w-3.5 h-3.5 text-[#EA580C]" />
                                {selectedCall.agent?.name || 'Default Voice Agent'}
                              </div>
                              {selectedCall.agent?.isSubagent && (
                                <Badge variant="info" className="mt-1">
                                  Sub-Agent of:{' '}
                                  {selectedCall.agent.parentAgentName || 'Main Agent'}
                                </Badge>
                              )}
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Role / Type:
                              </span>
                              <div className="text-[#18181B] mt-0.5 font-medium">
                                {selectedCall.agent?.isSubagent
                                  ? `Sub-Agent (${
                                      selectedCall.agent.agentRole || 'Assistant'
                                    })`
                                  : 'Main Voice Agent'}
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Campaign:
                              </span>
                              <div className="mt-0.5">
                                <Badge variant="neutral">
                                  {selectedCall.campaign?.name || 'Direct Outbound'}
                                </Badge>
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Project:
                              </span>
                              <div className="mt-0.5">
                                <Badge variant="neutral">
                                  {selectedCall.project?.name || 'Standard Calling'}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Timing & Billing */}
                        <div className="bg-white rounded-2xl p-4 border border-[#E4E4E7] space-y-3">
                          <h4 className="text-[11px] font-semibold text-[#71717A] uppercase tracking-wider">
                            Timing &amp; Billing
                          </h4>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Start Time:
                              </span>
                              <div className="text-[#18181B] mt-0.5 text-[11px] font-mono">
                                {formatDateTime(selectedCall.startTime)}
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                End Time:
                              </span>
                              <div className="text-[#18181B] mt-0.5 text-[11px] font-mono">
                                {formatDateTime(selectedCall.endTime)}
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Actual Duration:
                              </span>
                              <div className="font-semibold text-[#18181B] mt-0.5 font-mono">
                                {formatDuration(selectedCall.durationSeconds)}
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Billable Seconds:
                              </span>
                              <div className="text-[#18181B] mt-0.5 font-mono">
                                {selectedCall.billableSeconds}s
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Usage Charge:
                              </span>
                              <div className="font-semibold text-[#EA580C] mt-0.5 font-mono">
                                ₹{selectedCall.billableAmountInr.toFixed(2)}
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Termination Reason:
                              </span>
                              <div className="mt-0.5">
                                <Badge variant="neutral">
                                  {selectedCall.terminationReason || 'normal_clearing'}
                                </Badge>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Telephony Network Diagnostics */}
                        <div className="bg-[#FAFAFA] rounded-2xl p-4 border border-[#E4E4E7] space-y-2">
                          <h4 className="text-[11px] font-semibold text-[#71717A] uppercase tracking-wider">
                            Telephony Diagnostics
                          </h4>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Provider:
                              </span>
                              <div className="font-medium text-[#18181B]">
                                {selectedCall.safeProviderMetadata.provider}
                              </div>
                            </div>
                            <div>
                              <span className="text-[#71717A] text-[11px]">
                                Carrier:
                              </span>
                              <div className="font-medium text-[#18181B]">
                                {selectedCall.safeProviderMetadata.carrier ||
                                  'Standard Telecom'}
                              </div>
                            </div>
                            {selectedCall.safeProviderMetadata.hangupBy && (
                              <div>
                                <span className="text-[#71717A] text-[11px]">
                                  Disconnected By:
                                </span>
                                <div className="text-[#18181B]">
                                  {selectedCall.safeProviderMetadata.hangupBy}
                                </div>
                              </div>
                            )}
                            {selectedCall.lastSyncedAt && (
                              <div>
                                <span className="text-[#71717A] text-[11px]">
                                  Last Sync Timestamp:
                                </span>
                                <div className="text-[#18181B] text-[11px] font-mono">
                                  {formatDateTime(selectedCall.lastSyncedAt)}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB B: TRANSCRIPT */}
                    {detailTab === 'transcript' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-[#E4E4E7]">
                          <span className="text-xs font-semibold text-[#18181B]">
                            Conversation Turns
                          </span>
                          <Badge
                            variant={
                              selectedCall.transcriptStatus === 'AVAILABLE'
                                ? 'success'
                                : 'warning'
                            }
                          >
                            {selectedCall.transcriptStatus === 'AVAILABLE'
                              ? 'Verified'
                              : selectedCall.transcriptStatus}
                          </Badge>
                        </div>

                        {selectedCall.transcriptStatus === 'PENDING' ? (
                          <div className="p-8 text-center bg-[#FFFBEB] rounded-2xl border border-[#FDE68A] space-y-2.5">
                            <Clock className="w-8 h-8 text-[#D97706] mx-auto animate-pulse" />
                            <h4 className="text-xs font-semibold text-[#B45309]">
                              Call completed — provider data processing pending
                            </h4>
                            <p className="text-[11px] text-[#B45309] max-w-sm mx-auto">
                              Voice AI gateway is compiling the transcript audio chunks. Click Sync below to re-check.
                            </p>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleSyncCall(selectedCall.id)}
                              loading={syncingId === selectedCall.id}
                              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                            >
                              Sync Now
                            </Button>
                          </div>
                        ) : selectedCall.transcriptStatus === 'UNAVAILABLE' ? (
                          <div className="p-8 text-center bg-[#FAFAFA] rounded-2xl border border-[#E4E4E7] space-y-2.5">
                            <AlertCircle className="w-8 h-8 text-[#71717A] mx-auto" />
                            <h4 className="text-xs font-semibold text-[#18181B]">
                              Transcript unavailable — retry synchronization
                            </h4>
                            <p className="text-[11px] text-[#71717A] max-w-sm mx-auto">
                              No transcript was captured or the call ended prior to speech exchange.
                            </p>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleSyncCall(selectedCall.id)}
                              loading={syncingId === selectedCall.id}
                              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                            >
                              Retry Synchronization
                            </Button>
                          </div>
                        ) : (
                          <TranscriptChat
                            transcriptText={selectedCall.transcriptText}
                            transcriptJson={selectedCall.transcriptTurns}
                            agentName={
                              selectedCall.agent?.name || 'AI Voice Agent'
                            }
                            customerName={
                              selectedCall.customerName || 'Customer'
                            }
                            maxHeight="max-h-[520px]"
                            showCopyButton={true}
                          />
                        )}
                      </div>
                    )}

                    {/* TAB C: RECORDING */}
                    {detailTab === 'recording' && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-[#E4E4E7]">
                          <h4 className="text-xs font-semibold text-[#18181B]">
                            Voice Recording Playback
                          </h4>
                          {selectedCall.hasRecording && (
                            <Badge variant="success">Available</Badge>
                          )}
                        </div>

                        {selectedCall.hasRecording && selectedCall.recordingUrl ? (
                          <div className="bg-[#FAFAFA] rounded-2xl p-6 border border-[#E4E4E7] space-y-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-[#18181B] text-[#FED7AA] flex items-center justify-center">
                                <Volume2 className="w-5 h-5" />
                              </div>
                              <div>
                                <div className="text-xs font-semibold text-[#18181B]">
                                  Audio Telephony Recording
                                </div>
                                <div className="text-[11px] text-[#71717A] font-mono mt-0.5">
                                  Duration:{' '}
                                  {formatDuration(selectedCall.durationSeconds)}
                                </div>
                              </div>
                            </div>

                            <audio
                              controls
                              preload="metadata"
                              className="w-full h-10 rounded-lg focus:outline-none"
                              src={selectedCall.recordingUrl}
                            >
                              Your browser does not support the audio element.
                            </audio>

                            <div className="pt-2 flex items-center justify-between text-xs text-[#71717A] border-t border-[#E4E4E7]">
                              <span>Hosted Telephony Media</span>
                              <a
                                href={selectedCall.recordingUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-[#EA580C] hover:text-[#C2410C] hover:underline"
                              >
                                Open in New Tab
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        ) : selectedCall.status === 'IN_PROGRESS' ||
                          selectedCall.syncStatus === 'PENDING' ? (
                          <div className="p-8 text-center bg-[#FFFBEB] rounded-2xl border border-[#FDE68A] space-y-2.5">
                            <Clock className="w-8 h-8 text-[#D97706] mx-auto animate-pulse" />
                            <h4 className="text-xs font-semibold text-[#B45309]">
                              Call completed — provider data processing pending
                            </h4>
                            <p className="text-[11px] text-[#B45309] max-w-sm mx-auto">
                              The recording file is currently being finalized on the voice carrier gateway.
                            </p>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleSyncCall(selectedCall.id)}
                              loading={syncingId === selectedCall.id}
                              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                            >
                              Sync Now
                            </Button>
                          </div>
                        ) : (
                          <EmptyState
                            compact
                            icon={<AlertCircle className="w-5 h-5" />}
                            title="Recording not available from provider"
                            description="No recording was retained for this call session or call terminated before audio connection."
                          />
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      <SingleCustomerCallModal
        isOpen={singleCallModalOpen}
        onClose={() => setSingleCallModalOpen(false)}
        onSuccess={() => fetchCalls()}
      />
    </div>
  );
}
