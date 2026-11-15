'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  PhoneCall,
  RotateCw,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  FileText,
  Volume2,
  ExternalLink,
  X,
  Flame,
  Sun,
  Snowflake,
  Download,
  RefreshCw,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';

interface CallRecord {
  id: string;
  bolna_execution_id?: string;
  recipient_phone: string;
  maskedPhone: string;
  agent_name: string;
  lead_name: string;
  direction: string;
  call_type?: string;
  status: string;
  sync_status?: string;
  start_time: string;
  duration_seconds: number;
  billable_seconds: number;
  billableAmountInr: number;
  recording_url: string | null;
  summary?: string | null;
  qualification_status: string;
  sentiment: string;
  intent: string;
  termination_reason?: string | null;
  extraction_data?: any;
}

export default function CallsPage() {
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [qualificationFilter, setQualificationFilter] = useState('');
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Call detail drawer state
  const [selectedCall, setSelectedCall] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchCalls = async () => {
    try {
      setLoading(true);
      setError(null);

      let url = '/api/calls?limit=50';
      if (statusFilter) url += `&status=${statusFilter}`;
      if (qualificationFilter) url += `&qualification=${qualificationFilter}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load call history');
      const data = await res.json();
      setCalls(data.calls || []);
    } catch (err: any) {
      setError(err.message || 'Error loading calls');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalls();
  }, [statusFilter, qualificationFilter]);

  const openCallDetails = async (callId: string) => {
    try {
      setDetailLoading(true);
      setSyncFeedback(null);
      const res = await fetch(`/api/calls/${callId}`);
      if (res.ok) {
        const d = await res.json();
        setSelectedCall(d.call);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleManualSync = async (callId: string) => {
    if (!callId) return;
    try {
      setSyncingId(callId);
      setSyncFeedback(null);
      const res = await fetch(`/api/calls/${callId}/sync`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to synchronize with Bolna');
      }

      setSyncFeedback({
        message: 'Successfully synchronized execution data from Bolna!',
        type: 'success',
      });

      // Refresh drawer and call list
      if (data.call) {
        setSelectedCall(data.call);
      }
      fetchCalls();
    } catch (err: any) {
      setSyncFeedback({
        message: err.message || 'Sync failed',
        type: 'error',
      });
    } finally {
      setSyncingId(null);
    }
  };

  const getSyncBadge = (syncStatus?: string) => {
    switch (syncStatus) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
            SYNCED
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Clock className="w-2.5 h-2.5 text-amber-400" />
            PENDING
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <XCircle className="w-2.5 h-2.5 text-rose-400" />
            FAILED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">
            {syncStatus || 'UNKNOWN'}
          </span>
        );
    }
  };

  const getCallTypeBadge = (callType?: string) => {
    switch (callType) {
      case 'TEST':
        return (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">
            TEST
          </span>
        );
      case 'CAMPAIGN':
        return (
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
            CAMPAIGN
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-stone-100 text-stone-500">
            {callType || 'OUTBOUND'}
          </span>
        );
    }
  };

  const getQualificationBadge = (qual: string) => {
    switch (qual) {
      case 'HOT':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <Flame className="w-3 h-3 text-rose-400" />
            HOT
          </span>
        );
      case 'WARM':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Sun className="w-3 h-3 text-amber-400" />
            WARM
          </span>
        );
      case 'COLD':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <Snowflake className="w-3 h-3 text-sky-400" />
            COLD
          </span>
        );
      case 'CALLBACK_REQUESTED':
      case 'APPOINTMENT_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <Clock className="w-3 h-3 text-indigo-400" />
            {qual === 'CALLBACK_REQUESTED' ? 'CALLBACK' : 'APPOINTMENT'}
          </span>
        );
      case 'NOT_INTERESTED':
        return (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">
            NOT INTERESTED
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">
            {qual || 'UNKNOWN'}
          </span>
        );
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2.5">
            <PhoneCall className="w-6 h-6 text-emerald-400" />
            Call History & Telephony Records
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Complete audit trail of all AI voice conversations, execution synchronization, ₹3.50/min billing deductions, and recordings.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/calls/transcripts"
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-stone-100 hover:bg-zinc-700 text-stone-700 transition-colors flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5 text-[#FF6A00]" />
            Transcripts
          </Link>
          <Link
            href="/dashboard/calls/recordings"
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-stone-100 hover:bg-zinc-700 text-stone-700 transition-colors flex items-center gap-1.5"
          >
            <Volume2 className="w-3.5 h-3.5 text-fuchsia-400" />
            Recordings
          </Link>
          <button
            onClick={fetchCalls}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-medium rounded-lg bg-stone-100 hover:bg-zinc-700 text-stone-700 transition-colors flex items-center gap-2"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700 focus:outline-none focus:border-brand"
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="INITIATED">Initiated</option>
            <option value="FAILED">Failed</option>
            <option value="NO_ANSWER">No Answer</option>
          </select>

          <select
            value={qualificationFilter}
            onChange={(e) => setQualificationFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700 focus:outline-none focus:border-brand"
          >
            <option value="">All Qualifications</option>
            <option value="HOT">Hot Leads</option>
            <option value="WARM">Warm Leads</option>
            <option value="COLD">Cold Leads</option>
            <option value="CALLBACK_REQUESTED">Callback Requested</option>
            <option value="APPOINTMENT_REQUESTED">Appointment Requested</option>
            <option value="NOT_INTERESTED">Not Interested</option>
          </select>
        </div>

        <div className="text-xs text-stone-400">
          Showing {calls.length} call records
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Calls Table */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-sm text-stone-500">Loading call history...</p>
        </div>
      ) : calls.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#EBE6DC] rounded-xl bg-[#FAF7F2]/20">
          <PhoneCall className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-medium text-stone-700">No call records found</h3>
          <p className="text-xs text-stone-400 max-w-sm mx-auto mt-1 mb-5">
            Outbound calls from campaigns and test calls will appear here in real-time.
          </p>
        </div>
      ) : (
        <div className="border border-[#EBE6DC] rounded-xl overflow-hidden bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF7F2] text-stone-500 border-b border-[#EBE6DC] uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Agent</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Cost (₹3.50/m)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Sync</th>
                  <th className="py-3 px-4">Qualification</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {calls.map((call) => {
                  const minutes = Math.floor(call.duration_seconds / 60);
                  const seconds = call.duration_seconds % 60;
                  const durStr = `${minutes}m ${seconds}s`;

                  return (
                    <tr
                      key={call.id}
                      className="hover:bg-stone-100/30 transition-colors text-stone-700 cursor-pointer"
                      onClick={() => openCallDetails(call.id)}
                    >
                      <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                        {call.start_time ? new Date(call.start_time).toLocaleString() : 'Recent'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {getCallTypeBadge(call.call_type)}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-stone-900 whitespace-nowrap">
                        {call.maskedPhone}
                        {call.lead_name && (
                          <span className="block text-[11px] font-sans text-stone-500 font-normal">
                            {call.lead_name}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-stone-700 whitespace-nowrap">
                        {call.agent_name || 'AI Voice Specialist'}
                      </td>
                      <td className="py-3 px-4 font-mono text-stone-700 whitespace-nowrap">
                        {call.duration_seconds > 0 ? durStr : '0s'}
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-emerald-400 whitespace-nowrap">
                        ₹{(call.billableAmountInr || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            call.status === 'COMPLETED'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : call.status === 'INITIATED'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}
                        >
                          {call.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {getSyncBadge(call.sync_status)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {getQualificationBadge(call.qualification_status)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openCallDetails(call.id);
                          }}
                          className="px-2.5 py-1 rounded bg-stone-100 hover:bg-zinc-700 text-stone-700 text-[11px] font-medium"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Call Detail Modal / Drawer */}
      {selectedCall && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setSelectedCall(null)}
              className="absolute top-4 right-4 text-stone-500 hover:text-stone-900"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5 pb-4 border-b border-[#EBE6DC]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <PhoneCall className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-stone-900 flex items-center gap-2">
                    Call Details & Synchronization
                    {getCallTypeBadge(selectedCall.call_type)}
                  </h3>
                  <p className="text-xs text-stone-500 font-mono">
                    Execution: {selectedCall.bolna_execution_id || selectedCall.id}
                  </p>
                </div>
              </div>

              {/* Sync with Bolna Button */}
              {selectedCall.bolna_execution_id && (
                <button
                  onClick={() => handleManualSync(selectedCall.id)}
                  disabled={syncingId === selectedCall.id}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-500 text-stone-900 transition-colors flex items-center gap-2 disabled:opacity-50"
                  title="Pull latest execution details, transcript, recording, and extractions from Bolna"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingId === selectedCall.id ? 'animate-spin' : ''}`} />
                  {syncingId === selectedCall.id ? 'Syncing...' : 'Sync with Bolna'}
                </button>
              )}
            </div>

            {/* Sync Feedback Alert */}
            {syncFeedback && (
              <div
                className={`mb-4 p-3 rounded-xl text-xs flex items-center gap-2 ${
                  syncFeedback.type === 'success'
                    ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                    : 'bg-rose-500/10 border border-rose-500/20 text-rose-400'
                }`}
              >
                {syncFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                )}
                <span>{syncFeedback.message}</span>
              </div>
            )}

            <div className="space-y-4">
              {/* Authenticated Audio Player */}
              {selectedCall.recording_url ? (
                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] space-y-3">
                  <div className="text-xs font-medium text-stone-700 flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-emerald-400" />
                      Call Recording Audio (Secure Authenticated Stream)
                    </span>
                    <a
                      href={`/api/calls/${selectedCall.id}/recording?mode=download`}
                      download={`call-recording-${selectedCall.id}.wav`}
                      className="text-[11px] text-stone-500 hover:text-stone-900 flex items-center gap-1 bg-stone-100 px-2 py-1 rounded"
                    >
                      <Download className="w-3 h-3" />
                      Download
                    </a>
                  </div>
                  <audio
                    controls
                    className="w-full h-9 accent-emerald-500"
                    src={`/api/calls/${selectedCall.id}/recording?mode=stream`}
                  >
                    <source src={selectedCall.recording_url} type="audio/wav" />
                    Your browser does not support audio playback.
                  </audio>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-[#FAF7F2]/40 border border-dashed border-[#EBE6DC] text-xs text-stone-400 flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-zinc-600" />
                  Recording audio is either not available or still in post-processing at Bolna.
                </div>
              )}

              {/* Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#FAF7F2]/60 border border-[#EBE6DC]">
                  <div className="text-stone-400">Duration</div>
                  <div className="text-base font-semibold text-stone-900 mt-1">
                    {selectedCall.duration_seconds || 0}s
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#FAF7F2]/60 border border-[#EBE6DC]">
                  <div className="text-stone-400">Billable Amount</div>
                  <div className="text-base font-semibold text-emerald-400 mt-1">
                    ₹{parseFloat(selectedCall.billable_amount_inr || '0').toFixed(2)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#FAF7F2]/60 border border-[#EBE6DC]">
                  <div className="text-stone-400">Sync Status</div>
                  <div className="mt-1">{getSyncBadge(selectedCall.sync_status)}</div>
                </div>
                <div className="p-3 rounded-lg bg-[#FAF7F2]/60 border border-[#EBE6DC]">
                  <div className="text-stone-400">Qualification</div>
                  <div className="mt-1">{getQualificationBadge(selectedCall.qualification_status)}</div>
                </div>
              </div>

              {/* Summary if present */}
              {selectedCall.summary && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-stone-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    Call Executive Summary
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] text-xs text-stone-700 leading-relaxed">
                    {selectedCall.summary}
                  </div>
                </div>
              )}

              {/* Transcript */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-stone-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#FF6A00]" />
                  Conversation Transcript
                </div>
                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] max-h-60 overflow-y-auto text-xs text-stone-700 whitespace-pre-wrap font-mono leading-relaxed">
                  {selectedCall.transcript_text || 'No transcript text available.'}
                </div>
              </div>

              {/* Extracted Structured Data */}
              {selectedCall.extraction_data && Object.keys(selectedCall.extraction_data).length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-stone-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#FF6A00]" />
                    AI Extracted Structured Data
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] text-xs">
                    <pre className="text-stone-700 overflow-x-auto text-[11px] leading-relaxed">
                      {JSON.stringify(selectedCall.extraction_data, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
