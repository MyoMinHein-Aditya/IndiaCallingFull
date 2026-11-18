'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Volume2,
  Play,
  Pause,
  RotateCw,
  FileText,
  Download,
  Search,
  Sparkles,
  User,
  Bot,
  ExternalLink,
} from 'lucide-react';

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
}

interface ContextualRecordingsViewProps {
  agentId?: string;
  campaignId?: string;
}

export function ContextualRecordingsView({ agentId, campaignId }: ContextualRecordingsViewProps) {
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
        // Filter calls that actually have recording URLs
        const validRecordings = (data.calls || []).filter((c: any) => Boolean(c.recording_url));
        setRecordings(validRecordings);
        if (validRecordings.length > 0 && !selectedCall) {
          setSelectedCall(validRecordings[0]);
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
    search ? r.recipient_phone.includes(search) || (r.summary || '').toLowerCase().includes(search.toLowerCase()) : true
  );

  return (
    <div className="space-y-4">
      {/* Search Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="Search recordings by phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-white border border-[#E7E0D5] text-[#292524] placeholder-[#78716C] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
          />
        </div>

        <button
          onClick={fetchRecordings}
          className="p-2 rounded-xl border border-[#E7E0D5] bg-white hover:bg-stone-50 text-stone-500"
          title="Refresh Recordings"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center flex flex-col items-center justify-center gap-2 text-xs text-[#78716C]">
          <RotateCw className="w-6 h-6 animate-spin text-[#FF6A00]" />
          <span>Loading recordings &amp; transcripts...</span>
        </div>
      ) : filteredRecordings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E7E0D5] p-12 text-center space-y-2">
          <Volume2 className="w-8 h-8 text-stone-300 mx-auto" />
          <div className="text-xs font-semibold text-[#292524]">No audio recordings available yet</div>
          <p className="text-[11px] text-[#78716C]">
            Audio recordings captured by Bolna telephony for this {agentId ? 'agent' : 'campaign'} will be available here with speaker turns.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Audio Player and Selected Call Panel */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E7E0D5] p-5 shadow-xs space-y-4">
            {selectedCall ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#292524]">
                      {selectedCall.recipient_phone}
                    </h3>
                    <p className="text-[11px] text-[#78716C]">
                      {new Date(selectedCall.start_time).toLocaleString()} • Duration: {selectedCall.duration_seconds}s
                    </p>
                  </div>

                  {selectedCall.sentiment && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                      {selectedCall.sentiment}
                    </span>
                  )}
                </div>

                {/* Audio Element & Controls */}
                <div className="p-4 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] space-y-3">
                  <audio
                    ref={audioRef}
                    onEnded={() => setCurrentlyPlayingId(null)}
                    controls
                    src={selectedCall.recording_url}
                    className="w-full h-9"
                  />

                  <div className="flex items-center justify-between text-xs pt-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[#78716C]">
                      <span className="text-[10px] uppercase">Speed:</span>
                      {[1.0, 1.25, 1.5].map((spd) => (
                        <button
                          key={spd}
                          onClick={() => handleSpeedChange(spd)}
                          className={`px-2 py-0.5 rounded-md text-[10px] transition-colors ${
                            playbackSpeed === spd
                              ? 'bg-[#FF6A00] text-white'
                              : 'bg-white border border-[#E7E0D5] text-[#292524]'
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
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FF6A00] hover:underline"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download MP3</span>
                    </a>
                  </div>
                </div>

                {/* AI Summary */}
                {selectedCall.summary && (
                  <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-amber-800 text-[11px]">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>AI Call Executive Summary</span>
                    </div>
                    <p className="text-stone-700 leading-relaxed">{selectedCall.summary}</p>
                  </div>
                )}

                {/* Dialogue Transcript */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#292524]">Conversation Dialogue</div>
                  <div className="p-3.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] max-h-[300px] overflow-y-auto space-y-2.5 text-xs">
                    {selectedCall.transcript_text ? (
                      <p className="whitespace-pre-wrap leading-relaxed text-[#292524]">
                        {selectedCall.transcript_text}
                      </p>
                    ) : (
                      <p className="text-stone-500 italic">No transcript turns captured.</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-12 text-center text-xs text-[#78716C]">
                Select a recording from the list to preview
              </div>
            )}
          </div>

          {/* Recordings List */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E7E0D5] overflow-hidden shadow-xs flex flex-col">
            <div className="p-3 bg-[#F7F5F0] border-b border-[#E7E0D5] text-[10px] uppercase font-semibold text-[#78716C]">
              Call Recordings ({filteredRecordings.length})
            </div>

            <div className="divide-y divide-[#E7E0D5] max-h-[500px] overflow-y-auto">
              {filteredRecordings.map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => setSelectedCall(rec)}
                  className={`p-3 text-xs cursor-pointer transition-colors flex items-center justify-between ${
                    selectedCall?.id === rec.id ? 'bg-orange-50/70' : 'hover:bg-[#F7F5F0]/60'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold text-[#292524]">{rec.recipient_phone}</div>
                    <div className="text-[10px] text-[#78716C]">
                      {new Date(rec.start_time).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} • {rec.duration_seconds}s
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlay(rec);
                    }}
                    className={`p-2 rounded-xl transition-colors ${
                      currentlyPlayingId === rec.id
                        ? 'bg-[#FF6A00] text-white shadow-xs'
                        : 'border border-[#E7E0D5] bg-white hover:bg-[#F7F5F0] text-[#FF6A00]'
                    }`}
                  >
                    {currentlyPlayingId === rec.id ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
