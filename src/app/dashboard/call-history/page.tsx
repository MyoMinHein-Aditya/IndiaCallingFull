'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { PhoneCall, RotateCw, RefreshCw, AlertTriangle } from 'lucide-react';
import { Badge, Button, PageHeader, useToast } from '@/components/ui';
import { SingleCustomerCallModal } from '@/components/calling/SingleCustomerCallModal';
import {
  EMPTY_FILTERS,
  type CallDetailView,
  type CallFilters,
  type CallListItem,
  type FilterOptions,
} from './callHistoryTypes';
import { CallHistoryFilters } from './CallHistoryFilters';
import { CallHistoryTable } from './CallHistoryTable';
import { CallDetailDrawer, type DetailTab } from './CallDetailDrawer';

const VALID_STATUS_PARAMS = new Set(['COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER', 'IN_PROGRESS']);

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
  const [filters, setFilters] = useState<CallFilters>(EMPTY_FILTERS);
  const [filtersReady, setFiltersReady] = useState(false);

  // Drawer state
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [selectedCall, setSelectedCall] = useState<CallDetailView | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('info');

  // Sync state
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [singleCallModalOpen, setSingleCallModalOpen] = useState(false);

  // Ignore responses from superseded requests (fast typing / filter changes)
  const requestSeq = useRef(0);

  // Honour deep links such as /dashboard/call-history?status=FAILED
  useEffect(() => {
    try {
      const status = new URLSearchParams(window.location.search).get('status');
      if (status && VALID_STATUS_PARAMS.has(status.toUpperCase())) {
        setFilters((f) => ({ ...f, statusFilter: status.toUpperCase() }));
      }
    } catch {
      // ignore malformed URLs
    }
    setFiltersReady(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setSelectedCallId(null);
    setSelectedCall(null);
  }, []);

  useEffect(() => {
    document.body.style.overflow = selectedCallId ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedCallId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedCallId) closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCallId, closeDrawer]);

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
    const seq = ++requestSeq.current;
    try {
      setLoading(true);
      setError(null);

      const offset = (page - 1) * pageSize;
      const params = new URLSearchParams();
      params.set('limit', String(pageSize));
      params.set('offset', String(offset));

      const f = filters;
      if (f.searchQuery.trim()) params.set('search', f.searchQuery.trim());
      if (f.agentFilter) params.set('agentId', f.agentFilter);
      if (f.agentTypeFilter !== 'ALL') params.set('agentType', f.agentTypeFilter);
      if (f.campaignFilter) params.set('campaignId', f.campaignFilter);
      if (f.projectFilter) params.set('projectId', f.projectFilter);
      if (f.statusFilter) params.set('status', f.statusFilter);
      if (f.syncStatusFilter) params.set('syncStatus', f.syncStatusFilter);
      if (f.transferStatusFilter) params.set('transferStatus', f.transferStatusFilter);
      if (f.transcriptFilter === 'TRUE') params.set('hasTranscript', 'true');
      if (f.transcriptFilter === 'FALSE') params.set('hasTranscript', 'false');
      if (f.recordingFilter === 'TRUE') params.set('hasRecording', 'true');
      if (f.recordingFilter === 'FALSE') params.set('hasRecording', 'false');
      if (f.startDate) params.set('startDate', f.startDate);
      if (f.endDate) params.set('endDate', f.endDate);

      const res = await fetch(`/api/calls?${params.toString()}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Failed to fetch call history');
      }

      const data = await res.json();
      if (seq !== requestSeq.current) return;
      setCalls(data.calls || []);
      setTotalCalls(data.total || 0);
    } catch (err: any) {
      if (seq !== requestSeq.current) return;
      setError(err.message || 'Error loading calls');
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    if (!filtersReady) return;
    fetchCalls();
  }, [fetchCalls, filtersReady]);

  const updateFilter = useCallback(
    <K extends keyof CallFilters>(key: K, value: CallFilters[K]) => {
      setFilters((f) => ({ ...f, [key]: value }));
      setPage(1);
    },
    []
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchCalls();
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const hasActiveFilters = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  const openCallDetails = async (callId: string) => {
    setSelectedCallId(callId);
    setSelectedCall(null);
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

      toast.success('Call synced with the provider');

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
        toast.success(recData.message || `Synchronized ${successCount} call(s).`);
      } else if (successCount > 0) {
        toast.success(`Synchronized ${successCount} call(s).`);
      } else {
        toast.info('No calls are waiting to be synced.');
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

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <PageHeader
        title="Call history"
        subtitle="Every call placed or received by your agents, with transcripts, recordings and outcomes."
        badge={
          <Badge variant="neutral" className="tabular-nums">
            {totalCalls.toLocaleString('en-IN')} {totalCalls === 1 ? 'call' : 'calls'}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => fetchCalls()}
              disabled={loading}
              leftIcon={
                <RotateCw
                  className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`}
                  aria-hidden="true"
                />
              }
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleBulkSyncEligible}
              loading={bulkSyncing}
              disabled={loading}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
              title="Fetch missing transcripts, recordings and statuses from the provider"
            >
              Sync with provider
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setSingleCallModalOpen(true)}
              leftIcon={<PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              New call
            </Button>
          </>
        }
      />

      <CallHistoryFilters
        filters={filters}
        options={filterOptions}
        onChange={updateFilter}
        onSearchTextChange={(v) => setFilters((f) => ({ ...f, searchQuery: v }))}
        onSearchSubmit={handleSearchSubmit}
        onReset={resetFilters}
      />

      {error && (
        <div
          role="alert"
          className="p-4 bg-[#FDF1EF] border border-[#F3C9C2] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[#A61F1F] text-sm"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>We couldn&apos;t load your calls. {error}.</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchCalls()}>
            Try again
          </Button>
        </div>
      )}

      <CallHistoryTable
        calls={calls}
        loading={loading}
        totalCalls={totalCalls}
        page={page}
        pageSize={pageSize}
        syncingId={syncingId}
        hasActiveFilters={hasActiveFilters}
        onOpen={openCallDetails}
        onSync={handleSyncCall}
        onResetFilters={resetFilters}
        onNewCall={() => setSingleCallModalOpen(true)}
        onPageChange={setPage}
      />

      <CallDetailDrawer
        open={Boolean(selectedCallId)}
        call={selectedCall}
        loading={detailLoading}
        tab={detailTab}
        onTabChange={setDetailTab}
        onClose={closeDrawer}
        onSync={handleSyncCall}
        syncingId={syncingId}
        copiedId={copiedId}
        onCopy={copyToClipboard}
      />

      <SingleCustomerCallModal
        isOpen={singleCallModalOpen}
        onClose={() => setSingleCallModalOpen(false)}
        onSuccess={() => fetchCalls()}
      />
    </div>
  );
}
