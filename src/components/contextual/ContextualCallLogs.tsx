'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  PhoneCall,
  RotateCw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Volume2,
  X,
  Flame,
  Sun,
  Snowflake,
  ExternalLink,
} from 'lucide-react';

interface CallRecord {
  id: string;
  recipient_phone: string;
  maskedPhone?: string;
  direction: string;
  status: string;
  duration_seconds: number;
  billable_amount_inr: string | number;
  qualification_status: string;
  summary: string | null;
  transcript_text: string | null;
  transcript_json: any;
  recording_url: string | null;
  sentiment: string | null;
  start_time: string;
}

interface ContextualCallLogsProps {
  agentId?: string;
  campaignId?: string;
}

export function ContextualCallLogs({ agentId, campaignId }: ContextualCallLogsProps) {
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [activeTranscriptCall, setActiveTranscriptCall] = useState<CallRecord | null>(null);
  const [activeAudioCall, setActiveAudioCall] = useState<CallRecord | null>(null);

  const fetchCalls = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (agentId) params.append('agentId', agentId);
      if (campaignId) params.append('campaignId', campaignId);
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (search.trim()) params.append('search', search.trim());
      params.append('limit', '50');

      const res = await fetch(`/api/calls?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setCalls(data.calls || []);
      }
    } catch (err) {
      console.error('Failed to fetch contextual calls:', err);
    } finally {
      setLoading(false);
    }
  }, [agentId, campaignId, statusFilter, search]);

  useEffect(() => {
    fetchCalls();
  }, [fetchCalls]);

  const renderQualificationBadge = (qual: string) => {
    switch (qual) {
      case 'HOT':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <Flame className="w-2.5 h-2.5 text-rose-500 fill-rose-500" />
            HOT
          </span>
        );
      case 'WARM':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Sun className="w-2.5 h-2.5 text-amber-500" />
            WARM
          </span>
        );
      case 'COLD':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Snowflake className="w-2.5 h-2.5 text-blue-400" />
            COLD
          </span>
        );
      case 'CALLBACK_REQUESTED':
      case 'CALLBACK_REQUIRED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            <Clock className="w-2.5 h-2.5 text-purple-500" />
            CALLBACK
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-neutral-50 text-neutral-600 border border-neutral-200">
            {qual || 'UNQUALIFIED'}
          </span>
        );
    }
  };

  const maskPhone = (phone: string) => {
    if (!phone || phone.length < 6) return phone;
    return phone.slice(0, 4) + '******' + phone.slice(-2);
  };

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Search phone or summary..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#71717A] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
          />
        </div>

        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E5E7EB] text-xs font-semibold overflow-x-auto">
          {['ALL', 'COMPLETED', 'BUSY', 'NO_ANSWER', 'FAILED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-[#FF6A00] text-white shadow-xs'
                  : 'text-[#71717A] hover:text-[#121214]'
              }`}
            >
              {st}
            </button>
          ))}
          <button
            onClick={fetchCalls}
            className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 ml-1"
            title="Refresh Calls"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Calls Table */}
      {loading ? (
        <div className="p-12 text-center flex flex-col items-center justify-center gap-2 text-xs text-[#71717A]">
          <RotateCw className="w-6 h-6 animate-spin text-[#FF6A00]" />
          <span>Loading call logs...</span>
        </div>
      ) : calls.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center space-y-2">
          <PhoneCall className="w-8 h-8 text-neutral-300 mx-auto" />
          <div className="text-xs font-semibold text-[#121214]">No call records found</div>
          <p className="text-[11px] text-[#71717A]">
            Calls initiated by this {agentId ? 'agent' : 'campaign'} will appear here with recording links and qualification tags.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-2.5 px-3.5">Time</th>
                  <th className="py-2.5 px-3.5">Recipient</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5">Duration</th>
                  <th className="py-2.5 px-3.5">Cost</th>
                  <th className="py-2.5 px-3.5">Qualification</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {calls.map((call) => (
                  <tr key={call.id} className="hover:bg-[#F4F5F7]/50 transition-colors">
                    <td className="py-2.5 px-3.5 text-[#71717A] whitespace-nowrap">
                      {new Date(call.start_time).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#121214] font-medium">
                      {call.maskedPhone || maskPhone(call.recipient_phone)}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          call.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : call.status === 'BUSY' || call.status === 'NO_ANSWER'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {call.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-[#121214]">
                      {call.duration_seconds}s
                    </td>
                    <td className="py-2.5 px-3.5 font-medium text-[#121214]">
                      ₹{Number(call.billable_amount_inr || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3.5">
                      {renderQualificationBadge(call.qualification_status)}
                    </td>
                    <td className="py-2.5 px-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {call.recording_url && (
                          <button
                            onClick={() => setActiveAudioCall(call)}
                            className="p-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-[#FF6A00]"
                            title="Play Audio Recording"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => setActiveTranscriptCall(call)}
                          className="px-2 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-[11px] font-semibold text-[#121214] flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3 text-[#FF6A00]" />
                          <span>Transcript</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transcript Modal */}
      {activeTranscriptCall && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#FF6A00]" />
                <div>
                  <h3 className="text-sm font-bold text-[#121214]">Call Transcript &amp; Summary</h3>
                  <p className="text-[11px] text-[#71717A]">
                    {activeTranscriptCall.recipient_phone} • {activeTranscriptCall.duration_seconds}s
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTranscriptCall(null)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
              {activeTranscriptCall.summary && (
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
                  <div className="font-semibold text-amber-800 text-[11px]">AI Call Summary</div>
                  <p className="text-neutral-700 leading-relaxed">{activeTranscriptCall.summary}</p>
                </div>
              )}

              <div className="space-y-2">
                <div className="font-semibold text-[#121214] text-xs">Full Dialogue</div>
                {activeTranscriptCall.transcript_text ? (
                  <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] font-sans leading-relaxed text-[#121214] whitespace-pre-wrap">
                    {activeTranscriptCall.transcript_text}
                  </div>
                ) : (
                  <p className="text-[#71717A] italic">No dialogue text captured for this call.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Audio Playback Drawer */}
      {activeAudioCall && (
        <div className="p-3 bg-white border border-[#E5E7EB] rounded-2xl shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs">
            <Volume2 className="w-4 h-4 text-[#FF6A00]" />
            <span className="font-semibold text-[#121214]">Playing Call Recording:</span>
            <span className="font-mono text-[11px] text-[#71717A]">{activeAudioCall.recipient_phone}</span>
          </div>
          <audio controls autoPlay src={activeAudioCall.recording_url || undefined} className="h-8 max-w-xs" />
          <button
            onClick={() => setActiveAudioCall(null)}
            className="p-1 rounded-lg text-neutral-400 hover:text-neutral-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
