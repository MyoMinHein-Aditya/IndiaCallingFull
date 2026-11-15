'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Megaphone,
  Plus,
  Play,
  Pause,
  RotateCw,
  Trash2,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Bot,
  X,
  Layers,
  Calendar,
  ShieldCheck,
  Flame,
  Sun,
  Snowflake,
  PhoneCall,
  Settings2,
  ArrowRight,
  ChevronRight,
  Check,
  AlertTriangle,
  FileSpreadsheet,
  RefreshCw,
  BarChart3,
  DollarSign,
  Ban,
  UserPlus,
  Upload,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface Campaign {
  id: string;
  name: string;
  agent_id: string;
  agent_name: string;
  primary_language?: string;
  status: 'DRAFT' | 'SCHEDULED' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  schedule_type: string;
  start_time: string | null;
  end_time: string | null;
  calling_days: string[];
  daily_start_time: string;
  daily_end_time: string;
  concurrency_limit: number;
  retry_limit: number;
  max_attempts_per_lead: number;
  retry_delay_minutes: number;
  retry_on_unanswered: boolean;
  retry_on_busy: boolean;
  retry_on_failed: boolean;
  total_leads: number;
  completed_leads: number;
  success_count: number;
  total_assigned_leads: number;
  completed_assigned_leads: number;
  verified_successful_calls: number;
  estimated_billable_inr: number;
  completion_percentage: number;
  created_at: string;
}

interface AgentOption {
  id: string;
  name: string;
  status: string;
  sync_status: string;
  bolna_agent_id?: string;
}

interface LeadInCampaign {
  id: string;
  full_name: string;
  phone_e164: string;
  maskedPhone: string;
  email: string | null;
  status: string;
  qualification_status: string;
  consent_status: string;
  call_attempts: number;
  last_dispatched_at: string | null;
  source: string;
  created_at: string;
}

export default function CampaignsPage() {
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal: Create Campaign
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createAgentId, setCreateAgentId] = useState('');
  const [createScheduleType, setCreateScheduleType] = useState<'IMMEDIATE' | 'SCHEDULED'>('IMMEDIATE');
  const [createStartTime, setCreateStartTime] = useState('');
  const [createEndTime, setCreateEndTime] = useState('');
  const [createCallingDays, setCreateCallingDays] = useState<string[]>([
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
  ]);
  const [createDailyStart, setCreateDailyStart] = useState('09:00');
  const [createDailyEnd, setCreateDailyEnd] = useState('21:00');
  const [createConcurrency, setCreateConcurrency] = useState(5);
  const [createMaxAttempts, setCreateMaxAttempts] = useState(2);
  const [createRetryDelay, setCreateRetryDelay] = useState(60);
  const [createRetryUnanswered, setCreateRetryUnanswered] = useState(true);
  const [createRetryBusy, setCreateRetryBusy] = useState(true);
  const [createError, setCreateError] = useState<string | null>(null);

  // Drawer: Campaign Details & Analytics
  const [detailCampaignId, setDetailCampaignId] = useState<string | null>(null);
  const [campaignDetailData, setCampaignDetailData] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'overview' | 'leads' | 'settings'>('overview');
  const [campaignLeads, setCampaignLeads] = useState<LeadInCampaign[]>([]);
  const [loadingCampaignLeads, setLoadingCampaignLeads] = useState(false);

  // Modal: Assign Leads from Pool
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [unassignedLeads, setUnassignedLeads] = useState<any[]>([]);
  const [selectedLeadIdsToAssign, setSelectedLeadIdsToAssign] = useState<string[]>([]);
  const [loadingUnassigned, setLoadingUnassigned] = useState(false);
  const [assigning, setAssigning] = useState(false);

  // Modal: Import CSV into Campaign
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'fullName,phone,email,budget,city\nRajesh Sharma,9876543210,rajesh@example.com,75 Lakhs,Mumbai\nPriya Patel,9823456789,priya@example.com,1.2 Crore,Ahmedabad'
  );
  const [csvConsent, setCsvConsent] = useState(true);
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  // Action status
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchCampaigns = async () => {
    try {
      setLoading(true);
      setError(null);
      const [campRes, agentRes] = await Promise.all([
        fetch('/api/campaigns'),
        fetch('/api/agents'),
      ]);

      if (!campRes.ok) throw new Error('Failed to load campaigns');
      const campData = await campRes.json();
      setCampaigns(campData.campaigns || []);

      if (agentRes.ok) {
        const agentData = await agentRes.json();
        setAgents(agentData.agents || []);
        if (agentData.agents?.length > 0 && !createAgentId) {
          setCreateAgentId(agentData.agents[0].id);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Error loading campaigns');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const openCampaignDrawer = async (campaignId: string) => {
    setDetailCampaignId(campaignId);
    setDetailTab('overview');
    try {
      setDetailLoading(true);
      const res = await fetch(`/api/campaigns/${campaignId}`);
      if (!res.ok) throw new Error('Failed to fetch campaign details');
      const data = await res.json();
      setCampaignDetailData(data);

      // Load assigned leads
      loadCampaignLeads(campaignId);
    } catch (err: any) {
      toast.error(err.message || 'Error loading campaign details');
    } finally {
      setDetailLoading(false);
    }
  };

  const loadCampaignLeads = async (campaignId: string) => {
    try {
      setLoadingCampaignLeads(true);
      const res = await fetch(`/api/campaigns/${campaignId}/leads`);
      if (res.ok) {
        const d = await res.json();
        setCampaignLeads(d.leads || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingCampaignLeads(false);
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim() || !createAgentId) return;

    try {
      setCreating(true);
      setCreateError(null);

      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: createName.trim(),
          agentId: createAgentId,
          scheduleType: createScheduleType,
          startTime: createStartTime || null,
          endTime: createEndTime || null,
          callingDays: createCallingDays,
          dailyStartTime: createDailyStart,
          dailyEndTime: createDailyEnd,
          concurrencyLimit: createConcurrency,
          maxAttemptsPerLead: createMaxAttempts,
          retryDelayMinutes: createRetryDelay,
          retryOnUnanswered: createRetryUnanswered,
          retryOnBusy: createRetryBusy,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create campaign');
      }

      toast.success('Campaign created successfully!');
      setCreateModalOpen(false);
      setCreateName('');
      await fetchCampaigns();
      if (data.campaign?.id) {
        openCampaignDrawer(data.campaign.id);
      }
    } catch (err: any) {
      setCreateError(err.message || 'Error creating campaign');
      toast.error(err.message || 'Error creating campaign');
    } finally {
      setCreating(false);
    }
  };

  const handleStartCampaign = async (campaignId: string) => {
    try {
      setActionLoadingId(campaignId);
      const res = await fetch(`/api/campaigns/${campaignId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bypassCallingHours: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to start campaign');
      }
      toast.success(data.message || 'Campaign started successfully!');
      await fetchCampaigns();
      if (detailCampaignId === campaignId) {
        openCampaignDrawer(campaignId);
      }
    } catch (err: any) {
      toast.error(`Start error: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handlePauseCampaign = async (campaignId: string) => {
    try {
      setActionLoadingId(campaignId);
      const res = await fetch(`/api/campaigns/${campaignId}/pause`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to pause campaign');
      }
      toast.info('Campaign paused.');
      await fetchCampaigns();
      if (detailCampaignId === campaignId) {
        openCampaignDrawer(campaignId);
      }
    } catch (err: any) {
      toast.error(`Pause error: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCancelCampaign = async (campaignId: string) => {
    const agreed = await confirm({
      title: 'Cancel Calling Campaign',
      message: 'Are you sure you want to cancel this campaign? All scheduled and pending dispatches will be stopped permanently.',
      confirmText: 'Cancel Campaign',
      variant: 'danger',
    });
    if (!agreed) return;

    try {
      setActionLoadingId(campaignId);
      const res = await fetch(`/api/campaigns/${campaignId}/cancel`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to cancel campaign');
      toast.warning('Campaign cancelled.');
      await fetchCampaigns();
      if (detailCampaignId === campaignId) {
        openCampaignDrawer(campaignId);
      }
    } catch (err: any) {
      toast.error(err.message || 'Cancel error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteCampaign = async (campaignId: string, campaignName: string) => {
    const agreed = await confirm({
      title: 'Delete Calling Campaign',
      message: `Are you sure you want to delete campaign "${campaignName}"? All queue progress will be halted.`,
      confirmText: 'Delete Campaign',
      variant: 'danger',
    });
    if (!agreed) return;

    try {
      setActionLoadingId(campaignId);
      const res = await fetch(`/api/campaigns/${campaignId}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete campaign');
      }
      toast.success('Campaign deleted successfully');
      if (detailCampaignId === campaignId) setDetailCampaignId(null);
      await fetchCampaigns();
    } catch (err: any) {
      toast.error(`Delete error: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Open Assign Leads Modal
  const handleOpenAssignModal = async () => {
    setAssignModalOpen(true);
    setSelectedLeadIdsToAssign([]);
    try {
      setLoadingUnassigned(true);
      const res = await fetch('/api/leads?limit=100');
      if (res.ok) {
        const d = await res.json();
        // Show leads that aren't already in this campaign
        setUnassignedLeads(
          (d.leads || []).filter((l: any) => l.campaign_id !== detailCampaignId)
        );
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingUnassigned(false);
    }
  };

  const handleAssignSelectedLeads = async () => {
    if (!detailCampaignId || selectedLeadIdsToAssign.length === 0) return;
    try {
      setAssigning(true);
      const res = await fetch(`/api/campaigns/${detailCampaignId}/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadIds: selectedLeadIdsToAssign }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to assign leads');

      toast.success(`Assigned ${data.assignedCount} leads to campaign`);
      setAssignModalOpen(false);
      openCampaignDrawer(detailCampaignId);
      fetchCampaigns();
    } catch (err: any) {
      toast.error(err.message || 'Error assigning leads');
    } finally {
      setAssigning(false);
    }
  };

  const handleRemoveLeadFromCampaign = async (leadId: string) => {
    if (!detailCampaignId) return;
    try {
      const res = await fetch(`/api/campaigns/${detailCampaignId}/leads?leadId=${leadId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.info('Lead removed from campaign');
        loadCampaignLeads(detailCampaignId);
        openCampaignDrawer(detailCampaignId);
        fetchCampaigns();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleImportCsvDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailCampaignId || !csvText.trim()) return;

    try {
      setImportingCsv(true);
      setCsvNotice(null);
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csvContent: csvText,
          campaignId: detailCampaignId,
          confirmConsent: csvConsent,
          skipDuplicates: true,
          source: 'CAMPAIGN_IMPORT',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to import CSV');

      toast.success(`Imported ${data.importedCount} leads directly into campaign!`);
      setCsvModalOpen(false);
      openCampaignDrawer(detailCampaignId);
      fetchCampaigns();
    } catch (err: any) {
      setCsvNotice(err.message || 'Error importing CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  const handleReconcile = async () => {
    if (!detailCampaignId) return;
    try {
      const res = await fetch(`/api/campaigns/${detailCampaignId}/reconcile`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Reconciled: ${data.message}`);
        openCampaignDrawer(detailCampaignId);
      }
    } catch (err: any) {
      toast.error(err.message || 'Reconciliation failed');
    }
  };

  const toggleCallingDay = (day: string) => {
    if (createCallingDays.includes(day)) {
      if (createCallingDays.length === 1) return; // Must have at least 1 day
      setCreateCallingDays(createCallingDays.filter((d) => d !== day));
    } else {
      setCreateCallingDays([...createCallingDays, day]);
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2.5">
            <Megaphone className="w-6 h-6 text-amber-500" />
            Calling Campaigns & Batch Orchestration
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Enterprise Indian outbound voice batches with schedule enforcement, concurrency controls, and duplicate protection.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/campaigns/queue"
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#FAF7F2] text-stone-700 border border-[#EBE6DC] transition-all duration-150 active:scale-95 shadow-sm flex items-center gap-2"
          >
            <Layers className="w-3.5 h-3.5 text-amber-500" />
            Live Call Queue
          </Link>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm flex items-center gap-2 transition-all duration-150 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Campaigns Table / Cards */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-sm text-stone-500">Loading verified campaigns...</p>
        </div>
      ) : campaigns.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#EBE6DC] rounded-3xl bg-white shadow-sm">
          <Megaphone className="w-12 h-12 text-stone-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-stone-800">No calling campaigns created yet</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-5">
            Launch a targeted calling campaign to contact your uploaded leads automatically with TRAI compliant schedules.
          </p>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow transition-all duration-150 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {campaigns.map((camp) => {
            const total = camp.total_assigned_leads || camp.total_leads || 0;
            const completed = camp.completed_assigned_leads || camp.completed_leads || 0;
            const percent = camp.completion_percentage || (total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0);
            const isLoading = actionLoadingId === camp.id;

            return (
              <div
                key={camp.id}
                className="rounded-2xl border border-[#EBE6DC] bg-white hover:border-orange-200 hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between shadow-sm cursor-pointer"
                onClick={() => openCampaignDrawer(camp.id)}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-semibold text-base text-stone-900 tracking-tight">{camp.name}</h3>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                        camp.status === 'RUNNING'
                          ? 'bg-emerald-50 text-[#00B853] border-emerald-200'
                          : camp.status === 'PAUSED'
                          ? 'bg-amber-50 text-amber-600 border-amber-200'
                          : camp.status === 'COMPLETED'
                          ? 'bg-blue-50 text-blue-600 border-blue-200'
                          : camp.status === 'CANCELLED'
                          ? 'bg-rose-50 text-rose-600 border-rose-200'
                          : 'bg-stone-100 text-stone-600 border-stone-200'
                      }`}
                    >
                      {camp.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-stone-500 mb-2">
                    <Bot className="w-3.5 h-3.5 text-[#FF6A00]" />
                    <span>Agent: <strong className="text-stone-800">{camp.agent_name || 'Unassigned'}</strong></span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-stone-500 mb-4">
                    <Clock className="w-3 h-3 text-stone-400" />
                    <span>Calling Hours: {camp.daily_start_time || '09:00'} - {camp.daily_end_time || '21:00'} IST</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5 my-3">
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span>Progress</span>
                      <span className="font-semibold text-stone-800">
                        {completed} / {total} Leads ({percent}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-500 to-[#00B853] transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-stone-600 my-3">
                    <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
                      Concurrency: <span className="font-semibold text-stone-900">{camp.concurrency_limit} calls</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC]">
                      Est. Spend: <span className="font-semibold text-stone-900">₹{(camp.estimated_billable_inr || 0).toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div
                  className="pt-4 border-t border-[#EBE6DC] flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {camp.status === 'RUNNING' ? (
                    <button
                      onClick={() => handlePauseCampaign(camp.id)}
                      disabled={isLoading}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStartCampaign(camp.id)}
                      disabled={isLoading || camp.status === 'COMPLETED' || camp.status === 'CANCELLED'}
                      className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#00B853] border border-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40"
                    >
                      {isLoading ? (
                        <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      {camp.status === 'PAUSED' ? 'Resume' : 'Start'}
                    </button>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openCampaignDrawer(camp.id)}
                      title="Manage Campaign & Leads"
                      className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium flex items-center gap-1 transition-colors"
                    >
                      Manage
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleDeleteCampaign(camp.id, camp.name)}
                      disabled={isLoading || camp.status === 'RUNNING'}
                      title="Delete Campaign"
                      className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-500 hover:text-rose-700 transition-colors disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Campaign Details Drawer */}
      {detailCampaignId && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end">
          <div className="bg-white border-l border-[#EBE6DC] w-full max-w-3xl h-full flex flex-col shadow-2xl relative animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="p-5 border-b border-[#EBE6DC] flex items-center justify-between bg-[#FAF7F2]">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="font-bold text-stone-900 text-lg">
                    {detailLoading ? 'Loading...' : campaignDetailData?.campaign?.name}
                  </h3>
                  {campaignDetailData?.campaign && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${
                        campaignDetailData.campaign.status === 'RUNNING'
                          ? 'bg-emerald-50 text-[#00B853] border-emerald-200'
                          : campaignDetailData.campaign.status === 'PAUSED'
                          ? 'bg-amber-50 text-amber-600 border-amber-200'
                          : 'bg-stone-100 text-stone-600 border-stone-200'
                      }`}
                    >
                      {campaignDetailData.campaign.status}
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-500 mt-1 flex items-center gap-2">
                  <span>Agent: <strong>{campaignDetailData?.campaign?.agent_name}</strong></span>
                  <span>•</span>
                  <span>Concurrency: {campaignDetailData?.campaign?.concurrency_limit} calls</span>
                  <span>•</span>
                  <span>Max Attempts: {campaignDetailData?.campaign?.max_attempts_per_lead}</span>
                </p>
              </div>

              <button
                onClick={() => setDetailCampaignId(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Actions & Schedule Status Banner */}
            <div className="p-4 bg-white border-b border-[#EBE6DC] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    campaignDetailData?.scheduleStatus?.isPermittedNow ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span className="text-stone-600">
                  {campaignDetailData?.scheduleStatus?.isPermittedNow
                    ? `Permitted Window Active (${campaignDetailData?.scheduleStatus?.currentIstTime})`
                    : campaignDetailData?.scheduleStatus?.reason || 'Restricted Window'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleReconcile}
                  className="px-2.5 py-1 text-xs rounded-lg border border-stone-200 hover:bg-stone-50 text-stone-700 flex items-center gap-1.5"
                  title="Reconcile in-progress calls with provider"
                >
                  <RefreshCw className="w-3 h-3 text-stone-500" />
                  Reconcile
                </button>

                {campaignDetailData?.campaign?.status === 'RUNNING' ? (
                  <button
                    onClick={() => handlePauseCampaign(detailCampaignId)}
                    className="px-3 py-1 text-xs font-semibold rounded-lg bg-amber-500 hover:bg-amber-600 text-white flex items-center gap-1.5"
                  >
                    <Pause className="w-3 h-3" />
                    Pause
                  </button>
                ) : (
                  <button
                    onClick={() => handleStartCampaign(detailCampaignId)}
                    disabled={campaignDetailData?.campaign?.status === 'COMPLETED'}
                    className="px-3 py-1 text-xs font-semibold rounded-lg bg-[#00B853] hover:bg-emerald-600 text-white flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <Play className="w-3 h-3" />
                    {campaignDetailData?.campaign?.status === 'PAUSED' ? 'Resume' : 'Start Calling'}
                  </button>
                )}

                {campaignDetailData?.campaign?.status !== 'CANCELLED' && (
                  <button
                    onClick={() => handleCancelCampaign(detailCampaignId)}
                    className="px-2.5 py-1 text-xs rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 px-5 border-b border-[#EBE6DC] bg-[#FAF7F2] text-xs font-medium">
              {[
                { id: 'overview', label: 'Analytics & Performance', icon: BarChart3 },
                { id: 'leads', label: `Assigned Leads (${campaignLeads.length})`, icon: Users },
                { id: 'settings', label: 'Schedule & Retry Policy', icon: Settings2 },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setDetailTab(tab.id as any)}
                    className={`py-3 px-3 flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                      detailTab === tab.id
                        ? 'border-[#FF6A00] text-[#FF6A00] font-semibold'
                        : 'border-transparent text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {detailLoading ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-2">
                  <RotateCw className="w-6 h-6 text-[#FF6A00] animate-spin" />
                  <p className="text-xs text-stone-500">Loading campaign analytics...</p>
                </div>
              ) : (
                <>
                  {/* TAB 1: OVERVIEW & ANALYTICS */}
                  {detailTab === 'overview' && campaignDetailData?.stats && (
                    <div className="space-y-5">
                      {/* Progress Overview Card */}
                      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EBE6DC]">
                        <div className="flex items-center justify-between text-xs font-semibold text-stone-800 mb-2">
                          <span>Campaign Completion</span>
                          <span>{campaignDetailData.stats.completionPercentage}%</span>
                        </div>
                        <div className="w-full h-3 rounded-full bg-stone-200 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-orange-500 to-[#00B853] transition-all"
                            style={{ width: `${campaignDetailData.stats.completionPercentage}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-stone-500 mt-2">
                          <span>{campaignDetailData.stats.completedLeads} leads processed</span>
                          <span>{campaignDetailData.stats.pendingLeads} leads remaining</span>
                        </div>
                      </div>

                      {/* Call Outcomes Grid */}
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2.5">
                          Call Outcomes & Reachability
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="p-3 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
                            <span className="text-[10px] uppercase font-bold text-stone-400 block">Total Calls</span>
                            <span className="text-lg font-bold text-stone-900 mt-0.5 block">
                              {campaignDetailData.stats.totalCalls}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
                            <span className="text-[10px] uppercase font-bold text-emerald-600 block">Connected</span>
                            <span className="text-lg font-bold text-emerald-600 mt-0.5 block">
                              {campaignDetailData.stats.successfulCalls}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
                            <span className="text-[10px] uppercase font-bold text-amber-600 block">Unanswered</span>
                            <span className="text-lg font-bold text-amber-600 mt-0.5 block">
                              {campaignDetailData.stats.unansweredCalls}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
                            <span className="text-[10px] uppercase font-bold text-rose-600 block">Failed</span>
                            <span className="text-lg font-bold text-rose-600 mt-0.5 block">
                              {campaignDetailData.stats.failedCalls}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Lead Qualifications & Appointments */}
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2.5">
                          Qualification & Conversion Outcomes
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="p-3 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
                            <span className="text-[10px] uppercase font-bold text-rose-500 flex items-center gap-1">
                              <Flame className="w-3 h-3" /> Hot Leads
                            </span>
                            <span className="text-lg font-bold text-stone-900 mt-0.5 block">
                              {campaignDetailData.stats.hotLeads}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
                            <span className="text-[10px] uppercase font-bold text-amber-500 flex items-center gap-1">
                              <Sun className="w-3 h-3" /> Warm Leads
                            </span>
                            <span className="text-lg font-bold text-stone-900 mt-0.5 block">
                              {campaignDetailData.stats.warmLeads}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
                            <span className="text-[10px] uppercase font-bold text-blue-500 flex items-center gap-1">
                              <Snowflake className="w-3 h-3" /> Cold Leads
                            </span>
                            <span className="text-lg font-bold text-stone-900 mt-0.5 block">
                              {campaignDetailData.stats.coldLeads}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
                            <span className="text-[10px] uppercase font-bold text-purple-600 flex items-center gap-1">
                              <Calendar className="w-3 h-3" /> Appts Booked
                            </span>
                            <span className="text-lg font-bold text-purple-700 mt-0.5 block">
                              {campaignDetailData.stats.appointmentsCount}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Telephony Usage & Billing */}
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2.5">
                          Campaign Usage & Estimated Telephony Charges
                        </h4>
                        <div className="p-4 rounded-2xl bg-white border border-[#EBE6DC] grid grid-cols-2 gap-4 text-xs">
                          <div>
                            <span className="text-stone-500 block">Total Call Duration</span>
                            <span className="text-base font-bold text-stone-900 mt-0.5 block">
                              {Math.floor((campaignDetailData.stats.totalDurationSeconds || 0) / 60)}m{' '}
                              {(campaignDetailData.stats.totalDurationSeconds || 0) % 60}s
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-500 block">Estimated Telephony Cost</span>
                            <span className="text-base font-bold text-stone-900 mt-0.5 block">
                              ₹{(campaignDetailData.stats.totalBillableInr || 0).toFixed(2)}
                            </span>
                            <span className="text-[10px] text-stone-400">Postpaid ₹3.50/min standard rate</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: ASSIGNED LEADS */}
                  {detailTab === 'leads' && (
                    <div className="space-y-4">
                      {/* Top Action Bar */}
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-stone-500">
                          Total Leads in Campaign: <strong>{campaignLeads.length}</strong>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setCsvModalOpen(true)}
                            className="px-3 py-1.5 text-xs font-medium rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 flex items-center gap-1.5"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-blue-500" />
                            Import CSV
                          </button>
                          <button
                            onClick={handleOpenAssignModal}
                            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white flex items-center gap-1.5"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Assign from Pool
                          </button>
                        </div>
                      </div>

                      {/* Leads Table */}
                      {loadingCampaignLeads ? (
                        <div className="py-12 text-center text-xs text-stone-500">
                          <RotateCw className="w-5 h-5 text-[#FF6A00] animate-spin mx-auto mb-2" />
                          Loading leads...
                        </div>
                      ) : campaignLeads.length === 0 ? (
                        <div className="py-12 text-center border border-dashed border-stone-200 rounded-2xl bg-[#FAF7F2]">
                          <Users className="w-8 h-8 text-stone-400 mx-auto mb-2" />
                          <p className="text-xs text-stone-600 font-medium">No leads assigned to this campaign</p>
                          <p className="text-[11px] text-stone-400 mt-0.5 mb-3">Assign from your existing contact pool or upload a CSV list</p>
                          <button
                            onClick={handleOpenAssignModal}
                            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-[#18181B] text-white"
                          >
                            Assign Leads
                          </button>
                        </div>
                      ) : (
                        <div className="border border-stone-200 rounded-xl overflow-hidden">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-[#FAF7F2] text-stone-600 border-b border-stone-200 uppercase font-semibold text-[10px]">
                              <tr>
                                <th className="py-2.5 px-3">Lead Name</th>
                                <th className="py-2.5 px-3">Phone</th>
                                <th className="py-2.5 px-3">Status</th>
                                <th className="py-2.5 px-3">Qualification</th>
                                <th className="py-2.5 px-3">Attempts</th>
                                <th className="py-2.5 px-3 text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {campaignLeads.map((l) => (
                                <tr key={l.id} className="hover:bg-stone-50 text-stone-700">
                                  <td className="py-2.5 px-3 font-medium text-stone-900">{l.full_name}</td>
                                  <td className="py-2.5 px-3 font-mono text-[11px]">{l.maskedPhone}</td>
                                  <td className="py-2.5 px-3">
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-stone-100 text-stone-700">
                                      {l.status}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-[11px] font-semibold">{l.qualification_status}</td>
                                  <td className="py-2.5 px-3 text-[11px]">
                                    {l.call_attempts} / {campaignDetailData?.campaign?.max_attempts_per_lead || 2}
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      onClick={() => handleRemoveLeadFromCampaign(l.id)}
                                      className="text-rose-500 hover:text-rose-700 text-[11px]"
                                      title="Remove from campaign"
                                    >
                                      Remove
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: SCHEDULE & RETRY SETTINGS */}
                  {detailTab === 'settings' && campaignDetailData?.campaign && (
                    <div className="space-y-4 text-xs">
                      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EBE6DC] space-y-3">
                        <h4 className="font-bold text-stone-900">Current Campaign Schedule</h4>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-stone-500 block">Daily Calling Window</span>
                            <span className="font-semibold text-stone-900">
                              {campaignDetailData.campaign.daily_start_time || '09:00'} -{' '}
                              {campaignDetailData.campaign.daily_end_time || '21:00'} IST
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-500 block">Allowed Days</span>
                            <span className="font-semibold text-stone-900">
                              {(campaignDetailData.campaign.calling_days || []).join(', ') || 'All Days'}
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-500 block">Max Attempts Per Lead</span>
                            <span className="font-semibold text-stone-900">
                              {campaignDetailData.campaign.max_attempts_per_lead} attempts
                            </span>
                          </div>
                          <div>
                            <span className="text-stone-500 block">Retry Delay</span>
                            <span className="font-semibold text-stone-900">
                              {campaignDetailData.campaign.retry_delay_minutes} minutes
                            </span>
                          </div>
                        </div>
                      </div>

                      <p className="text-[11px] text-stone-500">
                        Statutory TRAI regulations mandate calling hours between 09:00 and 21:00 IST and adherence to national holidays.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Campaign */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#EBE6DC] rounded-3xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setCreateModalOpen(false)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-stone-900">Create Calling Campaign</h3>
                <p className="text-xs text-stone-500">Configure agent, schedule, and retry rules</p>
              </div>
            </div>

            <form onSubmit={handleCreateCampaign} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">Campaign Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q4 Real Estate Buyer Outreach"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">Select Voice Agent *</label>
                <select
                  required
                  value={createAgentId}
                  onChange={(e) => setCreateAgentId(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.sync_status || 'READY'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Calling Days Selection */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1.5">Permitted Calling Days</label>
                <div className="flex flex-wrap gap-1.5">
                  {['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].map((day) => {
                    const active = createCallingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleCallingDay(day)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-colors ${
                          active
                            ? 'bg-[#18181B] text-white border-black'
                            : 'bg-stone-50 text-stone-500 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {day.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Permitted Hours & Concurrency */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Daily Hours (IST)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      value={createDailyStart}
                      onChange={(e) => setCreateDailyStart(e.target.value)}
                      className="w-full p-2 rounded-lg border border-[#E2DDD5] text-stone-800"
                    />
                    <span className="text-stone-400">to</span>
                    <input
                      type="time"
                      value={createDailyEnd}
                      onChange={(e) => setCreateDailyEnd(e.target.value)}
                      className="w-full p-2 rounded-lg border border-[#E2DDD5] text-stone-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Concurrency (1 - 10)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={createConcurrency}
                    onChange={(e) => setCreateConcurrency(parseInt(e.target.value, 10))}
                    className="w-full p-2 rounded-lg border border-[#E2DDD5] text-stone-800"
                  />
                </div>
              </div>

              {/* Retry Policy */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Max Attempts / Lead</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={createMaxAttempts}
                    onChange={(e) => setCreateMaxAttempts(parseInt(e.target.value, 10))}
                    className="w-full p-2 rounded-lg border border-[#E2DDD5] text-stone-800"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Retry Delay (Mins)</label>
                  <input
                    type="number"
                    min={5}
                    value={createRetryDelay}
                    onChange={(e) => setCreateRetryDelay(parseInt(e.target.value, 10))}
                    className="w-full p-2 rounded-lg border border-[#E2DDD5] text-stone-800"
                  />
                </div>
              </div>

              {/* Retry Toggles */}
              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createRetryUnanswered}
                    onChange={(e) => setCreateRetryUnanswered(e.target.checked)}
                    className="rounded border-stone-300 text-[#FF6A00]"
                  />
                  <span>Retry on Unanswered</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createRetryBusy}
                    onChange={(e) => setCreateRetryBusy(e.target.checked)}
                    className="rounded border-stone-300 text-[#FF6A00]"
                  />
                  <span>Retry on Busy</span>
                </label>
              </div>

              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 font-semibold rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !createName.trim()}
                  className="px-4 py-2 font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white flex items-center gap-2"
                >
                  {creating ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  Create Campaign
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Assign Leads from Pool */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#EBE6DC] rounded-3xl max-w-xl w-full p-6 shadow-2xl relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setAssignModalOpen(false)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-stone-900 text-base mb-1">Assign Leads to Campaign</h3>
            <p className="text-xs text-stone-500 mb-4">Select leads from your contact repository</p>

            <div className="flex-1 overflow-y-auto border border-stone-200 rounded-xl mb-4">
              {loadingUnassigned ? (
                <div className="py-12 text-center text-xs text-stone-500">Loading available leads...</div>
              ) : unassignedLeads.length === 0 ? (
                <div className="py-12 text-center text-xs text-stone-500">
                  No unassigned leads found in organization.
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {unassignedLeads.map((l) => {
                    const selected = selectedLeadIdsToAssign.includes(l.id);
                    return (
                      <div
                        key={l.id}
                        onClick={() => {
                          if (selected) {
                            setSelectedLeadIdsToAssign(selectedLeadIdsToAssign.filter((id) => id !== l.id));
                          } else {
                            setSelectedLeadIdsToAssign([...selectedLeadIdsToAssign, l.id]);
                          }
                        }}
                        className={`p-3 flex items-center justify-between text-xs cursor-pointer hover:bg-stone-50 ${
                          selected ? 'bg-orange-50/50' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => {}}
                            className="rounded border-stone-300 text-[#FF6A00]"
                          />
                          <div>
                            <span className="font-semibold text-stone-900 block">{l.full_name}</span>
                            <span className="text-[11px] text-stone-500 font-mono">{l.maskedPhone}</span>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                          {l.qualification_status || 'UNQUALIFIED'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-500">
                Selected: <strong>{selectedLeadIdsToAssign.length}</strong> leads
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setAssignModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-stone-100 text-stone-700"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAssignSelectedLeads}
                  disabled={assigning || selectedLeadIdsToAssign.length === 0}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white disabled:opacity-50"
                >
                  {assigning ? 'Assigning...' : `Assign (${selectedLeadIdsToAssign.length})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Import CSV Direct */}
      {csvModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#EBE6DC] rounded-3xl max-w-lg w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setCsvModalOpen(false)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-stone-900 text-base mb-1">Import CSV into Campaign</h3>
            <p className="text-xs text-stone-500 mb-4">Paste comma-separated leads with phone numbers</p>

            <form onSubmit={handleImportCsvDirect} className="space-y-4 text-xs">
              <div>
                <textarea
                  rows={5}
                  required
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full p-3 font-mono text-xs rounded-xl border border-stone-200 text-stone-800"
                />
              </div>

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={csvConsent}
                  onChange={(e) => setCsvConsent(e.target.checked)}
                  className="mt-0.5 rounded border-stone-300 text-[#FF6A00]"
                />
                <span className="text-stone-600">I confirm these contacts have consented to telephonic calls under TRAI rules.</span>
              </label>

              {csvNotice && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 text-xs">
                  {csvNotice}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importingCsv}
                  className="px-4 py-2 rounded-xl bg-[#18181B] text-white font-semibold flex items-center gap-1.5"
                >
                  {importingCsv ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Import Leads
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
