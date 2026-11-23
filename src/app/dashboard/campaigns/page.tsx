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
  X,
  Calendar,
  PhoneCall,
  Settings2,
  FileSpreadsheet,
  Upload,
  TrendingUp,
  ListFilter,
  Check,
  ExternalLink,
  ShieldCheck,
  Activity,
  Layers,
  Bot,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { TableSkeleton } from '@/components/ui/Skeleton';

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
  total_leads: number;
  completed_leads: number;
  success_count: number;
  total_assigned_leads: number;
  completed_assigned_leads: number;
  verified_successful_calls: number;
  completion_percentage: number;
  created_at: string;
}

interface AgentOption {
  id: string;
  name: string;
  status?: string;
  sync_status?: string;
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
  lead_temperature?: string;
  call_attempts: number;
  last_dispatched_at: string | null;
  created_at: string;
}

export default function CampaignsPage() {
  const { toast } = useToast();
  const { confirm } = useConfirm();

  // Primary contextual tabs: Campaign Overview, Campaign List, Queue & Execution, Campaign Results
  const [activeTab, setActiveTab] = useState<'overview' | 'list' | 'queue' | 'results'>('overview');

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'RUNNING' | 'SCHEDULED' | 'DRAFT' | 'COMPLETED'>('ALL');

  // Modal: Create Campaign
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createAgentId, setCreateAgentId] = useState('');
  const [createScheduleType, setCreateScheduleType] = useState<'IMMEDIATE' | 'SCHEDULED'>('IMMEDIATE');
  const [createDailyStart, setCreateDailyStart] = useState('09:00');
  const [createDailyEnd, setCreateDailyEnd] = useState('19:00');
  const [createConcurrency, setCreateConcurrency] = useState(5);
  const [createMaxAttempts, setCreateMaxAttempts] = useState(2);
  const [createRetryDelay, setCreateRetryDelay] = useState(30);
  const [createRetryUnanswered, setCreateRetryUnanswered] = useState(true);
  const [createRetryBusy, setCreateRetryBusy] = useState(true);
  const [createError, setCreateError] = useState<string | null>(null);

  // Drawer / Detail View
  const [detailCampaignId, setDetailCampaignId] = useState<string | null>(null);
  const [detailCampaign, setDetailCampaign] = useState<Campaign | null>(null);
  const [campaignLeads, setCampaignLeads] = useState<LeadInCampaign[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [detailTab, setDetailTab] = useState<'outcomes' | 'leads'>('outcomes');

  // CSV Import in Campaign
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'fullName,phone,email,budget,city\nRajesh Sharma,9876543210,rajesh@example.com,75 Lakhs,Mumbai\nPriya Patel,9823456789,priya@example.com,1.2 Crore,Ahmedabad'
  );
  const [importingCsv, setImportingCsv] = useState(false);

  const fetchCampaigns = async () => {
    try {
      const res = await fetch('/api/campaigns');
      if (!res.ok) throw new Error('Failed to load campaigns');
      const data = await res.json();
      setCampaigns(data.campaigns || []);
    } catch (err: any) {
      setError(err.message || 'Error loading campaigns');
    }
  };

  const fetchAgents = async () => {
    try {
      const res = await fetch('/api/agents');
      if (res.ok) {
        const data = await res.json();
        const agList = data.agents || [];
        setAgents(agList);
        if (agList.length > 0 && !createAgentId) {
          setCreateAgentId(agList[0].id);
        }
      }
    } catch (e) {
      console.error('Failed to load agents for campaigns', e);
    }
  };

  const reloadAll = async () => {
    setLoading(true);
    await Promise.all([fetchCampaigns(), fetchAgents()]);
    setLoading(false);
  };

  useEffect(() => {
    reloadAll();
  }, []);

  const openCampaignDetails = async (campaign: Campaign) => {
    setDetailCampaignId(campaign.id);
    setDetailCampaign(campaign);
    try {
      setLoadingLeads(true);
      const res = await fetch(`/api/campaigns/${campaign.id}/leads`);
      if (res.ok) {
        const d = await res.json();
        setCampaignLeads(d.leads || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingLeads(false);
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
          callingDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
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
      if (!res.ok) throw new Error(data.error || 'Failed to create campaign');

      toast.success('Campaign created successfully.');
      setCreateModalOpen(false);
      setCreateName('');
      await fetchCampaigns();
    } catch (err: any) {
      setCreateError(err.message || 'Failed to create campaign');
      toast.error(err.message || 'Failed to create campaign');
    } finally {
      setCreating(false);
    }
  };

  const handleStartCampaign = async (campaignId: string) => {
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bypassCallingHours: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start campaign');
      toast.success(data.message || 'Campaign started');
      await fetchCampaigns();
      if (detailCampaign?.id === campaignId) {
        setDetailCampaign((prev) => (prev ? { ...prev, status: 'RUNNING' } : null));
      }
    } catch (err: any) {
      toast.error(err.message || 'Error starting campaign');
    }
  };

  const handlePauseCampaign = async (campaignId: string) => {
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/pause`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to pause campaign');
      toast.success(data.message || 'Campaign paused');
      await fetchCampaigns();
      if (detailCampaign?.id === campaignId) {
        setDetailCampaign((prev) => (prev ? { ...prev, status: 'PAUSED' } : null));
      }
    } catch (err: any) {
      toast.error(err.message || 'Error pausing campaign');
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    const ok = await confirm({
      title: 'Delete Campaign',
      message:
        'Are you sure you want to delete this campaign? Existing completed call records and leads will be retained.',
      confirmText: 'Delete Campaign',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete campaign');
      toast.success('Campaign deleted successfully');
      if (detailCampaignId === campaignId) {
        setDetailCampaignId(null);
        setDetailCampaign(null);
      }
      await fetchCampaigns();
    } catch (err: any) {
      toast.error(err.message || 'Error deleting campaign');
    }
  };

  const handleImportCsv = async () => {
    if (!detailCampaignId || !csvText.trim()) return;
    try {
      setImportingCsv(true);
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'import_csv',
          csvText,
          campaignId: detailCampaignId,
          consentStatus: 'EXPLICIT_OPT_IN',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'CSV Import failed');
      toast.success(data.message || 'Leads imported into campaign');
      setCsvModalOpen(false);
      await fetchCampaigns();
      if (detailCampaign) openCampaignDetails(detailCampaign);
    } catch (err: any) {
      toast.error(err.message || 'Error importing CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  const filteredCampaigns = campaigns.filter((c) => {
    const matchSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.agent_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Calculate top-level stats
  const totalCampaigns = campaigns.length;
  const runningCampaigns = campaigns.filter((c) => c.status === 'RUNNING').length;
  const totalLeadsAssigned = campaigns.reduce((acc, c) => acc + (c.total_assigned_leads || 0), 0);
  const totalCallsDone = campaigns.reduce((acc, c) => acc + (c.completed_assigned_leads || 0), 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#121214] flex items-center gap-2.5">
              <Megaphone className="w-6 h-6 text-[#FF6A00]" />
              Campaigns
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
              Outbound Dispatch
            </span>
          </div>
          <p className="text-xs text-[#71717A] mt-1">
            Create outbound campaigns, assign AI Agents, import verified lead lists, and manage sequential queue execution.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={reloadAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-[#121214] hover:bg-[#F4F5F7] text-xs font-semibold transition-all shadow-xs"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6A00]' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold transition-all shadow-xs active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Create Campaign</span>
          </button>
        </div>
      </div>

      {/* CONTEXTUAL TABS (EXACTLY 4 TABS: Overview, Campaign List, Queue & Execution, Campaign Results) */}
      <div className="flex items-center gap-1.5 border-b border-[#E5E7EB] overflow-x-auto scrollbar-none pb-px">
        {[
          { key: 'overview', label: 'Campaign Overview', icon: TrendingUp },
          { key: 'list', label: `Campaign List (${campaigns.length})`, icon: ListFilter },
          { key: 'queue', label: 'Queue & Execution', icon: Activity },
          { key: 'results', label: 'Campaign Results', icon: CheckCircle2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap border-b-2 ${
                active
                  ? 'border-[#FF6A00] text-[#FF6A00] bg-orange-50/50'
                  : 'border-transparent text-[#71717A] hover:text-[#121214] hover:bg-[#F4F5F7]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CAMPAIGN OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs">
              <span className="text-xs font-medium text-[#71717A]">Total Campaigns</span>
              <div className="mt-1 text-2xl font-bold text-[#121214]">{totalCampaigns}</div>
              <div className="text-[10px] text-[#71717A] mt-1">Across all campaigns</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs">
              <span className="text-xs font-medium text-[#71717A]">Active Running</span>
              <div className="mt-1 text-2xl font-bold text-[#FF6A00]">{runningCampaigns}</div>
              <div className="text-[10px] text-[#71717A] mt-1">Real-time dialer active</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs">
              <span className="text-xs font-medium text-[#71717A]">Assigned Leads</span>
              <div className="mt-1 text-2xl font-bold text-[#121214]">{totalLeadsAssigned}</div>
              <div className="text-[10px] text-[#71717A] mt-1">Imported for calling</div>
            </div>
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 shadow-xs">
              <span className="text-xs font-medium text-[#71717A]">Calls Executed</span>
              <div className="mt-1 text-2xl font-bold text-emerald-700">{totalCallsDone}</div>
              <div className="text-[10px] text-[#71717A] mt-1">Processed through provider</div>
            </div>
          </div>

          {/* Quick Start / Guide Box */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[#121214]">
                <Bot className="w-4 h-4 text-[#FF6A00]" />
                <span>AI Agent Voice Campaigns</span>
              </div>
              <p className="text-xs text-[#71717A] max-w-xl">
                Create and run automated calling campaigns directly with your selected AI Agent. Import verified contact lists, configure TRAI-compliant dialing schedules, and monitor live sequential execution.
              </p>
            </div>
            <button
              onClick={() => setCreateModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#F4F5F7] hover:bg-[#FFF7ED] border border-[#E5E7EB] text-xs font-semibold text-[#FF6A00] whitespace-nowrap transition-colors"
            >
              + Create Campaign
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: CAMPAIGN LIST */}
      {activeTab === 'list' && (
        <div className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Search campaigns by name or agent..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:max-w-md px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] placeholder-[#71717A] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
            />

            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E5E7EB] text-xs font-semibold">
              {(['ALL', 'RUNNING', 'DRAFT', 'COMPLETED'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st as any)}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    statusFilter === st
                      ? 'bg-[#FF6A00] text-white shadow-xs'
                      : 'text-[#71717A] hover:text-[#121214]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : filteredCampaigns.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-12 text-center space-y-2">
              <Megaphone className="w-8 h-8 text-neutral-300 mx-auto" />
              <div className="text-xs font-semibold text-[#121214]">No campaigns found</div>
              <div className="text-[11px] text-[#71717A]">
                Click &ldquo;Create Campaign&rdquo; to set up your first automated voice batch.
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-semibold text-[10px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Campaign Name</th>
                      <th className="py-3 px-4">Assigned Agent</th>
                      <th className="py-3 px-4">Progress / Leads</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredCampaigns.map((camp) => (
                      <tr key={camp.id} className="hover:bg-[#F4F5F7]/50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#121214]">
                          <Link
                            href={`/dashboard/campaigns/${camp.id}`}
                            className="hover:text-[#FF6A00] transition-colors flex items-center gap-1.5"
                          >
                            <span>{camp.name}</span>
                            <ExternalLink className="w-3 h-3 text-neutral-400" />
                          </Link>
                        </td>
                        <td className="py-3 px-4 text-[#121214]">{camp.agent_name}</td>
                        <td className="py-3 px-4">
                          <div className="text-[11px] text-[#71717A]">
                            {camp.completed_assigned_leads || 0} / {camp.total_assigned_leads || 0} calls
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            camp.status === 'RUNNING'
                              ? 'bg-orange-50 text-[#FF6A00] border-orange-200'
                              : camp.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                          }`}>
                            {camp.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {camp.status === 'RUNNING' ? (
                              <button
                                onClick={() => handlePauseCampaign(camp.id)}
                                className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-amber-600"
                                title="Pause Campaign"
                              >
                                <Pause className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleStartCampaign(camp.id)}
                                className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-emerald-600"
                                title="Start / Resume Campaign"
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <Link
                              href={`/dashboard/campaigns/${camp.id}`}
                              className="px-2 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-xs font-semibold text-[#121214] flex items-center gap-1"
                            >
                              <span>View Details</span>
                            </Link>
                            <button
                              onClick={() => openCampaignDetails(camp)}
                              className="px-2 py-1 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-xs font-semibold text-[#71717A]"
                            >
                              CSV
                            </button>
                            <button
                              onClick={() => handleDeleteCampaign(camp.id)}
                              className="p-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-rose-50 text-neutral-400 hover:text-rose-600"
                              title="Delete Campaign"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        </div>
      )}

      {/* TAB 4: QUEUE & EXECUTION */}
      {activeTab === 'queue' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#FF6A00]" />
              <h3 className="text-sm font-bold text-[#121214]">Queue &amp; Rate-Limiting Execution</h3>
            </div>
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              TRAI &amp; Telecom Compliant
            </span>
          </div>

          <p className="text-xs text-[#71717A] leading-relaxed">
            The outbound scheduler strictly honors the Indian regulatory calling window (09:00 AM - 07:00 PM IST Monday through Saturday).
            Calls are dispatched in batches with concurrency limits, anti-duplicate checks, and intelligent retry delay backoff.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs">
              <div className="text-[10px] text-[#71717A]">Concurrency Limit</div>
              <div className="text-base font-bold text-[#121214] mt-0.5">5 Simultaneous Lines</div>
              <div className="text-[10px] text-[#71717A] mt-0.5">Per-organization safety cap</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs">
              <div className="text-[10px] text-[#71717A]">Duplicate Protection</div>
              <div className="text-base font-bold text-emerald-700 mt-0.5">Active E.164 De-dupe</div>
              <div className="text-[10px] text-[#71717A] mt-0.5">Zero accidental double dials</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-xs">
              <div className="text-[10px] text-[#71717A]">Retry Interval</div>
              <div className="text-base font-bold text-[#121214] mt-0.5">30 Minutes Delay</div>
              <div className="text-[10px] text-[#71717A] mt-0.5">For busy / unanswered calls</div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CAMPAIGN RESULTS */}
      {activeTab === 'results' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#121214]">Campaign Outcomes &amp; Conversion</h3>
            <span className="text-xs text-[#71717A]">Aggregate performance metrics</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-[10px] text-[#71717A]">Completed Talks</div>
              <div className="text-lg font-bold text-[#121214] mt-0.5">{totalCallsDone}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-[10px] text-[#71717A]">Connected Rate</div>
              <div className="text-lg font-bold text-emerald-700 mt-0.5">
                {totalLeadsAssigned > 0 ? ((totalCallsDone / totalLeadsAssigned) * 100).toFixed(1) : '0.0'}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-[10px] text-[#71717A]">Completed Campaigns</div>
              <div className="text-lg font-bold text-[#121214] mt-0.5">
                {campaigns.filter((c) => c.status === 'COMPLETED').length}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB]">
              <div className="text-[10px] text-[#71717A]">Billing Integrity</div>
              <div className="text-lg font-bold text-[#FF6A00] mt-0.5">1:1 Per Call</div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE CAMPAIGN */}
      {createModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Create Outbound Campaign</h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCampaign} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">Campaign Name *</label>
                <input
                  type="text"
                  required
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="e.g. November High-Priority Leads"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#121214] mb-1.5">Assigned AI Agent *</label>
                <select
                  value={createAgentId}
                  onChange={(e) => setCreateAgentId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-[#71717A] mt-1 block">
                  Select the AI Agent responsible for conducting calls in this campaign.
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                <div className="font-semibold text-[#121214]">TRAI Safe Calling Window</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-[#71717A] mb-1">Start Time (IST)</label>
                    <input
                      type="time"
                      value={createDailyStart}
                      onChange={(e) => setCreateDailyStart(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E7EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#71717A] mb-1">End Time (IST)</label>
                    <input
                      type="time"
                      value={createDailyEnd}
                      onChange={(e) => setCreateDailyEnd(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E7EB]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 font-semibold text-[#121214]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-2 shadow-xs disabled:opacity-50"
                >
                  {creating ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>Create Campaign</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CAMPAIGN LEADS & CSV MODAL */}
      {detailCampaign && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-bold text-[#121214]">{detailCampaign.name}</h3>
                <p className="text-[11px] text-[#71717A]">
                  Agent: {detailCampaign.agent_name} • {campaignLeads.length} leads assigned
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCsvModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-semibold flex items-center gap-1 shadow-xs"
                >
                  <Upload className="w-3 h-3" />
                  <span>Import CSV Leads</span>
                </button>
                <button
                  onClick={() => setDetailCampaign(null)}
                  className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loadingLeads ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-[#71717A]">
                  <RotateCw className="w-5 h-5 animate-spin text-[#FF6A00]" />
                  <span>Loading campaign leads...</span>
                </div>
              ) : campaignLeads.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-[#E5E7EB] rounded-xl bg-[#F4F5F7] text-xs space-y-2">
                  <FileSpreadsheet className="w-6 h-6 text-neutral-300 mx-auto" />
                  <div className="font-semibold text-[#121214]">No leads currently in this campaign</div>
                  <div className="text-[11px] text-[#71717A]">
                    Click &ldquo;Import CSV Leads&rdquo; above to upload your contact list.
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#E5E7EB] rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-semibold text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">Lead Name</th>
                        <th className="py-2.5 px-3">Phone</th>
                        <th className="py-2.5 px-3">AI Temperature</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Attempts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {campaignLeads.map((lead) => {
                        const temp = (lead.lead_temperature || lead.qualification_status || '').toUpperCase();
                        return (
                          <tr key={lead.id} className="hover:bg-[#F4F5F7]/50">
                            <td className="py-2.5 px-3 font-semibold text-[#121214]">{lead.full_name}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px]">{lead.maskedPhone || lead.phone_e164}</td>
                            <td className="py-2.5 px-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                temp === 'HOT' || temp === 'HOT LEAD'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : temp === 'WARM' || temp === 'WARM LEAD'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : temp === 'COLD' || temp === 'COLD LEAD'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                              }`}>
                                {temp === 'HOT' || temp === 'HOT LEAD'
                                  ? 'HOT LEAD'
                                  : temp === 'WARM' || temp === 'WARM LEAD'
                                  ? 'WARM LEAD'
                                  : temp === 'COLD' || temp === 'COLD LEAD'
                                  ? 'COLD LEAD'
                                  : 'UNCLASSIFIED'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] bg-neutral-100 text-neutral-700">
                                {lead.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">{lead.call_attempts}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CSV IMPORT DIALOG */}
      {csvModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-[#F4F5F7] border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Import CSV Contact List</h3>
              </div>
              <button
                onClick={() => setCsvModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-neutral-200 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <p className="text-[#71717A]">
                Paste comma-separated values (CSV) with header row containing <code>fullName</code> and <code>phone</code> (E.164 +91 or 10-digit format):
              </p>
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full p-3 font-mono text-[11px] rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00]"
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleImportCsv}
                  disabled={importingCsv || !csvText.trim()}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold flex items-center gap-2 shadow-xs disabled:opacity-50"
                >
                  {importingCsv ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>Import &amp; Validate</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
