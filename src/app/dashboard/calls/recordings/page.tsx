'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Volume2, RotateCw, Download, AlertCircle, Search } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, PageHeader, CardSkeleton } from '@/components/ui';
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

export default function RecordingsPage() {
  const [recordings, setRecordings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const fetchRecordings = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/calls/recordings');
      if (!res.ok) throw new Error('Failed to load recordings');
      const data = await res.json();
      setRecordings(data.recordings || []);
    } catch (err: any) {
      setError(err.message || 'Error loading recordings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecordings();
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return recordings;
    return recordings.filter(
      (r) =>
        r.lead_name?.toLowerCase().includes(q) ||
        r.agent_name?.toLowerCase().includes(q) ||
        r.maskedPhone?.includes(q)
    );
  }, [recordings, query]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Recordings"
        subtitle="Listen back to calls to check tone, accuracy and how customers responded."
        breadcrumbs={[
          { label: 'Call history', href: '/dashboard/call-history' },
          { label: 'Recordings' },
        ]}
        badge={
          <Badge variant="neutral" className="tabular-nums">
            {recordings.length} {recordings.length === 1 ? 'recording' : 'recordings'}
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchRecordings}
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
            We couldn&apos;t load recordings. {error}.
          </span>
          <Button variant="outline" size="sm" onClick={fetchRecordings}>
            Try again
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : recordings.length === 0 ? (
        <EmptyState
          icon={<Volume2 className="w-5 h-5" aria-hidden="true" />}
          title="No recordings yet"
          description="Recordings of completed calls appear here once the provider has processed the audio."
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
        <>
          <div className="max-w-md">
            <label htmlFor="recording-search" className="sr-only">
              Search recordings
            </label>
            <Input
              id="recording-search"
              type="search"
              placeholder="Search by contact, agent or number"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              leftIcon={<Search className="w-3.5 h-3.5" aria-hidden="true" />}
            />
          </div>

          {visible.length === 0 ? (
            <EmptyState
              compact
              title="No recordings match your search"
              description="Try a different name or number."
              action={
                <Button variant="outline" size="sm" onClick={() => setQuery('')}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visible.map((rec) => (
                <li key={rec.id}>
                  <Card padding="md" className="h-full flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#17150F] truncate">
                          {rec.lead_name || rec.maskedPhone || 'Unknown contact'}
                        </h3>
                        <p className="text-xs text-[#6E6556] mt-0.5 truncate">
                          {rec.lead_name && rec.maskedPhone && (
                            <span className="tabular-nums">{rec.maskedPhone}, </span>
                          )}
                          {rec.agent_name || 'AI agent'}
                        </p>
                      </div>
                      {rec.status && (
                        <Badge variant={rec.status === 'COMPLETED' ? 'success' : 'neutral'} dot>
                          {sentenceCase(rec.status)}
                        </Badge>
                      )}
                    </div>

                    <audio
                      controls
                      preload="none"
                      className="w-full h-10"
                      aria-label={`Recording of call with ${rec.lead_name || rec.maskedPhone || 'contact'}`}
                    >
                      <source src={rec.recording_url} type="audio/wav" />
                      Your browser does not support audio playback.
                    </audio>

                    <div className="mt-auto flex items-center justify-between gap-3 text-xs text-[#6E6556] pt-3 border-t border-[#EDE6D8]">
                      <span className="tabular-nums">
                        {formatEventDateTime(rec.start_time || rec.created_at)}
                        <span className="text-[#A3998A]">, {formatSeconds(rec.duration_seconds)}</span>
                      </span>
                      <a
                        href={rec.recording_url}
                        target="_blank"
                        rel="noreferrer"
                        download
                        className="text-[#E65C00] hover:text-[#C24D00] font-medium inline-flex items-center gap-1 transition-colors shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        Download
                      </a>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
