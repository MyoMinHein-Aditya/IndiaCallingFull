'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  PhoneCall,
  RotateCw,
  Search,
  Clock,
  FileText,
  Volume2,
  X,
  Flame,
  Sun,
  Snowflake,
} from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  Modal,
  EmptyState,
  TableSkeleton,
} from '@/components/ui';
import TranscriptChat from '@/components/calls/TranscriptChat';
import { formatEventDateTime } from '@/lib/utils/dateTime';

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
  created_at?: string;
  agent_name?: string;
  lead_name?: string;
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
          <Badge variant="error" icon={<Flame className="w-2.5 h-2.5" />}>
            HOT
          </Badge>
        );
      case 'WARM':
        return (
          <Badge variant="warning" icon={<Sun className="w-2.5 h-2.5" />}>
            WARM
          </Badge>
        );
      case 'COLD':
        return (
          <Badge variant="info" icon={<Snowflake className="w-2.5 h-2.5" />}>
            COLD
          </Badge>
        );
      case 'CALLBACK_REQUESTED':
      case 'CALLBACK_REQUIRED':
        return (
          <Badge variant="orange" icon={<Clock className="w-2.5 h-2.5" />}>
            CALLBACK
          </Badge>
        );
      default:
        return <Badge variant="neutral">{qual || 'UNQUALIFIED'}</Badge>;
    }
  };

  const renderStatusBadge = (status: string) => {
    if (status === 'COMPLETED') {
      return <Badge variant="success" dot>{status}</Badge>;
    }
    if (status === 'BUSY' || status === 'NO_ANSWER') {
      return <Badge variant="warning" dot>{status}</Badge>;
    }
    return <Badge variant="error" dot>{status}</Badge>;
  };

  const maskPhone = (phone: string) => {
    if (!phone || phone.length < 6) return phone;
    return phone.slice(0, 4) + '******' + phone.slice(-2);
  };

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-xs">
          <Input
            type="text"
            placeholder="Search phone or summary..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="w-3.5 h-3.5" />}
          />
        </div>

        <div className="flex items-center gap-1 bg-[#F4F4F5] p-1 rounded-xl border border-[#E4E4E7] text-xs font-medium overflow-x-auto">
          {['ALL', 'COMPLETED', 'BUSY', 'NO_ANSWER', 'FAILED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-[#18181B] text-white shadow-xs'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            onClick={fetchCalls}
            className="p-1.5 rounded-lg text-[#71717A] hover:text-[#18181B] ml-1"
            title="Refresh Calls"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#EA580C]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Audio Playback Drawer */}
      {activeAudioCall && (
        <div className="p-3.5 bg-white border border-[#E4E4E7] rounded-2xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="w-7 h-7 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C]">
              <Volume2 className="w-3.5 h-3.5" />
            </span>
            <span className="font-semibold text-[#18181B]">Playing Recording:</span>
            <span className="font-mono text-[11px] text-[#71717A]">
              {activeAudioCall.maskedPhone || maskPhone(activeAudioCall.recipient_phone)}
            </span>
          </div>
          <audio
            controls
            autoPlay
            src={activeAudioCall.recording_url || undefined}
            className="h-8 w-full sm:max-w-xs"
          />
          <button
            type="button"
            onClick={() => setActiveAudioCall(null)}
            className="p-1.5 rounded-lg text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5] self-end sm:self-center"
            aria-label="Close audio player"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Calls Table */}
      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : calls.length === 0 ? (
        <EmptyState
          icon={<PhoneCall className="w-5 h-5" />}
          title="No call records found"
          description={`Calls initiated by this ${agentId ? 'agent' : 'campaign'} will appear here with recording links and qualification tags.`}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#E4E4E7] overflow-hidden shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[#71717A] uppercase font-semibold text-[11px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Cost</th>
                  <th className="py-3 px-4">Qualification</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7]">
                {calls.map((call) => (
                  <tr key={call.id} className="hover:bg-[#FAFAFA] transition-colors">
                    <td className="py-3 px-4 text-[#71717A] whitespace-nowrap">
                      {formatEventDateTime(call.start_time || call.created_at)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#18181B] font-medium">
                      {call.maskedPhone || maskPhone(call.recipient_phone)}
                    </td>
                    <td className="py-3 px-4">{renderStatusBadge(call.status)}</td>
                    <td className="py-3 px-4 font-mono text-[#18181B]">
                      {call.duration_seconds}s
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-[#18181B]">
                      ₹{Number(call.billable_amount_inr || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      {renderQualificationBadge(call.qualification_status)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {call.recording_url && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setActiveAudioCall(call)}
                            title="Play Audio Recording"
                            className="h-7 px-2"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-[#EA580C]" />
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveTranscriptCall(call)}
                          leftIcon={<FileText className="w-3 h-3 text-[#EA580C]" />}
                          className="h-7 px-2.5 text-[11px]"
                        >
                          Transcript
                        </Button>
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
      <Modal
        open={Boolean(activeTranscriptCall)}
        onClose={() => setActiveTranscriptCall(null)}
        size="lg"
        title={
          <span className="inline-flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#EA580C]" />
            <span>Call Transcript &amp; Summary</span>
          </span>
        }
        description={
          activeTranscriptCall
            ? `${activeTranscriptCall.maskedPhone || maskPhone(activeTranscriptCall.recipient_phone)} • ${activeTranscriptCall.duration_seconds}s`
            : undefined
        }
        contentClassName="space-y-4"
      >
        {activeTranscriptCall && (
          <>
            {activeTranscriptCall.summary && (
              <div className="p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] space-y-1">
                <div className="font-semibold text-[#C2410C] text-[11px] uppercase tracking-wider">
                  AI Call Summary
                </div>
                <p className="text-xs text-[#18181B] leading-relaxed">
                  {activeTranscriptCall.summary}
                </p>
              </div>
            )}

            <TranscriptChat
              transcriptText={activeTranscriptCall.transcript_text}
              transcriptJson={activeTranscriptCall.transcript_json}
              agentName={activeTranscriptCall.agent_name || 'AI Voice Agent'}
              customerName={activeTranscriptCall.lead_name || 'Customer'}
              maxHeight="max-h-[420px]"
            />
          </>
        )}
      </Modal>
    </div>
  );
}
