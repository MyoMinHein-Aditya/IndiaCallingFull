'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Users2,
  Search,
  Plus,
  RotateCw,
  RefreshCw,
  PhoneCall,
  ChevronRight,
  Flame,
  Zap,
  Snowflake,
  CircleDot,
  Sparkles,
  ArrowRight,
  Building2,
  User,
  LayoutGrid,
  Kanban,
  Table as TableIcon,
  SlidersHorizontal,
  IndianRupee,
  MapPin,
  Check,
  X,
  BarChart3,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FormField,
  IndiaPhoneInput,
  Input,
  Modal,
  ModalFooter,
  PageHeader,
  Select,
  LeadCardSkeleton,
  TableSkeleton,
  KanbanSkeleton,
  useToast,
} from '@/components/ui';
import { LeadScoringConfigModal } from '@/components/leads/LeadScoringConfigModal';
import { SingleCustomerCallModal } from '@/components/calling/SingleCustomerCallModal';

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

const TEMP_COLUMNS = [
  {
    key: 'HOT',
    label: 'HOT Leads',
    icon: Flame,
    badgeVariant: 'orange' as const,
    accent: 'border-[#FED7AA] bg-[#FFF7ED]/40',
    iconColor: 'text-[#EA580C]',
  },
  {
    key: 'WARM',
    label: 'WARM Leads',
    icon: Zap,
    badgeVariant: 'warning' as const,
    accent: 'border-[#FDE68A] bg-[#FFFBEB]/40',
    iconColor: 'text-[#D97706]',
  },
  {
    key: 'COLD',
    label: 'COLD Leads',
    icon: Snowflake,
    badgeVariant: 'info' as const,
    accent: 'border-[#BFDBFE] bg-[#EFF6FF]/40',
    iconColor: 'text-[#2563EB]',
  },
  {
    key: 'UNQUALIFIED',
    label: 'UNQUALIFIED',
    icon: CircleDot,
    badgeVariant: 'neutral' as const,
    accent: 'border-[#E4E4E7] bg-[#F4F4F5]/50',
    iconColor: 'text-[#71717A]',
  },
] as const;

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
  const [temperatureFilter, setTemperatureFilter] = useState<
    'ALL' | 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED'
  >('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'kanban' | 'table'>('cards');

  // Bulk selection state for table view
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState('CONTACTED');
  const [bulkUpdating, setBulkUpdating] = useState(false);

  // Salespeople (preserved)
  const [salespeople, setSalespeople] = useState<
    Array<{ id: string; name: string; phone_e164: string }>
  >([]);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSingleCallModal, setShowSingleCallModal] = useState(false);
  const [callDefaultLead, setCallDefaultLead] = useState<{
    name: string;
    phone: string;
  }>({ name: '', phone: '' });
  const [showScoringModal, setShowScoringModal] = useState(false);
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [addingLead, setAddingLead] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  const fetchLeads = useCallback(
    async (overrideSearch?: string) => {
      try {
        setLoading(true);
        setError(null);

        const q = overrideSearch !== undefined ? overrideSearch : searchQuery;
        let url = `/api/leads?limit=100`;
        if (q.trim()) {
          url += `&search=${encodeURIComponent(q.trim())}`;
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
        setSelectedIds([]);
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
    },
    [pipelineStatusFilter, temperatureFilter, searchQuery]
  );

  useEffect(() => {
    fetch('/api/salespeople?active=true')
      .then((r) => (r.ok ? r.json() : { salespeople: [] }))
      .then((d) => setSalespeople(d.salespeople || []))
      .catch(() => {});
    void salespeople;
  }, []);

  // Debounced instant search + filter updates
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLeads();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchLeads]);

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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLeads();
  };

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

  const handleBulkStatusUpdate = async () => {
    if (selectedIds.length === 0) return;
    try {
      setBulkUpdating(true);
      let updated = 0;
      for (const id of selectedIds) {
        const res = await fetch(`/api/leads/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: bulkStatus }),
        });
        if (res.ok) updated++;
      }
      toast.success(`Updated ${updated} lead(s) to ${bulkStatus}`);
      setSelectedIds([]);
      await fetchLeads();
    } catch (err: any) {
      toast.error(err.message || 'Bulk update failed');
    } finally {
      setBulkUpdating(false);
    }
  };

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
      if (!res.ok)
        throw new Error(data.message || data.error || 'Failed to add lead');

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

  const getSignals = (lead: LeadItem) => {
    const aiSignals = lead.ai_analysis?.signals;
    const temp = (
      lead.lead_temperature ||
      lead.qualification_status ||
      ''
    ).toUpperCase();
    const isHot = temp === 'HOT';
    const isWarm = temp === 'WARM';

    return {
      budgetConfirmed:
        aiSignals?.budget_confirmed ??
        (isHot || isWarm || Boolean(lead.ai_analysis?.budget)),
      decisionMaker: aiSignals?.decision_maker ?? isHot,
      callbackRequested:
        aiSignals?.callback_requested ??
        (isHot || (lead.status || '').toLowerCase().includes('callback')),
      durationGt120s:
        aiSignals?.duration_gt_120s ?? (isHot || (lead.call_attempts || 0) > 0),
      positiveSentiment: aiSignals?.positive_sentiment ?? (isHot || isWarm),
      negativeSentiment:
        aiSignals?.negative_sentiment ??
        (lead.lead_temperature || '').toUpperCase() === 'COLD',
    };
  };

  const getScore = (lead: LeadItem): number => {
    if (typeof lead.score === 'number' && !isNaN(lead.score)) return lead.score;
    return 0;
  };

  const getNormalizedTemp = (
    lead: LeadItem
  ): 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED' => {
    const raw = (
      lead.lead_temperature ||
      lead.qualification_status ||
      ''
    ).toUpperCase();
    if (raw === 'HOT') return 'HOT';
    if (raw === 'WARM') return 'WARM';
    if (raw === 'COLD') return 'COLD';
    return 'UNQUALIFIED';
  };

  const renderTempBadge = (temp: 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED') => {
    switch (temp) {
      case 'HOT':
        return (
          <Badge variant="orange" icon={<Flame className="w-3 h-3" />}>
            Hot
          </Badge>
        );
      case 'WARM':
        return (
          <Badge variant="warning" icon={<Zap className="w-3 h-3" />}>
            Warm
          </Badge>
        );
      case 'COLD':
        return (
          <Badge variant="info" icon={<Snowflake className="w-3 h-3" />}>
            Cold
          </Badge>
        );
      default:
        return (
          <Badge variant="neutral" icon={<CircleDot className="w-3 h-3" />}>
            Unqualified
          </Badge>
        );
    }
  };

  const openCallForLead = (lead?: LeadItem) => {
    setCallDefaultLead({
      name: lead?.full_name || '',
      phone: lead?.phone_e164 || '',
    });
    setShowSingleCallModal(true);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === leads.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(leads.map((l) => l.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Qualified Leads Pipeline"
        subtitle="All scored contacts sorted automatically into qualification buckets."
        badge={
          <Badge variant="neutral" icon={<Users2 className="w-3 h-3" />}>
            {totalLeads} Total
          </Badge>
        }
        actions={
          <>
            <Link href="/dashboard/leads/analysis">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<BarChart3 className="w-3.5 h-3.5 text-[#EA580C]" />}
              >
                AI Analysis
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowScoringModal(true)}
              leftIcon={<SlidersHorizontal className="w-3.5 h-3.5 text-[#EA580C]" />}
            >
              Scoring Rules
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchLeads()}
              disabled={loading}
              leftIcon={
                <RotateCw
                  className={`w-3.5 h-3.5 ${
                    loading ? 'animate-spin text-[#EA580C]' : ''
                  }`}
                />
              }
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReconcileCalls}
              loading={reconciling}
              disabled={loading}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Reconcile Calls
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => openCallForLead()}
              leftIcon={<PhoneCall className="w-3.5 h-3.5 text-[#EA580C]" />}
            >
              Single Call
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAddModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Lead
            </Button>
          </>
        }
      />

      {/* Search, Pipeline Status & View Switcher Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <form onSubmit={handleSearchSubmit} className="w-full sm:w-64">
            <Input
              type="text"
              placeholder="Search name or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-3.5 h-3.5" />}
            />
          </form>

          <div className="w-full sm:w-48">
            <Select
              value={pipelineStatusFilter}
              onChange={(e) => setPipelineStatusFilter(e.target.value)}
            >
              <option value="ALL">All Pipeline Statuses</option>
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="QUALIFIED">Qualified</option>
              <option value="HANDOFF">Handoff</option>
              <option value="WON">Won / Closed</option>
              <option value="LOST">Lost</option>
            </Select>
          </div>
        </div>

        {/* View Selector */}
        <div className="flex items-center bg-[#F4F4F5] p-1 rounded-xl border border-[#E4E4E7] self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              viewMode === 'cards'
                ? 'bg-[#18181B] text-white shadow-xs'
                : 'text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Cards</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              viewMode === 'kanban'
                ? 'bg-[#18181B] text-white shadow-xs'
                : 'text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            <span>Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              viewMode === 'table'
                ? 'bg-[#18181B] text-white shadow-xs'
                : 'text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>Table</span>
          </button>
        </div>
      </div>

      {/* Qualification Temperature Filter Pills (Lucide icons, zero emojis) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setTemperatureFilter('ALL')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shrink-0 border ${
            temperatureFilter === 'ALL'
              ? 'bg-[#18181B] text-white border-[#18181B] shadow-xs'
              : 'bg-white border-[#E4E4E7] text-[#71717A] hover:text-[#18181B]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>All Leads</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
              temperatureFilter === 'ALL'
                ? 'bg-[#27272A] text-white'
                : 'bg-[#F4F4F5] text-[#18181B]'
            }`}
          >
            {counts.all_count}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTemperatureFilter('HOT')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shrink-0 border ${
            temperatureFilter === 'HOT'
              ? 'bg-[#EA580C] text-white border-[#EA580C] shadow-xs'
              : 'bg-white border-[#E4E4E7] text-[#71717A] hover:border-[#FED7AA] hover:text-[#C2410C]'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>Hot</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
              temperatureFilter === 'HOT'
                ? 'bg-[#C2410C] text-white'
                : 'bg-[#FFF7ED] text-[#C2410C]'
            }`}
          >
            {counts.hot_count}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTemperatureFilter('WARM')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shrink-0 border ${
            temperatureFilter === 'WARM'
              ? 'bg-[#D97706] text-white border-[#D97706] shadow-xs'
              : 'bg-white border-[#E4E4E7] text-[#71717A] hover:border-[#FDE68A] hover:text-[#B45309]'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Warm</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
              temperatureFilter === 'WARM'
                ? 'bg-[#B45309] text-white'
                : 'bg-[#FFFBEB] text-[#B45309]'
            }`}
          >
            {counts.warm_count}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTemperatureFilter('COLD')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shrink-0 border ${
            temperatureFilter === 'COLD'
              ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-xs'
              : 'bg-white border-[#E4E4E7] text-[#71717A] hover:border-[#BFDBFE] hover:text-[#1D4ED8]'
          }`}
        >
          <Snowflake className="w-3.5 h-3.5" />
          <span>Cold</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
              temperatureFilter === 'COLD'
                ? 'bg-[#1D4ED8] text-white'
                : 'bg-[#EFF6FF] text-[#1D4ED8]'
            }`}
          >
            {counts.cold_count}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTemperatureFilter('UNQUALIFIED')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shrink-0 border ${
            temperatureFilter === 'UNQUALIFIED'
              ? 'bg-[#27272A] text-white border-[#27272A] shadow-xs'
              : 'bg-white border-[#E4E4E7] text-[#71717A] hover:text-[#18181B]'
          }`}
        >
          <CircleDot className="w-3.5 h-3.5" />
          <span>Unqualified</span>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
              temperatureFilter === 'UNQUALIFIED'
                ? 'bg-[#18181B] text-white'
                : 'bg-[#F4F4F5] text-[#71717A]'
            }`}
          >
            {counts.unqualified_count}
          </span>
        </button>
      </div>

      {/* Bulk Actions Bar when rows selected */}
      {selectedIds.length > 0 && (
        <Card
          padding="sm"
          className="bg-[#18181B] border-[#27272A] text-white flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-xs font-medium">
            <span className="font-mono font-bold text-[#FED7AA]">
              {selectedIds.length}
            </span>{' '}
            lead(s) selected
          </div>
          <div className="flex items-center gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="h-8 px-2.5 text-xs rounded-lg bg-[#27272A] border border-[#3F3F46] text-white focus:outline-none"
            >
              <option value="NEW">Move to NEW</option>
              <option value="CONTACTED">Move to CONTACTED</option>
              <option value="QUALIFIED">Move to QUALIFIED</option>
              <option value="HANDOFF">Move to HANDOFF</option>
              <option value="WON">Move to WON</option>
              <option value="LOST">Move to LOST</option>
            </select>
            <Button
              variant="primary"
              size="sm"
              onClick={handleBulkStatusUpdate}
              loading={bulkUpdating}
            >
              Apply Status
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
              className="text-[#A1A1AA] hover:text-white hover:bg-[#27272A]"
            >
              Clear
            </Button>
          </div>
        </Card>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center justify-between">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => fetchLeads()}>
            Retry
          </Button>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        viewMode === 'table' ? (
          <TableSkeleton rows={8} cols={6} />
        ) : viewMode === 'kanban' ? (
          <KanbanSkeleton />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <LeadCardSkeleton key={i} />
            ))}
          </div>
        )
      ) : leads.length === 0 ? (
        <EmptyState
          icon={<Users2 className="w-5 h-5" />}
          title="No leads found in this bucket"
          description="Try clearing your search query or switching to All Leads to view contacts."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setPipelineStatusFilter('ALL');
                setTemperatureFilter('ALL');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <>
          {/* VIEW 1: CARDS GRID */}
          {viewMode === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {leads.map((lead) => {
                const signals = getSignals(lead);
                const score = getScore(lead);
                const initial = (lead.full_name || 'U').charAt(0).toUpperCase();
                const temp = getNormalizedTemp(lead);
                const isHot = temp === 'HOT';

                const projectVal =
                  lead.metadata?.project_name ||
                  (lead.ai_analysis as any)?.project_name;
                const budgetVal =
                  lead.metadata?.budget || (lead.ai_analysis as any)?.budget;
                const locationVal =
                  lead.location ||
                  lead.metadata?.location ||
                  (lead.ai_analysis as any)?.location;

                return (
                  <Card
                    key={lead.id}
                    padding="sm"
                    hoverable
                    className={`flex flex-col justify-between ${
                      isHot ? 'border-[#FED7AA] bg-[#FFF7ED]/20' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center font-semibold text-xs text-[#18181B] shrink-0">
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Link
                                href={`/dashboard/leads/${lead.id}`}
                                className="font-semibold text-xs text-[#18181B] hover:text-[#EA580C] transition-colors truncate"
                              >
                                {lead.full_name}
                              </Link>
                              {lead.source && (
                                <Badge variant={lead.source === 'TEST' ? 'info' : 'neutral'}>
                                  {lead.source}
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-[#71717A] mt-0.5">
                              {lead.maskedPhone || lead.phone_e164}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          <div className="text-[11px] font-bold font-mono text-[#18181B] bg-[#F4F4F5] px-2 py-0.5 rounded-lg border border-[#E4E4E7]">
                            {score} pts
                          </div>
                          <div>{renderTempBadge(temp)}</div>
                        </div>
                      </div>

                      {(projectVal || budgetVal || locationVal) && (
                        <div className="mt-3 flex items-center gap-1.5 flex-wrap text-[10px]">
                          {projectVal && (
                            <Badge variant="neutral" icon={<Building2 className="w-2.5 h-2.5" />}>
                              {projectVal}
                            </Badge>
                          )}
                          {budgetVal && (
                            <Badge variant="success" icon={<IndianRupee className="w-2.5 h-2.5" />}>
                              {budgetVal}
                            </Badge>
                          )}
                          {locationVal && (
                            <Badge variant="neutral" icon={<MapPin className="w-2.5 h-2.5" />}>
                              {locationVal}
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Signals Checklist */}
                      <div className="mt-3.5 pt-3 border-t border-[#E4E4E7] space-y-1.5 text-xs">
                        {signals.budgetConfirmed && (
                          <div className="flex items-center gap-2 text-[#18181B]">
                            <span className="w-4 h-4 rounded-full bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                            <span>Budget confirmed</span>
                          </div>
                        )}
                        {signals.decisionMaker && (
                          <div className="flex items-center gap-2 text-[#18181B]">
                            <span className="w-4 h-4 rounded-full bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                            <span>Decision maker</span>
                          </div>
                        )}
                        {signals.callbackRequested && (
                          <div className="flex items-center gap-2 text-[#18181B]">
                            <span className="w-4 h-4 rounded-full bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                            <span>Callback requested</span>
                          </div>
                        )}
                        {signals.durationGt120s && (
                          <div className="flex items-center gap-2 text-[#18181B]">
                            <span className="w-4 h-4 rounded-full bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                            <span>Call duration &gt; 120s</span>
                          </div>
                        )}
                        {signals.positiveSentiment && (
                          <div className="flex items-center gap-2 text-[#18181B]">
                            <span className="w-4 h-4 rounded-full bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                            <span>Positive sentiment</span>
                          </div>
                        )}
                        {signals.negativeSentiment && (
                          <div className="flex items-center gap-2 text-[#71717A]">
                            <span className="w-4 h-4 rounded-full bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                              <X className="w-2.5 h-2.5" />
                            </span>
                            <span>Negative sentiment</span>
                          </div>
                        )}
                        {!signals.budgetConfirmed &&
                          !signals.decisionMaker &&
                          !signals.callbackRequested &&
                          !signals.durationGt120s &&
                          !signals.positiveSentiment && (
                            <div className="text-[11px] text-[#71717A] italic py-1.5">
                              No positive qualification signals yet
                            </div>
                          )}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#E4E4E7] space-y-2.5">
                      <div className="text-[11px] text-[#71717A] flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <User className="w-3 h-3 shrink-0" />
                          {lead.assigned_sales_rep ? (
                            <span className="truncate">
                              Assigned to{' '}
                              <strong className="text-[#18181B]">
                                {lead.assigned_sales_rep}
                              </strong>
                            </span>
                          ) : (
                            <span>Unassigned</span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => openCallForLead(lead)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EA580C] hover:text-[#C2410C]"
                          title="1-click Call Dispatch"
                        >
                          <PhoneCall className="w-3 h-3" />
                          Call
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <Link
                          href={`/dashboard/leads/${lead.id}`}
                          className="text-xs font-semibold text-[#18181B] hover:text-[#EA580C] inline-flex items-center gap-1 transition-colors"
                        >
                          <span>View Lead</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>

                        <select
                          value={lead.status?.toLowerCase() || 'new'}
                          onChange={(e) =>
                            handleUpdateStatus(
                              lead.id,
                              e.target.value.toUpperCase()
                            )
                          }
                          className="text-[11px] font-medium px-2 py-1 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B] focus:outline-none focus:border-[#EA580C]"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="qualified">Qualified</option>
                          <option value="handoff">Handoff</option>
                          <option value="won">Won</option>
                          <option value="lost">Lost</option>
                        </select>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* VIEW 2: KANBAN BOARD (HOT, WARM, COLD, UNQUALIFIED) */}
          {viewMode === 'kanban' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
              {TEMP_COLUMNS.map((col) => {
                const Icon = col.icon;
                const colLeads = leads.filter(
                  (l) => getNormalizedTemp(l) === col.key
                );

                return (
                  <div
                    key={col.key}
                    className={`rounded-2xl border p-3.5 space-y-3 min-h-[420px] ${col.accent}`}
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#E4E4E7]">
                      <span className="text-xs font-semibold text-[#18181B] flex items-center gap-1.5">
                        <Icon className={`w-3.5 h-3.5 ${col.iconColor}`} />
                        <span>{col.label}</span>
                      </span>
                      <Badge variant={col.badgeVariant}>{colLeads.length}</Badge>
                    </div>

                    <div className="space-y-2.5">
                      {colLeads.map((lead) => (
                        <Card key={lead.id} padding="sm" hoverable className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              className="font-semibold text-xs text-[#18181B] hover:text-[#EA580C] line-clamp-1"
                            >
                              {lead.full_name}
                            </Link>
                            <span className="text-[10px] font-bold font-mono text-[#18181B] bg-[#F4F4F5] px-1.5 py-0.5 rounded-md border border-[#E4E4E7] shrink-0">
                              {getScore(lead)} pts
                            </span>
                          </div>

                          <div className="text-[11px] font-mono text-[#71717A]">
                            {lead.maskedPhone || lead.phone_e164}
                          </div>

                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <Badge variant="neutral">{lead.status || 'NEW'}</Badge>
                            {lead.assigned_sales_rep && (
                              <span className="text-[#71717A] truncate">
                                Rep: {lead.assigned_sales_rep}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-[#E4E4E7] text-[11px]">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              className="text-[#EA580C] hover:text-[#C2410C] font-semibold inline-flex items-center gap-1"
                            >
                              <span>Open</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => openCallForLead(lead)}
                              className="inline-flex items-center gap-1 text-[#18181B] hover:text-[#EA580C] font-medium"
                            >
                              <PhoneCall className="w-3 h-3 text-[#EA580C]" />
                              <span>Call</span>
                            </button>
                          </div>
                        </Card>
                      ))}
                      {colLeads.length === 0 && (
                        <div className="py-10 text-center text-[11px] text-[#71717A] italic">
                          No leads in this tier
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
            <div className="bg-white rounded-2xl border border-[#E4E4E7] overflow-hidden shadow-[0_1px_2px_rgba(24,24,27,0.04)]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFAFA] border-b border-[#E4E4E7] text-[#71717A] uppercase font-semibold text-[11px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4 w-10">
                        <input
                          type="checkbox"
                          checked={
                            leads.length > 0 &&
                            selectedIds.length === leads.length
                          }
                          onChange={toggleSelectAll}
                          aria-label="Select all leads"
                          className="rounded border-[#D4D4D8] text-[#EA580C] focus:ring-[#EA580C]"
                        />
                      </th>
                      <th className="py-3 px-4">Lead Name</th>
                      <th className="py-3 px-4">Phone Number</th>
                      <th className="py-3 px-4">Score &amp; Tier</th>
                      <th className="py-3 px-4">Pipeline Status</th>
                      <th className="py-3 px-4">Assigned Rep</th>
                      <th className="py-3 px-4">Campaign</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4E7]">
                    {leads.map((lead) => {
                      const score = getScore(lead);
                      const temp = getNormalizedTemp(lead);
                      const isSelected = selectedIds.includes(lead.id);

                      return (
                        <tr
                          key={lead.id}
                          className={`hover:bg-[#FAFAFA] transition-colors ${
                            isSelected ? 'bg-[#FFF7ED]/50' : ''
                          }`}
                        >
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectOne(lead.id)}
                              aria-label={`Select ${lead.full_name}`}
                              className="rounded border-[#D4D4D8] text-[#EA580C] focus:ring-[#EA580C]"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              className="font-semibold text-[#18181B] hover:text-[#EA580C]"
                            >
                              {lead.full_name}
                            </Link>
                            {lead.company && (
                              <div className="text-[11px] text-[#71717A]">
                                {lead.company}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[#71717A]">
                            {lead.maskedPhone || lead.phone_e164}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold font-mono text-[#18181B]">
                                {score} pts
                              </span>
                              {renderTempBadge(temp)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={(lead.status || 'NEW').toUpperCase()}
                              onChange={(e) =>
                                handleUpdateStatus(lead.id, e.target.value)
                              }
                              className="text-[11px] font-medium px-2 py-1 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#18181B] focus:outline-none focus:border-[#EA580C]"
                            >
                              <option value="NEW">NEW</option>
                              <option value="CONTACTED">CONTACTED</option>
                              <option value="QUALIFIED">QUALIFIED</option>
                              <option value="HANDOFF">HANDOFF</option>
                              <option value="WON">WON</option>
                              <option value="LOST">LOST</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-[#71717A]">
                            {lead.assigned_sales_rep || (
                              <span className="italic">Unassigned</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#71717A]">
                            {lead.campaign_name || 'Direct'}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openCallForLead(lead)}
                                title="Call Lead"
                                className="h-7 px-2"
                              >
                                <PhoneCall className="w-3 h-3 text-[#EA580C]" />
                              </Button>
                              <Link href={`/dashboard/leads/${lead.id}`}>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  rightIcon={<ChevronRight className="w-3 h-3" />}
                                  className="h-7 px-2.5 text-[11px]"
                                >
                                  View
                                </Button>
                              </Link>
                            </div>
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
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        size="md"
        title="Add New Lead to Pipeline"
        description="Create a contact record in your CRM pipeline."
      >
        <form onSubmit={handleAddLead} className="space-y-4">
          <FormField label="Full Name" required>
            <Input
              type="text"
              required
              placeholder="e.g. Karan Malhotra"
              value={newLeadName}
              onChange={(e) => setNewLeadName(e.target.value)}
            />
          </FormField>

          <FormField label="Phone Number (E.164 +91)" required>
            <IndiaPhoneInput
              value={newLeadPhone}
              onChange={setNewLeadPhone}
              placeholder="98100 00005"
              required
            />
          </FormField>

          <FormField label="Email Address (Optional)">
            <Input
              type="email"
              placeholder="karan@example.com"
              value={newLeadEmail}
              onChange={(e) => setNewLeadEmail(e.target.value)}
            />
          </FormField>

          <ModalFooter className="-mx-5 -mb-5 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={addingLead}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Save Lead
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <SingleCustomerCallModal
        isOpen={showSingleCallModal}
        onClose={() => setShowSingleCallModal(false)}
        onSuccess={() => fetchLeads()}
        defaultName={callDefaultLead.name}
        defaultPhone={callDefaultLead.phone}
      />

      <LeadScoringConfigModal
        isOpen={showScoringModal}
        onClose={() => setShowScoringModal(false)}
        onSaved={() => fetchLeads()}
      />
    </div>
  );
}
