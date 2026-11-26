'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Volume2,
  ArrowLeft,
  RotateCw,
  PhoneCall,
  Download,
  Calendar,
  AlertCircle,
  Play,
} from 'lucide-react';
import { CardSkeleton } from '@/components/ui/Skeleton';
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
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-500">
        <Link href="/dashboard/calls" className="hover:text-neutral-900 flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Calls
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Recordings</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <Volume2 className="w-6 h-6 text-fuchsia-400" />
            Audio Call Recordings
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Listen to recorded voice audio streams, verify voice tone, and review customer interactions.
          </p>
        </div>

        <button
          onClick={fetchRecordings}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium rounded-lg bg-neutral-100 hover:bg-zinc-700 text-neutral-700 flex items-center gap-2"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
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
        <div className="py-16 text-center border border-dashed border-[#E5E7EB] rounded-xl bg-[#F4F5F7]/20">
          <Volume2 className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-medium text-neutral-700">No recordings available</h3>
          <p className="text-xs text-neutral-400 max-w-sm mx-auto mt-1">
            Audio URLs captured from completed voice phone calls will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {recordings.map((rec) => (
            <div
              key={rec.id}
              className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-sm space-y-4 hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-neutral-900 text-sm">
                    {rec.lead_name || 'Prospect'} ({rec.maskedPhone})
                  </h3>
                  <div className="text-xs text-neutral-500 mt-0.5">
                    Agent: {rec.agent_name} | Duration: {rec.duration_seconds}s
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase">
                  {rec.status}
                </span>
              </div>

              {/* Audio Player */}
              <div className="p-3 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB]">
                <audio controls className="w-full h-8 accent-brand">
                  <source src={rec.recording_url} type="audio/wav" />
                  Your browser does not support audio playback.
                </audio>
              </div>

              <div className="flex items-center justify-between text-xs text-neutral-400 pt-2 border-t border-[#E5E7EB]">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatEventDateTime(rec.start_time || rec.created_at)}
                </span>
                <a
                  href={rec.recording_url}
                  target="_blank"
                  rel="noreferrer"
                  download
                  className="hover:text-neutral-900 flex items-center gap-1 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Audio
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
