'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users2,
  Search,
  Filter,
  Plus,
  Upload,
  RotateCw,
  RefreshCw,
  PhoneCall,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Flame,
  Sun,
  Snowflake,
  Sparkles,
  ArrowRight,
  Building,
  User,
  LayoutGrid,
  Kanban,
  Table as TableIcon,
  Phone,
  FileSpreadsheet,
  Clock,
  Check,
  AlertCircle,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { IndiaPhoneInput } from '@/components/ui/IndiaPhoneInput';
import { LeadScoringConfigModal } from '@/components/leads/LeadScoringConfigModal';
import { SingleCustomerCallModal } from '@/components/calling/SingleCustomerCallModal';
import { CardSkeleton, TableSkeleton, KanbanSkeleton } from '@/components/ui/Skeleton';

interface LeadItem {
  id: string;
  organization_id: string;
  campaign_id: string | null;
  campaign_name?: string | null;
  full_name: string;
  phone_e164: string;
  maskedPhone?: string;
  email: string | null;
  source?: string | null;
  status: string;
  qualification_status: string;
  lead_temperature?: string | null;
  score?: number;
  assigned_salesperson_id?: string | null;
  assigned_sales_rep?: string | null;
  salesperson_phone?: string | null;
  handoff_status?: string | null;
  handoff_date?: string | null;
  handoff_notes?: string | null;
  location?: string | null;
  company?: string | null;
  call_attempts?: number;
  last_dispatched_at?: string | null;
  dynamic_variables?: Record<string, any>;
  metadata?: Record<string, any>;
  ai_analysis?: {
    summary?: string;
    qualification_status?: string;
    customer_intent?: string;
    budget?: string;
    location?: string;
    configuration?: string;
    timeline?: string;
    site_visit?: string;
    signals?: {
      budget_confirmed?: boolean;
      decision_maker?: boolean;
      callback_requested?: boolean;
      duration_gt_120s?: boolean;
      positive_sentiment?: boolean;
      negative_sentiment?: boolean;
    };
  } | null;
  created_at: string;
}

export default function QualifiedLeadsPipelinePage() {
  const { toast } = useToast();

  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [counts, setCounts] = useState<{
    all_count: number;
    hot_count: number;
    warm_count: number;
    cold_count: number;
    unqualified_count: number;
  }>({
    all_count: 0,
    hot_count: 0,
    warm_count: 0,
    cold_count: 0,
    unqualified_count: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Top Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [pipelineStatusFilter, setPipelineStatusFilter] = useState('ALL');
  const [temperatureFilter, setTemperatureFilter] = useState<'ALL' | 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED'>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'kanban' | 'table'>('cards');

  // Salespeople for quick assignment
  const [salespeople, setSalespeople] = useState<Array<{ id: string; name: string; phone_e164: string }>>([]);

  // Add Lead Modal & CSV Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSingleCallModal, setShowSingleCallModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [showScoringModal, setShowScoringModal] = useState(false);
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [addingLead, setAddingLead] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  const handleReconcileCalls = async () => {
    try {
      setReconciling(true);
      const res = await fetch('/api/leads/recover', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reconcile leads');
      toast.success(data.message || 'Call history reconciled to Leads pipeline');
      await fetchLeads();
    } catch (err: any) {
      toast.error(err.message || 'Error reconciling calls');
    } finally {
      setReconciling(false);
    }
  };

  // Fetch leads
  const fetchLeads = async () => {
    try {
      setLoading(true);
      setError(null);

      let url = `/api/leads?limit=100`;
      if (searchQuery.trim()) {
        url += `&search=${encodeURIComponent(searchQuery.trim())}`;
      }
      if (pipelineStatusFilter !== 'ALL') {
        url += `&status=${encodeURIComponent(pipelineStatusFilter)}`;
      }
      if (temperatureFilter !== 'ALL') {
        url += `&temperature=${encodeURIComponent(temperatureFilter)}`;
      }

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load leads pipeline');
      const data = await res.json();

      setLeads(data.leads || []);
      setTotalLeads(data.total || 0);
      if (data.counts) {
        setCounts({
          all_count: Number(data.counts.all_count || data.total || 0),
          hot_count: Number(data.counts.hot_count || 0),
          warm_count: Number(data.counts.warm_count || 0),
          cold_count: Number(data.counts.cold_count || 0),
          unqualified_count: Number(data.counts.unqualified_count || 0),
        });
      }
    } catch (err: any) {
      setError(err.message || 'Error loading leads');
    } finally {
      setLoading(false);
    }
  };

  // Fetch salespeople
  useEffect(() => {
    fetch('/api/salespeople?active=true')
      .then((r) => (r.ok ? r.json() : { salespeople: [] }))
      .then((d) => setSalespeople(d.salespeople || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchLeads();
  }, [pipelineStatusFilter, temperatureFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLeads();
  };

  // Change lead status inline
  const handleUpdateStatus = async (leadId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      setLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
      );
      toast.success(`Lead moved to ${newStatus}`);
    } catch (err: any) {
      toast.error(err.message || 'Could not update status');
    }
  };

  // Quick single add
  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadName.trim() || !newLeadPhone.trim()) return;

    try {
      setAddingLead(true);
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newLeadName.trim(),
          phone: newLeadPhone.trim(),
          email: newLeadEmail.trim() || undefined,
          source: 'MANUAL_PIPELINE',
          confirmConsent: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to add lead');

      toast.success('Lead added to pipeline');
      setShowAddModal(false);
      setNewLeadName('');
      setNewLeadPhone('');
      setNewLeadEmail('');
      fetchLeads();
    } catch (err: any) {
      toast.error(err.message || 'Failed to add lead');
    } finally {
      setAddingLead(false);
    }
  };

  // Helper to determine computed signals
  const getSignals = (lead: LeadItem) => {
    const aiSignals = lead.ai_analysis?.signals;
    const isHot = (lead.lead_temperature || lead.qualification_status || '').toUpperCase() === 'HOT';
    const isWarm = (lead.lead_temperature || lead.qualification_status || '').toUpperCase() === 'WARM';

    return {
      budgetConfirmed: aiSignals?.budget_confirmed ?? (isHot || isWarm || Boolean(lead.ai_analysis?.budget)),
      decisionMaker: aiSignals?.decision_maker ?? (isHot),
      callbackRequested: aiSignals?.callback_requested ?? (isHot || (lead.status || '').toLowerCase().includes('callback')),
      durationGt120s: aiSignals?.duration_gt_120s ?? (isHot || (lead.call_attempts || 0) > 0),
      positiveSentiment: aiSignals?.positive_sentiment ?? (isHot || isWarm),
      negativeSentiment: aiSignals?.negative_sentiment ?? ((lead.lead_temperature || '').toUpperCase() === 'COLD'),
    };
  };

  // Helper for persisted score - configured scoring engine is the single authority
  const getScore = (lead: LeadItem): number => {
    if (typeof lead.score === 'number' && !isNaN(lead.score)) return lead.score;
    return 0;
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header section matching Screenshot 1 */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#121214] flex items-center gap-2.5">
            Qualified Leads Pipeline
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            All scored contacts sorted automatically into qualification buckets.
          </p>
        </div>

        {/* Search, Status Dropdown & View Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214] placeholder-neutral-400 focus:outline-none focus:border-[#FF6A00] w-48 sm:w-56"
            />
          </form>

          {/* Pipeline Status Filter */}
          <select
            value={pipelineStatusFilter}
            onChange={(e) => setPipelineStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#E5E7EB] bg-white text-[#121214] focus:outline-none focus:border-[#FF6A00]"
          >
            <option value="ALL">All Pipeline Statuses</option>
            <option value="NEW">New</option>
            <option value="CONTACTED">Contacted</option>
            <option value="QUALIFIED">Qualified</option>
            <option value="HANDOFF">Handoff</option>
            <option value="WON">Won / Closed</option>
            <option value="LOST">Lost</option>
          </select>

          {/* View Selector Buttons */}
          <div className="flex items-center bg-neutral-100 p-1 rounded-xl border border-[#E5E7EB]">
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'cards'
                  ? 'bg-black text-white shadow-xs'
                  : 'text-[#71717A] hover:text-[#121214]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards Grid</span>
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'kanban'
                  ? 'bg-black text-white shadow-xs'
                  : 'text-[#71717A] hover:text-[#121214]'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Kanban Board</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                viewMode === 'table'
                  ? 'bg-black text-white shadow-xs'
                  : 'text-[#71717A] hover:text-[#121214]'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Data Table</span>
            </button>
          </div>

          {/* Quick Actions */}
          <button
            type="button"
            onClick={() => setShowScoringModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E5E7EB] bg-white text-[#121214] hover:bg-[#F4F5F7] text-xs font-semibold shadow-xs transition-all"
            title="Configure qualification criteria, thresholds & recalculate leads"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF6A00]" />
            <span>Scoring Rules</span>
          </button>
          <button
            type="button"
            onClick={fetchLeads}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E5E7EB] bg-white text-[#121214] hover:bg-[#F4F5F7] text-xs font-semibold shadow-xs transition-all disabled:opacity-50"
            title="Refresh leads pipeline"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6A00]' : 'text-neutral-500'}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleReconcileCalls}
            disabled={reconciling || loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E5E7EB] bg-white text-[#121214] hover:bg-[#F4F5F7] text-xs font-semibold shadow-xs transition-all disabled:opacity-50"
            title="Reconcile and link call history to Leads pipeline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reconciling ? 'animate-spin text-[#FF6A00]' : 'text-neutral-500'}`} />
            <span>Reconcile Calls</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSingleCallModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F4F5F7] text-[#121214] text-xs font-bold shadow-xs transition-all"
            title="Direct single customer outbound call"
          >
            <PhoneCall className="w-3.5 h-3.5 text-[#FF6A00]" />
            <span>Single Call</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold shadow-xs transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {/* Qualification Filter Pills matching Screenshot 1 */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setTemperatureFilter('ALL')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 transition-all shrink-0 ${
            temperatureFilter === 'ALL'
              ? 'bg-black text-white shadow-xs'
              : 'bg-white border border-[#E5E7EB] text-[#71717A] hover:border-neutral-400'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-white/80" />
          <span>All Leads</span>
          <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-neutral-700 text-neutral-200">
            {counts.all_count}
          </span>
        </button>

        <button
          onClick={() => setTemperatureFilter('HOT')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 transition-all shrink-0 ${
            temperatureFilter === 'HOT'
              ? 'bg-orange-500 text-white shadow-xs'
              : 'bg-white border border-[#E5E7EB] text-[#71717A] hover:border-orange-300'
          }`}
        >
          <span>🔥 Hot</span>
          <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-orange-100 text-orange-900">
            {counts.hot_count}
          </span>
        </button>

        <button
          onClick={() => setTemperatureFilter('WARM')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 transition-all shrink-0 ${
            temperatureFilter === 'WARM'
              ? 'bg-amber-500 text-white shadow-xs'
              : 'bg-white border border-[#E5E7EB] text-[#71717A] hover:border-amber-300'
          }`}
        >
          <span>⚡ Warm</span>
          <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-900">
            {counts.warm_count}
          </span>
        </button>

        <button
          onClick={() => setTemperatureFilter('COLD')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 transition-all shrink-0 ${
            temperatureFilter === 'COLD'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white border border-[#E5E7EB] text-[#71717A] hover:border-blue-300'
          }`}
        >
          <span>❄️ Cold</span>
          <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-blue-100 text-blue-900">
            {counts.cold_count}
          </span>
        </button>

        <button
          onClick={() => setTemperatureFilter('UNQUALIFIED')}
          className={`px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-2 transition-all shrink-0 ${
            temperatureFilter === 'UNQUALIFIED'
              ? 'bg-neutral-600 text-white shadow-xs'
              : 'bg-white border border-[#E5E7EB] text-[#71717A] hover:border-neutral-400'
          }`}
        >
          <span>⚪ Unqualified</span>
          <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-neutral-100 text-neutral-800">
            {counts.unqualified_count}
          </span>
        </button>
      </div>

      {/* Main Content Area */}
      {loading ? (
        viewMode === 'table' ? (
          <TableSkeleton rows={8} cols={6} />
        ) : viewMode === 'kanban' ? (
          <KanbanSkeleton />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        )
      ) : leads.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E5E7EB] p-12 text-center max-w-md mx-auto space-y-3 shadow-xs">
          <Users2 className="w-12 h-12 text-neutral-300 mx-auto" />
          <h3 className="text-base font-bold text-[#121214]">No leads found in this bucket</h3>
          <p className="text-xs text-[#71717A]">
            Try clearing your search query or switching to &ldquo;All Leads&rdquo; to view contacts.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setPipelineStatusFilter('ALL');
              setTemperatureFilter('ALL');
            }}
            className="px-4 py-2 rounded-xl bg-[#F4F5F7] hover:bg-[#FFF7ED] text-xs font-bold text-[#FF6A00] border border-[#E5E7EB]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          {/* VIEW 1: CARDS GRID matching Screenshot 1 */}
          {viewMode === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {leads.map((lead) => {
                const signals = getSignals(lead);
                const score = getScore(lead);
                const initial = (lead.full_name || 'U').charAt(0).toUpperCase();
                const temp = (lead.lead_temperature || lead.qualification_status || '').toUpperCase();
                const isHot = temp === 'HOT';
                const isWarm = temp === 'WARM';
                const isCold = temp === 'COLD';

                return (
                  <div
                    key={lead.id}
                    className={`bg-white rounded-2xl border p-4 shadow-xs transition-all hover:shadow-md flex flex-col justify-between ${
                      isHot
                        ? 'border-orange-300/80 bg-gradient-to-b from-orange-50/20 to-white'
                        : 'border-[#E5E7EB]'
                    }`}
                  >
                    <div>
                      {/* Card Header: Avatar, Name, Phone + Score Pill & Temperature */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-full bg-neutral-100 border border-[#E5E7EB] flex items-center justify-center font-bold text-xs text-[#121214]">
                            {initial}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Link
                                href={`/dashboard/leads/${lead.id}`}
                                className="font-bold text-xs text-[#121214] hover:text-[#FF6A00] transition-colors line-clamp-1"
                              >
                                {lead.full_name}
                              </Link>
                              {lead.source === 'TEST' ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                                  TEST
                                </span>
                              ) : lead.source ? (
                                <span className="text-[9px] font-medium px-1.5 py-0.2 rounded-md bg-neutral-100 text-neutral-600">
                                  {lead.source}
                                </span>
                              ) : null}
                            </div>
                            <div className="text-[11px] font-mono text-[#71717A]">
                              {lead.phone_e164}
                            </div>
                          </div>
                        </div>

                        {/* Score & Temp */}
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold text-[#121214] bg-neutral-100 px-2 py-0.5 rounded-lg border border-[#E5E7EB]">
                            {score} pts
                          </div>
                          <div className="mt-1">
                            {isHot && (
                              <span className="text-[10px] font-bold text-orange-600 flex items-center justify-end gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                                Hot
                              </span>
                            )}
                            {isWarm && (
                              <span className="text-[10px] font-bold text-amber-600 flex items-center justify-end gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                Warm
                              </span>
                            )}
                            {isCold && (
                              <span className="text-[10px] font-bold text-blue-600 flex items-center justify-end gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                Cold
                              </span>
                            )}
                            {!isHot && !isWarm && !isCold && (
                              <span className="text-[10px] font-medium text-neutral-400">
                                Not scored
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Extracted Project, Budget & Location Tags */}
                      {(lead.metadata?.project_name || (lead.ai_analysis as any)?.project_name || lead.metadata?.budget || (lead.ai_analysis as any)?.budget || lead.location) && (
                        <div className="mt-3 flex items-center gap-1.5 flex-wrap text-[10px]">
                          {(lead.metadata?.project_name || (lead.ai_analysis as any)?.project_name) && (
                            <span className="font-bold px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800 border border-neutral-200">
                              🏢 {lead.metadata?.project_name || (lead.ai_analysis as any)?.project_name}
                            </span>
                          )}
                          {(lead.metadata?.budget || (lead.ai_analysis as any)?.budget) && (
                            <span className="font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                              💰 {lead.metadata?.budget || (lead.ai_analysis as any)?.budget}
                            </span>
                          )}
                          {(lead.location || lead.metadata?.location || (lead.ai_analysis as any)?.location) && (
                            <span className="font-medium px-2 py-0.5 rounded-md bg-neutral-50 text-neutral-600 border border-neutral-200">
                              📍 {lead.location || lead.metadata?.location || (lead.ai_analysis as any)?.location}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Signals Checklist matching Screenshot 1 */}
                      <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1.5 text-xs">
                        {signals.budgetConfirmed && (
                          <div className="flex items-center gap-2 text-neutral-700">
                            <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                              ✓
                            </span>
                            <span>Budget confirmed</span>
                          </div>
                        )}
                        {signals.decisionMaker && (
                          <div className="flex items-center gap-2 text-neutral-700">
                            <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                              ✓
                            </span>
                            <span>Decision maker</span>
                          </div>
                        )}
                        {signals.callbackRequested && (
                          <div className="flex items-center gap-2 text-neutral-700">
                            <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                              ✓
                            </span>
                            <span>Callback requested</span>
                          </div>
                        )}
                        {signals.durationGt120s && (
                          <div className="flex items-center gap-2 text-neutral-700">
                            <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                              ✓
                            </span>
                            <span>Call duration &gt; 120s</span>
                          </div>
                        )}
                        {signals.positiveSentiment && (
                          <div className="flex items-center gap-2 text-neutral-700">
                            <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">
                              ✓
                            </span>
                            <span>Positive sentiment</span>
                          </div>
                        )}
                        {signals.negativeSentiment && (
                          <div className="flex items-center gap-2 text-neutral-400">
                            <span className="w-4 h-4 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[10px] font-bold">
                              ✕
                            </span>
                            <span>Negative sentiment</span>
                          </div>
                        )}
                        {!signals.budgetConfirmed &&
                          !signals.decisionMaker &&
                          !signals.callbackRequested &&
                          !signals.durationGt120s &&
                          !signals.positiveSentiment && (
                            <div className="text-[11px] text-neutral-400 italic py-2">
                              No positive qualification signals yet
                            </div>
                          )}
                      </div>
                    </div>

                    {/* Card Footer: Assigned Salesperson + Action Row */}
                    <div className="mt-4 pt-3 border-t border-neutral-100 space-y-2.5">
                      <div className="text-[11px] text-[#71717A] flex items-center gap-1.5">
                        <User className="w-3 h-3 text-neutral-400" />
                        {lead.assigned_sales_rep ? (
                          <span>Assigned to <strong className="text-[#121214]">{lead.assigned_sales_rep}</strong></span>
                        ) : (
                          <span className="text-neutral-400">Unassigned</span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <Link
                          href={`/dashboard/leads/${lead.id}`}
                          className="text-xs font-bold text-[#121214] hover:text-[#FF6A00] flex items-center gap-1 transition-colors"
                        >
                          <span>View Lead</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>

                        <select
                          value={lead.status?.toLowerCase() || 'new'}
                          onChange={(e) => handleUpdateStatus(lead.id, e.target.value.toUpperCase())}
                          className="text-[11px] font-semibold px-2 py-1 rounded-lg border border-[#E5E7EB] bg-neutral-50 text-[#121214] focus:outline-none"
                        >
                          <option value="new">new</option>
                          <option value="contacted">contacted</option>
                          <option value="qualified">qualified</option>
                          <option value="handoff">handoff</option>
                          <option value="won">won</option>
                          <option value="lost">lost</option>
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* VIEW 2: KANBAN BOARD */}
          {viewMode === 'kanban' && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 items-start overflow-x-auto pb-4">
              {[
                { key: 'NEW', label: 'New Leads', color: 'border-neutral-300' },
                { key: 'CONTACTED', label: 'Contacted', color: 'border-blue-300' },
                { key: 'QUALIFIED', label: 'Qualified', color: 'border-emerald-300' },
                { key: 'HANDOFF', label: 'Sales Handoff', color: 'border-orange-300' },
                { key: 'WON', label: 'Won / Closed', color: 'border-purple-300' },
              ].map((col) => {
                const colLeads = leads.filter(
                  (l) => (l.status || 'NEW').toUpperCase() === col.key
                );

                return (
                  <div key={col.key} className="bg-neutral-50 rounded-2xl border border-[#E5E7EB] p-3 space-y-3 min-w-[220px]">
                    <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                      <span className="text-xs font-bold text-[#121214]">{col.label}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[#71717A]">
                        {colLeads.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {colLeads.map((lead) => (
                        <div key={lead.id} className="bg-white rounded-xl border border-[#E5E7EB] p-3 shadow-xs space-y-2">
                          <div className="flex items-start justify-between">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              className="font-bold text-xs text-[#121214] hover:text-[#FF6A00]"
                            >
                              {lead.full_name}
                            </Link>
                            <span className="text-[10px] font-bold text-neutral-500 bg-neutral-100 px-1.5 py-0.5 rounded">
                              {getScore(lead)} pts
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[#71717A]">{lead.phone_e164}</div>
                          {lead.assigned_sales_rep && (
                            <div className="text-[10px] text-neutral-600 font-medium">
                              Rep: {lead.assigned_sales_rep}
                            </div>
                          )}
                          <div className="flex items-center justify-between pt-1 border-t border-neutral-100 text-[10px]">
                            <Link href={`/dashboard/leads/${lead.id}`} className="text-[#FF6A00] font-bold">
                              Open Profile →
                            </Link>
                          </div>
                        </div>
                      ))}
                      {colLeads.length === 0 && (
                        <div className="py-8 text-center text-[11px] text-neutral-400 italic">
                          No leads in this stage
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* VIEW 3: DATA TABLE */}
          {viewMode === 'table' && (
            <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F5F7] border-b border-[#E5E7EB] text-[#71717A] uppercase font-bold text-[10px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Lead Name</th>
                      <th className="py-3 px-4">Phone Number</th>
                      <th className="py-3 px-4">Score & Temp</th>
                      <th className="py-3 px-4">Pipeline Status</th>
                      <th className="py-3 px-4">Assigned Salesperson</th>
                      <th className="py-3 px-4">Campaign</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {leads.map((lead) => {
                      const score = getScore(lead);
                      const temp = (lead.lead_temperature || lead.qualification_status || '').toUpperCase();

                      return (
                        <tr key={lead.id} className="hover:bg-[#F4F5F7] transition-colors">
                          <td className="py-3 px-4">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              className="font-bold text-[#121214] hover:text-[#FF6A00]"
                            >
                              {lead.full_name}
                            </Link>
                            {lead.company && <div className="text-[10px] text-neutral-400">{lead.company}</div>}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#52525B]">{lead.phone_e164}</td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-[#121214]">{score} pts</span>
                            <span className="text-[10px] font-bold ml-2 px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                              {temp || 'UNQUALIFIED'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-800">
                              {lead.status || 'NEW'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#52525B]">
                            {lead.assigned_sales_rep || <span className="text-neutral-400 italic">Unassigned</span>}
                          </td>
                          <td className="py-3 px-4 text-[#71717A]">{lead.campaign_name || 'Direct'}</td>
                          <td className="py-3 px-4">
                            {lead.source === 'TEST' ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                                TEST
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-neutral-600">
                                {lead.source || 'DIRECT'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#F4F5F7] hover:bg-[#FFF7ED] text-[#FF6A00] font-bold text-xs transition-colors"
                            >
                              <span>View Lead</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Single Add Lead Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 top-0 right-0 bottom-0 left-0 z-[9999] bg-black/50 flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddModal(false);
          }}
        >
          <div
            className="bg-white rounded-3xl border border-[#E5E7EB] p-6 max-w-md w-full shadow-2xl animate-in fade-in zoom-in-95 duration-150 relative z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#121214]">Add New Lead to Pipeline</h3>
              <button onClick={() => setShowAddModal(false)} className="text-neutral-400 hover:text-neutral-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddLead} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Karan Malhotra"
                  value={newLeadName}
                  onChange={(e) => setNewLeadName(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214] focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">Phone Number (E.164 +91) *</label>
                <IndiaPhoneInput
                  value={newLeadPhone}
                  onChange={setNewLeadPhone}
                  placeholder="98100 00005"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">Email Address (Optional)</label>
                <input
                  type="email"
                  placeholder="karan@example.com"
                  value={newLeadEmail}
                  onChange={(e) => setNewLeadEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214] focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-xs font-semibold text-[#121214]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingLead}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {addingLead ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>Save Lead</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Customer Call Modal */}
      <SingleCustomerCallModal
        isOpen={showSingleCallModal}
        onClose={() => setShowSingleCallModal(false)}
        onSuccess={fetchLeads}
      />

      {/* Lead Scoring Configuration Modal */}
      <LeadScoringConfigModal
        isOpen={showScoringModal}
        onClose={() => setShowScoringModal(false)}
        onSaved={fetchLeads}
      />
    </div>
  );
}
