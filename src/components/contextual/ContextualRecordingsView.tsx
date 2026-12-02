'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Volume2,
  Play,
  Pause,
  RotateCw,
  Download,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  DetailPanelSkeleton,
} from '@/components/ui';
import TranscriptChat from '@/components/calls/TranscriptChat';
import { formatEventDateTime } from '@/lib/utils/dateTime';

interface RecordingCall {
  id: string;
  recipient_phone: string;
  maskedPhone?: string;
  duration_seconds: number;
  recording_url: string;
  summary: string | null;
  transcript_text: string | null;
  transcript_json?: Array<{ role: string; message: string; timestamp?: string }>;
  sentiment: string | null;
  start_time: string;
  created_at?: string;
  agent_name?: string;
  lead_name?: string;
}

interface ContextualRecordingsViewProps {
  agentId?: string;
  campaignId?: string;
}

export function ContextualRecordingsView({
  agentId,
  campaignId,
}: ContextualRecordingsViewProps) {
  const [recordings, setRecordings] = useState<RecordingCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentlyPlayingId, setCurrentlyPlayingId] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [selectedCall, setSelectedCall] = useState<RecordingCall | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const fetchRecordings = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (agentId) params.append('agentId', agentId);
      if (campaignId) params.append('campaignId', campaignId);
      params.append('status', 'COMPLETED');
      params.append('limit', '50');

      const res = await fetch(`/api/calls?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const validRecordings = (data.calls || []).filter((c: any) =>
          Boolean(c.recording_url)
        );
        setRecordings(validRecordings);
        if (validRecordings.length > 0) {
          setSelectedCall((prev) => prev || validRecordings[0]);
        }
      }
    } catch (err) {
      console.error('Failed to fetch recordings:', err);
    } finally {
      setLoading(false);
    }
  }, [agentId, campaignId]);

  useEffect(() => {
    fetchRecordings();
  }, [fetchRecordings]);

  const togglePlay = (call: RecordingCall) => {
    if (currentlyPlayingId === call.id) {
      audioRef.current?.pause();
      setCurrentlyPlayingId(null);
    } else {
      setSelectedCall(call);
      setCurrentlyPlayingId(call.id);
      if (audioRef.current) {
        audioRef.current.src = call.recording_url;
        audioRef.current.playbackRate = playbackSpeed;
        audioRef.current.play().catch(() => {});
      }
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  const filteredRecordings = recordings.filter((r) =>
    search
      ? r.recipient_phone.includes(search) ||
        (r.maskedPhone || '').includes(search) ||
        (r.summary || '').toLowerCase().includes(search.toLowerCase())
      : true
  );

  return (
    <div className="space-y-4">
      {/* Search Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="w-full max-w-xs">
          <Input
            type="text"
            placeholder="Search recordings by phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-3.5 h-3.5" />}
          />
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchRecordings}
          leftIcon={
            <RotateCw
              className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin text-[#E65C00]' : ''}`}
            />
          }
        >
          Refresh
        </Button>
      </div>

      {loading ? (
        <DetailPanelSkeleton />
      ) : filteredRecordings.length === 0 ? (
        <EmptyState
          icon={<Volume2 className="w-5 h-5" />}
          title="No audio recordings available yet"
          description={`Audio recordings captured by voice telephony for this ${
            agentId ? 'agent' : 'campaign'
          } will be available here with speaker turns.`}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Audio Player and Selected Call Panel */}
          <Card padding="md" className="lg:col-span-7 space-y-4">
            {selectedCall ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#17150F] font-mono">
                      {selectedCall.maskedPhone || selectedCall.recipient_phone}
                    </h3>
                    <p className="text-[11px] text-[#6E6556] mt-0.5">
                      {formatEventDateTime(selectedCall.start_time || selectedCall.created_at)},{' '}
                      {selectedCall.duration_seconds}s
                    </p>
                  </div>

                  {selectedCall.sentiment && (
                    <Badge variant="success">{selectedCall.sentiment}</Badge>
                  )}
                </div>

                {/* Audio Element & Controls */}
                <div className="p-4 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-3">
                  <audio
                    ref={audioRef}
                    onEnded={() => setCurrentlyPlayingId(null)}
                    controls
                    src={selectedCall.recording_url}
                    className="w-full h-9"
                  />

                  <div className="flex items-center justify-between text-xs pt-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[#6E6556]">
                      <span className="text-[11px]">Speed:</span>
                      {[1.0, 1.25, 1.5].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => handleSpeedChange(spd)}
                          className={`px-2 py-0.5 rounded-md text-[10px] transition-colors ${
                            playbackSpeed === spd
                              ? 'bg-[#E65C00] text-[#FFFDF8]'
                              : 'bg-[#FFFDF8] border border-[#E6DFD1] text-[#17150F]'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>

                    <a
                      href={selectedCall.recording_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E65C00] hover:text-[#C24D00] hover:underline"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download Audio</span>
                    </a>
                  </div>
                </div>

                {/* AI Summary */}
                {selectedCall.summary && (
                  <div className="p-3.5 rounded-xl bg-[#FFF4E8] border border-[#FCD9B6] text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[#C24D00] text-[11px]">
                      <Sparkles className="w-3.5 h-3.5 text-[#E65C00]" />
                      <span>AI Call Executive Summary</span>
                    </div>
                    <p className="text-[#17150F] leading-relaxed">
                      {selectedCall.summary}
                    </p>
                  </div>
                )}

                {/* Dialogue Transcript */}
                <TranscriptChat
                  transcriptText={selectedCall.transcript_text}
                  transcriptJson={selectedCall.transcript_json}
                  agentName={selectedCall.agent_name || 'AI Voice Agent'}
                  customerName={selectedCall.lead_name || 'Customer'}
                  maxHeight="max-h-72"
                />
              </div>
            ) : (
              <div className="p-12 text-center text-xs text-[#6E6556]">
                Select a recording from the list to preview
              </div>
            )}
          </Card>

          {/* Recordings List */}
          <Card className="lg:col-span-5 overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-[#FAF7F0] border-b border-[#E6DFD1] text-xs font-medium text-[#6E6556]">
              Call Recordings ({filteredRecordings.length})
            </div>

            <div className="divide-y divide-[#E6DFD1] max-h-[540px] overflow-y-auto">
              {filteredRecordings.map((rec) => {
                const isSelected = selectedCall?.id === rec.id;
                const isPlaying = currentlyPlayingId === rec.id;
                return (
                  <div
                    key={rec.id}
                    onClick={() => setSelectedCall(rec)}
                    className={`p-3.5 text-xs cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#FFF4E8] border-l-2 border-[#E65C00]'
                        : 'hover:bg-[#FAF7F0]'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold text-[#17150F] font-mono">
                        {rec.maskedPhone || rec.recipient_phone}
                      </div>
                      <div className="text-[11px] text-[#6E6556]">
                        {formatEventDateTime(rec.start_time || rec.created_at)} •{' '}
                        {rec.duration_seconds}s
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePlay(rec);
                      }}
                      className={`p-2 rounded-xl transition-colors shrink-0 ${
                        isPlaying
                          ? 'bg-[#E65C00] text-[#FFFDF8] shadow-xs'
                          : 'border border-[#E6DFD1] bg-[#FFFDF8] hover:bg-[#F5F1E8] text-[#E65C00]'
                      }`}
                      aria-label={isPlaying ? 'Pause recording' : 'Play recording'}
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
