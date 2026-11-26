'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Layers,
  ArrowLeft,
  RotateCw,
  PhoneCall,
  Clock,
  Play,
  CheckCircle2,
  AlertCircle,
  Users,
} from 'lucide-react';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { formatEventDate } from '@/lib/utils/dateTime';

export default function CallQueuePage() {
  const [activeCalls, setActiveCalls] = useState<any[]>([]);
  const [queuedLeads, setQueuedLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchQueueData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [callsRes, leadsRes] = await Promise.all([
        fetch('/api/calls?status=INITIATED&limit=20'),
        fetch('/api/leads?status=NEW&limit=25'),
      ]);

      if (callsRes.ok) {
        const d = await callsRes.json();
        setActiveCalls(d.calls || []);
      }
      if (leadsRes.ok) {
        const d = await leadsRes.json();
        setQueuedLeads(d.leads || []);
      }
    } catch (err: any) {
      setError(err.message || 'Error loading queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueueData();
  }, []);

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-500">
        <Link href="/dashboard/campaigns" className="hover:text-neutral-900 flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Campaigns
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Live Call Queue</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <Layers className="w-6 h-6 text-amber-400" />
            Live Telephony Calling Queue
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Real-time monitoring of active call executions, telephony channels, and scheduled queue items.
          </p>
        </div>

        <button
          onClick={fetchQueueData}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-medium rounded-lg bg-neutral-100 hover:bg-zinc-700 text-neutral-700 flex items-center gap-2"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Queue
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Live Channels Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="text-xs text-neutral-500">Active Calling Channels</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{activeCalls.length}</div>
          <div className="text-[11px] text-neutral-400 mt-1">Simultaneous outbound connections</div>
        </div>

        <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="text-xs text-neutral-500">Next In Line</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{queuedLeads.length}</div>
          <div className="text-[11px] text-neutral-400 mt-1">Leads awaiting call dispatch</div>
        </div>

        <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="text-xs text-neutral-500">Telephony Policy</div>
          <div className="text-base font-semibold text-neutral-900 mt-1">09:00 - 21:00 IST</div>
          <div className="text-[11px] text-neutral-400 mt-1">TRAI statutory compliance</div>
        </div>
      </div>

      {/* Active Executions & Queued Leads */}
      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : (
        <>
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-emerald-400" />
              Active In-Flight Calls
            </h3>
            {activeCalls.length === 0 ? (
              <div className="p-8 text-center border border-[#E5E7EB] rounded-xl bg-[#F4F5F7]/30 text-xs text-neutral-400">
                No active calls at this moment. Start a campaign or dispatch a test call to see live channels.
              </div>
            ) : (
              <div className="space-y-2">
            {activeCalls.map((call) => (
              <div
                key={call.id}
                className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                  <div>
                    <span className="font-semibold text-neutral-900">{call.maskedPhone}</span>
                    <span className="text-neutral-500 ml-2">Agent: {call.agent_name || 'AI Voice'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 font-mono text-neutral-500 text-[11px]">
                  <span>Execution: {call.bolna_execution_id?.substring(0, 16)}...</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold uppercase">
                    {call.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Queued Leads */}
      <div className="space-y-3 pt-4">
        <h3 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
          <Users className="w-4 h-4 text-amber-400" />
          Queued Leads Waiting for Dispatch
        </h3>
        {queuedLeads.length === 0 ? (
          <div className="p-8 text-center border border-[#E5E7EB] rounded-xl bg-[#F4F5F7]/30 text-xs text-neutral-400">
            Queue empty. Upload more leads in the Leads section to populate this queue.
          </div>
        ) : (
          <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-sm">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F4F5F7] text-neutral-500 border-b border-[#E5E7EB] uppercase font-semibold text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Lead Name</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Campaign</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {queuedLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-neutral-100/30 text-neutral-700">
                    <td className="py-2.5 px-4 font-medium text-neutral-900">{lead.full_name}</td>
                    <td className="py-2.5 px-4 font-mono text-neutral-500">{lead.maskedPhone}</td>
                    <td className="py-2.5 px-4 text-neutral-500">{lead.campaign_name || 'Direct Import'}</td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 text-[10px] font-bold">
                        {lead.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-neutral-400">
                      {formatEventDate(lead.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )}
</div>
  );
}
