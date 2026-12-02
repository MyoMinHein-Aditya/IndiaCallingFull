'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { FileText, RotateCw, Search, AlertCircle, ChevronLeft } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Skeleton,
  TranscriptSkeleton,
} from '@/components/ui';
import TranscriptChat from '@/components/calls/TranscriptChat';
import { formatEventDateTime } from '@/lib/utils/dateTime';

function formatSeconds(total: number) {
  const s = Math.max(0, Math.round(Number(total) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}

function sentenceCase(value?: string) {
  const s = (value || '').replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function TranscriptsPage() {
  const [calls, setCalls] = useState<any[]>([]);
  const [selectedCall, setSelectedCall] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  // On small screens we show either the list or the reader.
  const [mobileReading, setMobileReading] = useState(false);

  const fetchTranscripts = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/calls/transcripts');
      if (!res.ok) throw new Error('Failed to load transcripts');
      const data = await res.json();
      setCalls(data.calls || []);
      if (data.calls?.length > 0 && !selectedCall) {
        setSelectedCall(data.calls[0]);
      }
    } catch (err: any) {
      setError(err.message || 'Error loading transcripts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTranscripts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredCalls = calls.filter(
    (c) =>
      c.recipient_phone?.includes(searchQuery) ||
      c.maskedPhone?.includes(searchQuery) ||
      c.lead_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.transcript_text?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Transcripts"
        subtitle="Read every conversation turn by turn, and search across what was said."
        breadcrumbs={[
          { label: 'Call history', href: '/dashboard/call-history' },
          { label: 'Transcripts' },
        ]}
        badge={
          <Badge variant="neutral" className="tabular-nums">
            {calls.length} {calls.length === 1 ? 'transcript' : 'transcripts'}
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchTranscripts}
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
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            We couldn&apos;t load transcripts. {error}.
          </span>
          <Button variant="outline" size="sm" onClick={fetchTranscripts}>
            Try again
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card padding="sm" className="space-y-3">
            <Skeleton className="h-9" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </Card>
          <div className="lg:col-span-2">
            <TranscriptSkeleton />
          </div>
        </div>
      ) : calls.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-5 h-5" aria-hidden="true" />}
          title="No transcripts yet"
          description="When a call connects and people speak, its transcript is indexed here."
          action={
            <Link
              href="/dashboard/call-history"
              className="inline-flex items-center h-8 px-3 text-xs font-medium rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] text-[#17150F] hover:bg-[#F5F1E8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
            >
              Go to call history
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:h-[calc(100vh-220px)] lg:min-h-[560px]">
          {/* Call list */}
          <Card
            className={`flex flex-col overflow-hidden max-h-[70vh] lg:max-h-none ${
              mobileReading ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div className="p-3 border-b border-[#E6DFD1]">
              <label htmlFor="transcript-search" className="sr-only">
                Search transcripts
              </label>
              <Input
                id="transcript-search"
                type="search"
                placeholder="Search words, names or numbers"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="w-3.5 h-3.5" aria-hidden="true" />}
              />
            </div>

            {filteredCalls.length === 0 ? (
              <p className="p-6 text-sm text-[#6E6556] text-center">
                Nothing matches &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <ul className="flex-1 overflow-y-auto divide-y divide-[#EDE6D8]">
                {filteredCalls.map((call) => {
                  const isSelected = selectedCall?.id === call.id;
                  return (
                    <li key={call.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCall(call);
                          setMobileReading(true);
                        }}
                        aria-current={isSelected ? 'true' : undefined}
                        className={`w-full text-left px-4 py-3 transition-colors border-l-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E65C00] ${
                          isSelected
                            ? 'bg-[#FFF4E8]/70 border-[#FF6A00]'
                            : 'border-transparent hover:bg-[#FAF7F0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#17150F] truncate">
                            {call.lead_name || call.maskedPhone}
                          </span>
                          <span className="text-[11px] text-[#A3998A] tabular-nums shrink-0">
                            {call.start_time ? formatEventDateTime(call.start_time) : 'Recent'}
                          </span>
                        </div>
                        <div className="text-xs text-[#6E6556] truncate mt-0.5">
                          {call.agent_name || 'AI agent'}
                        </div>
                        {call.transcript_text && (
                          <div className="text-xs text-[#A3998A] line-clamp-2 mt-1">
                            {call.transcript_text.substring(0, 120)}
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* Reader */}
          <Card
            className={`lg:col-span-2 flex-col overflow-hidden ${
              mobileReading ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {selectedCall ? (
              <div className="flex flex-col h-full min-h-0">
                <div className="px-5 py-4 border-b border-[#E6DFD1] flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileReading(false)}
                      className="lg:hidden mb-2 inline-flex items-center gap-1 text-xs font-medium text-[#6E6556] hover:text-[#17150F] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      All transcripts
                    </button>
                    <h2 className="font-display text-xl text-[#17150F] truncate">
                      {selectedCall.lead_name || selectedCall.maskedPhone || 'Unknown contact'}
                    </h2>
                    <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6E6556]">
                      {selectedCall.lead_name && selectedCall.maskedPhone && (
                        <div>
                          <dt className="sr-only">Number</dt>
                          <dd className="tabular-nums">{selectedCall.maskedPhone}</dd>
                        </div>
                      )}
                      <div className="flex gap-1">
                        <dt>Agent</dt>
                        <dd className="text-[#17150F]">{selectedCall.agent_name || 'AI agent'}</dd>
                      </div>
                      <div className="flex gap-1">
                        <dt>Duration</dt>
                        <dd className="text-[#17150F] tabular-nums">
                          {formatSeconds(selectedCall.duration_seconds)}
                        </dd>
                      </div>
                      <div className="flex gap-1">
                        <dt>Charge</dt>
                        <dd className="text-[#17150F] tabular-nums">
                          ₹{Number(selectedCall.billableAmountInr || 0).toFixed(2)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  {selectedCall.qualification_status && (
                    <Badge variant="neutral" className="shrink-0">
                      {sentenceCase(selectedCall.qualification_status)}
                    </Badge>
                  )}
                </div>

                <div className="flex-1 p-4 sm:p-5 overflow-y-auto min-h-0">
                  <TranscriptChat
                    transcriptText={selectedCall.transcript_text}
                    transcriptJson={selectedCall.transcript_json}
                    agentName={selectedCall.agent_name || 'AI voice agent'}
                    customerName={selectedCall.lead_name || 'Customer'}
                    maxHeight="max-h-[60vh] lg:max-h-[calc(100vh-400px)]"
                    showCopyButton={true}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full text-[#6E6556] text-sm p-8">
                Choose a call to read its transcript.
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
