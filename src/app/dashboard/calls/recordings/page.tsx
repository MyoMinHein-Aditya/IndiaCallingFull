'use client';

import React, { useState, useEffect } from 'react';
import {
  Volume2,
  RotateCw,
  Download,
  Calendar,
  AlertCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  CardSkeleton,
} from '@/components/ui';
import { formatEventDateTime } from '@/lib/utils/dateTime';

export default function RecordingsPage() {
  const [recordings, setRecordings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Audio Call Recordings"
        subtitle="Listen to recorded voice audio streams, verify voice tone, and review customer interactions."
        breadcrumbs={[
          { label: 'Call History', href: '/dashboard/call-history' },
          { label: 'Recordings' },
        ]}
        badge={
          <Badge variant="neutral" icon={<Volume2 className="w-3 h-3 text-[#EA580C]" />}>
            {recordings.length} Clips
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
                className={`w-3.5 h-3.5 ${
                  loading ? 'animate-spin text-[#EA580C]' : ''
                }`}
              />
            }
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-3">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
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
          icon={<Volume2 className="w-5 h-5" />}
          title="No recordings available"
          description="Audio URLs captured from completed voice phone calls will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {recordings.map((rec) => (
            <Card key={rec.id} padding="md" hoverable className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-[#18181B] text-sm">
                    {rec.lead_name || 'Prospect'}{' '}
                    <span className="font-mono text-xs text-[#71717A]">
                      ({rec.maskedPhone})
                    </span>
                  </h3>
                  <div className="text-xs text-[#71717A] mt-0.5">
                    Agent: {rec.agent_name} • Duration:{' '}
                    <span className="font-mono">{rec.duration_seconds}s</span>
                  </div>
                </div>
                <Badge variant="success" dot>
                  {rec.status}
                </Badge>
              </div>

              <div className="p-3 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7]">
                <audio controls className="w-full h-8">
                  <source src={rec.recording_url} type="audio/wav" />
                  Your browser does not support audio playback.
                </audio>
              </div>

              <div className="flex items-center justify-between text-xs text-[#71717A] pt-2 border-t border-[#E4E4E7]">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatEventDateTime(rec.start_time || rec.created_at)}
                </span>
                <a
                  href={rec.recording_url}
                  target="_blank"
                  rel="noreferrer"
                  download
                  className="text-[#EA580C] hover:text-[#C2410C] font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Audio
                </a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
