'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Megaphone,
  RotateCw,
  AlertCircle,
  Play,
  Pause,
  PhoneCall,
  Users2,
  TrendingUp,
  Clock,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { ContextualCallLogs } from '@/components/contextual/ContextualCallLogs';
import { ContextualLeadsView } from '@/components/contextual/ContextualLeadsView';

type CampaignTab = 'overview' | 'leads' | 'calls';

export default function CampaignDetailPage() {
  const params = useParams();
  const campaignId = params?.id as string;

  const [campaign, setCampaign] = useState<any | null>(null);
  const [metrics, setMetrics] = useState<any | null>(null);
  const [scheduleStatus, setScheduleStatus] = useState<any | null>(null);
  const [seqQueue, setSeqQueue] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CampaignTab>('overview');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchCampaign = useCallback(async (isInitial = false) => {
    if (!campaignId) return;
    try {
      if (isInitial) setLoading(true);
      setError(null);
      const res = await fetch(`/api/campaigns/${campaignId}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to load campaign (${res.status})`);
      }
      const data = await res.json();
      setCampaign(data.campaign || data);
      setMetrics(data.stats || data.metrics || null);
      setScheduleStatus(data.scheduleStatus || null);
      setSeqQueue(data.sequentialQueue || null);
    } catch (err: any) {
      if (isInitial) setError(err.message || 'Error loading campaign');
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    fetchCampaign(true);
  }, [fetchCampaign]);

  // Non-intrusive background polling for running campaigns: updates stats silently without reloading DOM or triggering page reloads
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (campaign?.status === 'RUNNING') {
      interval = setInterval(() => {
        fetchCampaign(false);
      }, 3500);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [fetchCampaign, campaign?.status]);

  const handleStartResume = async () => {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/campaigns/${campaignId}/start`, { method: 'POST' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to start campaign');
      }
      await fetchCampaign();
    } catch (err: any) {
      alert(`Error starting campaign: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handlePause = async () => {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/campaigns/${campaignId}/pause`, { method: 'POST' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to pause campaign');
      }
      await fetchCampaign();
    } catch (err: any) {
      alert(`Error pausing campaign: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center space-y-3">
        <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
        <p className="text-xs text-[#78716C]">Loading campaign details...</p>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-4">
        <Link
          href="/dashboard/campaigns"
          className="hover:text-[#292524] flex items-center gap-1 text-xs text-[#78716C] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Campaigns</span>
        </Link>
        <div className="p-6 rounded-2xl bg-white border border-rose-200 shadow-xs flex flex-col items-start gap-4">
          <div className="flex items-center gap-3 text-rose-700 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error || 'Campaign not found'}</span>
          </div>
          <button
            onClick={() => fetchCampaign(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      {/* Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#78716C]">
          <Link
            href="/dashboard/campaigns"
            className="hover:text-[#292524] flex items-center gap-1 transition-colors font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Campaigns</span>
          </Link>
          <span>/</span>
          <span className="text-[#292524] font-semibold">{campaign.name}</span>
        </div>

        <div className="flex items-center gap-2">
          {campaign.status === 'RUNNING' ? (
            <button
              onClick={handlePause}
              disabled={actionLoading}
              className="px-3.5 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause Campaign</span>
            </button>
          ) : (
            <button
              onClick={handleStartResume}
              disabled={actionLoading}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start / Resume Dispatch</span>
            </button>
          )}

          <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border ${
            campaign.status === 'RUNNING'
              ? 'bg-orange-50 text-[#FF6A00] border-orange-200'
              : campaign.status === 'COMPLETED'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-stone-50 text-stone-700 border-stone-200'
          }`}>
            {campaign.status}
          </span>
        </div>
      </div>

      {/* Campaign Details Hero Card */}
      <div className="bg-white rounded-2xl border border-[#E7E0D5] p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#292524] tracking-tight">{campaign.name}</h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#F7F5F0] border border-[#E7E0D5] text-[#78716C]">
                {campaign.project_name || 'General Project'}
              </span>
            </div>
            <p className="text-xs text-[#78716C] mt-0.5">
              Assigned AI Agent: <strong className="text-[#292524]">{campaign.agent_name || 'Default Agent'}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#78716C]">
            <div className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
              scheduleStatus?.isPermittedNow
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}>
              <Clock className={`w-3.5 h-3.5 ${scheduleStatus?.isPermittedNow ? 'text-emerald-600' : 'text-amber-600'}`} />
              <span>
                {scheduleStatus?.isPermittedNow
                  ? `TRAI Window Open (${campaign.daily_start_time || '09:00'} - ${campaign.daily_end_time || '21:00'} IST)`
                  : `TRAI Window Closed (${scheduleStatus?.currentIstTime || 'Outside hours'})`}
              </span>
            </div>

            <div className="flex items-center gap-1 bg-[#F7F5F0] px-2.5 py-1 rounded-lg border border-[#E7E0D5]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Max Concurrent: {campaign.concurrency_limit || 5}</span>
            </div>
          </div>
        </div>

        {scheduleStatus && !scheduleStatus.isPermittedNow && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{scheduleStatus.reason || 'Outbound calling is restricted outside statutory TRAI hours (09:00 - 21:00 IST).'}</span>
          </div>
        )}
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 bg-[#F7F5F0] p-1.5 rounded-2xl border border-[#E7E0D5] overflow-x-auto scrollbar-none text-xs font-semibold">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'overview'
              ? 'bg-white text-[#292524] shadow-xs border border-[#E7E0D5]'
              : 'text-[#78716C] hover:text-[#292524]'
          }`}
        >
          <TrendingUp className={`w-3.5 h-3.5 ${activeTab === 'overview' ? 'text-[#FF6A00]' : ''}`} />
          <span>Performance Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('leads')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'leads'
              ? 'bg-white text-[#292524] shadow-xs border border-[#E7E0D5]'
              : 'text-[#78716C] hover:text-[#292524]'
          }`}
        >
          <Users2 className={`w-3.5 h-3.5 ${activeTab === 'leads' ? 'text-[#FF6A00]' : ''}`} />
          <span>Target Leads ({campaign.total_leads || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('calls')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
            activeTab === 'calls'
              ? 'bg-white text-[#292524] shadow-xs border border-[#E7E0D5]'
              : 'text-[#78716C] hover:text-[#292524]'
          }`}
        >
          <PhoneCall className={`w-3.5 h-3.5 ${activeTab === 'calls' ? 'text-[#FF6A00]' : ''}`} />
          <span>Call Logs &amp; Dispatches</span>
        </button>
      </div>

      {/* Render Active Sub-View */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* Strict Sequential Queue Engine Live Status Banner */}
          <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F5F2EB] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-[#292524] uppercase tracking-wider">
                  Sequential Engine Tracker
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800">
                  Strictly 1 Active Call at a Time
                </span>
              </div>
              <span className="text-[11px] text-[#78716C]">
                Max Campaign Limit: <strong>100 Contacts</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {/* Active Call Status */}
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E7E0D5] space-y-1">
                <div className="text-[10px] font-semibold text-[#78716C] uppercase">Currently Processing</div>
                {seqQueue?.activeCall ? (
                  <div>
                    <div className="font-bold text-[#292524] flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-emerald-600 animate-ping" />
                      <span>{seqQueue.activeCall.leadName}</span>
                      <span className="text-[10px] font-normal text-[#78716C]">({seqQueue.activeCall.phone})</span>
                    </div>
                    <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                      Status: {seqQueue.activeCall.status}
                    </div>
                  </div>
                ) : (
                  <div className="text-stone-500 italic">No call currently active (idle)</div>
                )}
              </div>

              {/* Last Completed Call */}
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E7E0D5] space-y-1">
                <div className="text-[10px] font-semibold text-[#78716C] uppercase">Last Completed Outcome</div>
                {seqQueue?.lastCompletedCall ? (
                  <div>
                    <div className="font-bold text-[#292524]">
                      {seqQueue.lastCompletedCall.leadName}{' '}
                      <span className="text-[10px] font-normal text-[#78716C]">({seqQueue.lastCompletedCall.phone})</span>
                    </div>
                    <div className="text-[11px] text-[#78716C] mt-0.5">
                      Outcome:{' '}
                      <strong className={`font-semibold ${
                        seqQueue.lastCompletedCall.status === 'COMPLETED' ? 'text-emerald-700' : 'text-amber-700'
                      }`}>
                        {seqQueue.lastCompletedCall.status}
                      </strong>{' '}
                      ({seqQueue.lastCompletedCall.durationSeconds}s)
                    </div>
                  </div>
                ) : (
                  <div className="text-stone-500 italic">No prior completed calls yet</div>
                )}
              </div>

              {/* Next in Line */}
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E7E0D5] space-y-1">
                <div className="text-[10px] font-semibold text-[#78716C] uppercase">Next Eligible Contact</div>
                {seqQueue?.nextEligibleLead ? (
                  <div>
                    <div className="font-bold text-[#292524]">
                      {seqQueue.nextEligibleLead.leadName}
                    </div>
                    <div className="text-[11px] text-[#78716C] mt-0.5">
                      {seqQueue.nextEligibleLead.phone} (Attempt {seqQueue.nextEligibleLead.attempt})
                    </div>
                  </div>
                ) : (
                  <div className="text-emerald-700 font-medium italic">Queue completed (no pending leads)</div>
                )}
              </div>
            </div>
          </div>

          {/* Actual Database-Backed Progress Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs space-y-1">
              <div className="text-[10px] text-[#78716C] font-semibold uppercase">Total Contacts</div>
              <div className="text-xl font-bold text-[#292524]">
                {seqQueue?.totalContacts ?? metrics?.totalLeads ?? campaign.total_leads ?? 0}
                <span className="text-[10px] text-stone-400 font-normal ml-1">/ 100 max</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs space-y-1">
              <div className="text-[10px] text-[#78716C] font-semibold uppercase">Completed</div>
              <div className="text-xl font-bold text-emerald-700">
                {seqQueue?.completedContacts ?? metrics?.completedLeads ?? campaign.completed_leads ?? 0}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs space-y-1">
              <div className="text-[10px] text-[#78716C] font-semibold uppercase">Currently Calling</div>
              <div className="text-xl font-bold text-[#FF6A00] flex items-center gap-1.5">
                <span>{seqQueue?.inFlightContacts ?? (metrics?.inFlightCalls ? 1 : 0)}</span>
                <span className="text-[10px] text-[#78716C] font-normal">(Max 1 Active)</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs space-y-1">
              <div className="text-[10px] text-[#78716C] font-semibold uppercase">Pending Queue</div>
              <div className="text-xl font-bold text-amber-600">
                {seqQueue?.pendingContacts ?? metrics?.pendingLeads ?? 0}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] shadow-xs space-y-1">
              <div className="text-[10px] text-[#78716C] font-semibold uppercase">Failed / Review</div>
              <div className="text-xl font-bold text-rose-600">
                {seqQueue?.failedContacts ?? metrics?.failedCalls ?? 0}
              </div>
            </div>
          </div>

          {/* Quick Contextual Call Log Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#292524]">
              <span>Sequential Call Dispatches (Chronological)</span>
              <button
                onClick={() => setActiveTab('calls')}
                className="text-[#FF6A00] hover:underline font-semibold"
              >
                View full logs &rarr;
              </button>
            </div>
            <ContextualCallLogs campaignId={campaignId} />
          </div>
        </div>
      )}

      {activeTab === 'leads' && (
        <ContextualLeadsView campaignId={campaignId} />
      )}

      {activeTab === 'calls' && (
        <ContextualCallLogs campaignId={campaignId} />
      )}
    </div>
  );
}
