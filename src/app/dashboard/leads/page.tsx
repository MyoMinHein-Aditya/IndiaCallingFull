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
  { key: 'HOT', label: 'Hot', icon: Flame, badgeVariant: 'orange' as const, iconColor: 'text-[#E65C00]' },
  { key: 'WARM', label: 'Warm', icon: Zap, badgeVariant: 'warning' as const, iconColor: 'text-[#B26A00]' },
  { key: 'COLD', label: 'Cold', icon: Snowflake, badgeVariant: 'info' as const, iconColor: 'text-[#2F5E8C]' },
  { key: 'UNQUALIFIED', label: 'Unqualified', icon: CircleDot, badgeVariant: 'neutral' as const, iconColor: 'text-[#6E6556]' },
] as const;

const TEMP_FILTERS: Array<{
  key: 'ALL' | 'HOT' | 'WARM' | 'COLD' | 'UNQUALIFIED';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  countKey: 'all_count' | 'hot_count' | 'warm_count' | 'cold_count' | 'unqualified_count';
}> = [
  { key: 'ALL', label: 'All leads', icon: Sparkles, countKey: 'all_count' },
  { key: 'HOT', label: 'Hot', icon: Flame, countKey: 'hot_count' },
  { key: 'WARM', label: 'Warm', icon: Zap, countKey: 'warm_count' },
  { key: 'COLD', label: 'Cold', icon: Snowflake, countKey: 'cold_count' },
  { key: 'UNQUALIFIED', label: 'Unqualified', icon: CircleDot, countKey: 'unqualified_count' },
];

const PIPELINE_STATUSES = [
  { value: 'NEW', label: 'New' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'QUALIFIED', label: 'Qualified' },
  { value: 'HANDOFF', label: 'Handoff' },
  { value: 'WON', label: 'Won' },
  { value: 'LOST', label: 'Lost' },
];

const SMALL_SELECT =
  'ic-select h-7 pl-2 pr-6 text-xs font-medium rounded-lg border border-[#E6DFD1] bg-[#FFFDF8] text-[#17150F] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]';
const LINK_BTN_OUTLINE =
  'inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-medium rounded-[10px] bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] hover:bg-[#F5F1E8] hover:border-[#D6CCB9] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8]';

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

  // Only show signals the AI analysis actually reported. Nothing is inferred from
  // the temperature label, so a card never claims something the call didn't establish.
  const getSignals = (lead: LeadItem) => {
    const aiSignals = lead.ai_analysis?.signals;
    return {
      budgetConfirmed: Boolean(aiSignals?.budget_confirmed ?? lead.ai_analysis?.budget),
      decisionMaker: Boolean(aiSignals?.decision_maker),
      callbackRequested: Boolean(
        aiSignals?.callback_requested ?? (lead.status || '').toLowerCase().includes('callback')
      ),
      durationGt120s: Boolean(aiSignals?.duration_gt_120s),
      positiveSentiment: Boolean(aiSignals?.positive_sentiment),
      negativeSentiment: Boolean(aiSignals?.negative_sentiment),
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

  const hasFilters =
    Boolean(searchQuery) || pipelineStatusFilter !== 'ALL' || temperatureFilter !== 'ALL';

  const signalRows = (lead: LeadItem) => {
    const signals = getSignals(lead);
    return [
      { on: signals.budgetConfirmed, label: 'Budget confirmed', negative: false },
      { on: signals.decisionMaker, label: 'Decision maker', negative: false },
      { on: signals.callbackRequested, label: 'Callback requested', negative: false },
      { on: signals.durationGt120s, label: 'Spoke for over 2 minutes', negative: false },
      { on: signals.positiveSentiment, label: 'Positive sentiment', negative: false },
      { on: signals.negativeSentiment, label: 'Negative sentiment', negative: true },
    ].filter((r) => r.on);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Leads"
        subtitle="Every contact, scored after each call and sorted into hot, warm and cold."
        badge={
          <Badge variant="neutral" className="tabular-nums">
            {totalLeads.toLocaleString('en-IN')} {totalLeads === 1 ? 'lead' : 'leads'}
          </Badge>
        }
        actions={
          <>
            <Link href="/dashboard/leads/analysis" className={LINK_BTN_OUTLINE}>
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              AI analysis
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowScoringModal(true)}
              leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Scoring rules
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => openCallForLead()}
              leftIcon={<PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Call a number
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAddModal(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Add lead
            </Button>
          </>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <form onSubmit={handleSearchSubmit} className="w-full sm:w-72" role="search">
            <label htmlFor="lead-search" className="sr-only">
              Search leads
            </label>
            <Input
              id="lead-search"
              type="search"
              placeholder="Search name or phone"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-3.5 h-3.5" aria-hidden="true" />}
            />
          </form>

          <div className="w-full sm:w-48">
            <label htmlFor="lead-pipeline" className="sr-only">
              Pipeline status
            </label>
            <Select
              id="lead-pipeline"
              value={pipelineStatusFilter}
              onChange={(e) => setPipelineStatusFilter(e.target.value)}
            >
              <option value="ALL">All pipeline stages</option>
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="QUALIFIED">Qualified</option>
              <option value="HANDOFF">Handoff</option>
              <option value="WON">Won</option>
              <option value="LOST">Lost</option>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start lg:self-auto">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReconcileCalls}
            loading={reconciling}
            disabled={loading}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
            title="Pull outcomes from recent calls into lead records"
          >
            Reconcile calls
          </Button>
          <button
            type="button"
            onClick={() => fetchLeads()}
            disabled={loading}
            aria-label="Refresh leads"
            title="Refresh"
            className="h-8 w-8 inline-flex items-center justify-center rounded-[10px] text-[#6E6556] hover:text-[#17150F] hover:bg-[#EDE6D8]/60 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
          >
            <RotateCw
              className={`w-3.5 h-3.5 ${loading ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>

          <div
            className="flex items-center bg-[#FFFDF8] p-0.5 rounded-[10px] border border-[#E6DFD1]"
            role="group"
            aria-label="Layout"
          >
            {(
              [
                { id: 'cards', label: 'Cards', icon: LayoutGrid },
                { id: 'kanban', label: 'Board', icon: Kanban },
                { id: 'table', label: 'Table', icon: TableIcon },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewMode(v.id)}
                aria-pressed={viewMode === v.id}
                className={`flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                  viewMode === v.id ? 'bg-[#17150F] text-[#FFFDF8]' : 'text-[#6E6556] hover:text-[#17150F]'
                }`}
              >
                <v.icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{v.label}</span>
                <span className="sr-only sm:hidden">{v.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Temperature filter */}
      <div
        className="flex items-center gap-1 overflow-x-auto pb-1 -mb-1 border-b border-[#E6DFD1]"
        role="group"
        aria-label="Filter by lead temperature"
      >
        {TEMP_FILTERS.map((f) => {
          const active = temperatureFilter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setTemperatureFilter(f.key)}
              aria-pressed={active}
              className={`relative shrink-0 inline-flex items-center gap-2 px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E65C00] rounded-t-lg ${
                active ? 'text-[#17150F] font-medium' : 'text-[#6E6556] hover:text-[#17150F]'
              }`}
            >
              <f.icon
                className={`w-3.5 h-3.5 ${active ? 'text-[#E65C00]' : 'text-[#A3998A]'}`}
                aria-hidden="true"
              />
              {f.label}
              <span className="text-xs tabular-nums text-[#A3998A]">{counts[f.countKey]}</span>
              {active && (
                <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-[#17150F]" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Bulk actions */}
      {selectedIds.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[#17150F] text-[#FFFDF8] shadow-[0_12px_32px_-12px_rgba(23,21,15,0.45)]"
        >
          <p className="text-sm">
            <span className="tabular-nums font-medium">{selectedIds.length}</span>{' '}
            {selectedIds.length === 1 ? 'lead' : 'leads'} selected
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="bulk-status" className="sr-only">
              Move selected leads to
            </label>
            <select
              id="bulk-status"
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              className="ic-select h-8 pl-2.5 pr-7 text-xs rounded-lg bg-[#26231E] border border-[#3E3830] text-[#FFFDF8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
            >
              {PIPELINE_STATUSES.map((st) => (
                <option key={st.value} value={st.value}>
                  Move to {st.label.toLowerCase()}
                </option>
              ))}
            </select>
            <Button variant="accent" size="sm" onClick={handleBulkStatusUpdate} loading={bulkUpdating}>
              Apply
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
              className="text-[#D6CCB9] hover:text-[#FFFDF8] hover:bg-[#26231E]"
            >
              Clear selection
            </Button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span>We couldn&apos;t load leads. {error}.</span>
          <Button variant="outline" size="sm" onClick={() => fetchLeads()}>
            Try again
          </Button>
        </div>
      )}

      {/* Main content */}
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
        hasFilters ? (
          <EmptyState
            icon={<Users2 className="w-5 h-5" aria-hidden="true" />}
            title="No leads match these filters"
            description="Clear the search or pick another temperature to see more contacts."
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
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Users2 className="w-5 h-5" aria-hidden="true" />}
            title="No leads yet"
            description="Add a contact you have consent to call, or import a list into a campaign. Leads are scored automatically after each call."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowAddModal(true)}
                leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Add lead
              </Button>
            }
          />
        )
      ) : (
        <>
          {/* Cards */}
          {viewMode === 'cards' && (
            <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {leads.map((lead) => {
                const signals = signalRows(lead);
                const score = getScore(lead);
                const initial = (lead.full_name || 'U').charAt(0).toUpperCase();
                const temp = getNormalizedTemp(lead);

                const projectVal =
                  lead.metadata?.project_name || (lead.ai_analysis as any)?.project_name;
                const budgetVal = lead.metadata?.budget || (lead.ai_analysis as any)?.budget;
                const locationVal =
                  lead.location || lead.metadata?.location || (lead.ai_analysis as any)?.location;

                return (
                  <li key={lead.id}>
                    <Card padding="md" hoverable className="h-full flex flex-col gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-9 h-9 rounded-full bg-[#F5F1E8] border border-[#E6DFD1] flex items-center justify-center text-sm text-[#17150F] shrink-0"
                            aria-hidden="true"
                          >
                            {initial}
                          </span>
                          <div className="min-w-0">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              className="block text-sm font-semibold text-[#17150F] hover:text-[#E65C00] transition-colors truncate focus-visible:outline-none focus-visible:underline"
                            >
                              {lead.full_name}
                            </Link>
                            <div className="text-xs text-[#6E6556] tabular-nums">
                              {lead.maskedPhone || lead.phone_e164}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-display text-2xl leading-none text-[#17150F] tabular-nums">
                            {score}
                          </div>
                          <div className="text-[11px] text-[#A3998A] mt-0.5">score</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {renderTempBadge(temp)}
                        {lead.source && (
                          <Badge variant={lead.source === 'TEST' ? 'info' : 'neutral'}>
                            {lead.source === 'TEST' ? 'Test' : lead.source}
                          </Badge>
                        )}
                        {projectVal && (
                          <Badge variant="neutral" icon={<Building2 className="w-2.5 h-2.5" aria-hidden="true" />}>
                            {projectVal}
                          </Badge>
                        )}
                        {budgetVal && (
                          <Badge variant="neutral" icon={<IndianRupee className="w-2.5 h-2.5" aria-hidden="true" />}>
                            {budgetVal}
                          </Badge>
                        )}
                        {locationVal && (
                          <Badge variant="neutral" icon={<MapPin className="w-2.5 h-2.5" aria-hidden="true" />}>
                            {locationVal}
                          </Badge>
                        )}
                      </div>

                      <ul className="space-y-1.5 text-sm" aria-label="Qualification signals">
                        {signals.length === 0 ? (
                          <li className="text-xs text-[#A3998A]">No signals from calls yet</li>
                        ) : (
                          signals.map((sig) => (
                            <li
                              key={sig.label}
                              className={`flex items-center gap-2 ${sig.negative ? 'text-[#6E6556]' : 'text-[#17150F]'}`}
                            >
                              {sig.negative ? (
                                <X className="w-3.5 h-3.5 text-[#C62828] shrink-0" aria-hidden="true" />
                              ) : (
                                <Check className="w-3.5 h-3.5 text-[#138A4B] shrink-0" aria-hidden="true" />
                              )}
                              {sig.label}
                            </li>
                          ))
                        )}
                      </ul>

                      <div className="mt-auto pt-3 border-t border-[#EDE6D8] space-y-3">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#6E6556]">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <User className="w-3 h-3 shrink-0" aria-hidden="true" />
                            {lead.assigned_sales_rep ? (
                              <span className="truncate text-[#17150F]">{lead.assigned_sales_rep}</span>
                            ) : (
                              <span>Unassigned</span>
                            )}
                          </span>
                          <label className="sr-only" htmlFor={`status-${lead.id}`}>
                            Pipeline stage for {lead.full_name}
                          </label>
                          <select
                            id={`status-${lead.id}`}
                            value={lead.status?.toLowerCase() || 'new'}
                            onChange={(e) => handleUpdateStatus(lead.id, e.target.value.toUpperCase())}
                            className={SMALL_SELECT}
                          >
                            {PIPELINE_STATUSES.map((st) => (
                              <option key={st.value} value={st.value.toLowerCase()}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/dashboard/leads/${lead.id}`}
                            className="text-xs font-medium text-[#17150F] hover:text-[#E65C00] inline-flex items-center gap-1 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                          >
                            View lead
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openCallForLead(lead)}
                            leftIcon={<PhoneCall className="w-3 h-3" aria-hidden="true" />}
                            className="h-7 px-2.5"
                            aria-label={`Call ${lead.full_name}`}
                          >
                            Call
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Board */}
          {viewMode === 'kanban' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
              {TEMP_COLUMNS.map((col) => {
                const Icon = col.icon;
                const colLeads = leads.filter((l) => getNormalizedTemp(l) === col.key);

                return (
                  <section
                    key={col.key}
                    aria-label={`${col.label} leads`}
                    className="rounded-2xl border border-[#E6DFD1] bg-[#FAF7F0] p-3 space-y-3 min-h-[420px]"
                  >
                    <header className="flex items-center justify-between px-1 pb-2 border-b border-[#E6DFD1]">
                      <h3 className="text-sm font-semibold text-[#17150F] flex items-center gap-1.5">
                        <Icon className={`w-3.5 h-3.5 ${col.iconColor}`} aria-hidden="true" />
                        {col.label}
                      </h3>
                      <span className="text-xs tabular-nums text-[#6E6556]">{colLeads.length}</span>
                    </header>

                    <ul className="space-y-2.5">
                      {colLeads.map((lead) => (
                        <li key={lead.id}>
                          <Card padding="sm" className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                href={`/dashboard/leads/${lead.id}`}
                                className="text-sm font-medium text-[#17150F] hover:text-[#E65C00] line-clamp-1 focus-visible:outline-none focus-visible:underline"
                              >
                                {lead.full_name}
                              </Link>
                              <span className="text-sm tabular-nums text-[#17150F] shrink-0">
                                {getScore(lead)}
                              </span>
                            </div>
                            <div className="text-xs text-[#6E6556] tabular-nums">
                              {lead.maskedPhone || lead.phone_e164}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <Badge variant="neutral">
                                {PIPELINE_STATUSES.find((p) => p.value === (lead.status || 'NEW').toUpperCase())?.label ||
                                  lead.status ||
                                  'New'}
                              </Badge>
                              {lead.assigned_sales_rep && (
                                <span className="text-xs text-[#6E6556] truncate">{lead.assigned_sales_rep}</span>
                              )}
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-[#EDE6D8] text-xs">
                              <Link
                                href={`/dashboard/leads/${lead.id}`}
                                className="text-[#17150F] hover:text-[#E65C00] font-medium inline-flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                              >
                                Open
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => openCallForLead(lead)}
                                aria-label={`Call ${lead.full_name}`}
                                className="inline-flex items-center gap-1 text-[#6E6556] hover:text-[#E65C00] font-medium rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                              >
                                <PhoneCall className="w-3 h-3" aria-hidden="true" />
                                Call
                              </button>
                            </div>
                          </Card>
                        </li>
                      ))}
                      {colLeads.length === 0 && (
                        <li className="py-10 text-center text-xs text-[#A3998A]">No {col.label.toLowerCase()} leads</li>
                      )}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}

          {/* Table */}
          {viewMode === 'table' && (
            <div className="bg-[#FFFDF8] rounded-2xl border border-[#E6DFD1] overflow-hidden">
              <div className="overflow-auto max-h-[calc(100vh-300px)] min-h-[320px]" role="region" aria-label="Leads table" tabIndex={0}>
                <table className="w-full min-w-[920px] text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-[#FAF7F0] shadow-[inset_0_-1px_0_#E6DFD1] text-xs text-[#6E6556]">
                    <tr>
                      <th scope="col" className="py-3 pl-5 pr-3 w-10">
                        <input
                          type="checkbox"
                          checked={leads.length > 0 && selectedIds.length === leads.length}
                          onChange={toggleSelectAll}
                          aria-label="Select all leads"
                          className="rounded border-[#D6CCB9] text-[#E65C00] focus:ring-[#E65C00]"
                        />
                      </th>
                      <th scope="col" className="py-3 px-3 font-medium">Lead</th>
                      <th scope="col" className="py-3 px-3 font-medium">Phone</th>
                      <th scope="col" className="py-3 px-3 font-medium">Score</th>
                      <th scope="col" className="py-3 px-3 font-medium">Stage</th>
                      <th scope="col" className="py-3 px-3 font-medium">Owner</th>
                      <th scope="col" className="py-3 px-3 font-medium">Campaign</th>
                      <th scope="col" className="py-3 pl-3 pr-5 font-medium text-right">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE6D8]">
                    {leads.map((lead) => {
                      const score = getScore(lead);
                      const temp = getNormalizedTemp(lead);
                      const isSelected = selectedIds.includes(lead.id);

                      return (
                        <tr
                          key={lead.id}
                          className={`transition-colors ${isSelected ? 'bg-[#FFF4E8]/50' : 'hover:bg-[#FAF7F0]'}`}
                        >
                          <td className="py-3 pl-5 pr-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectOne(lead.id)}
                              aria-label={`Select ${lead.full_name}`}
                              className="rounded border-[#D6CCB9] text-[#E65C00] focus:ring-[#E65C00]"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              className="font-medium text-[#17150F] hover:text-[#E65C00] focus-visible:outline-none focus-visible:underline"
                            >
                              {lead.full_name}
                            </Link>
                            {lead.company && <div className="text-xs text-[#6E6556]">{lead.company}</div>}
                          </td>
                          <td className="py-3 px-3 text-[#6E6556] tabular-nums whitespace-nowrap">
                            {lead.maskedPhone || lead.phone_e164}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums font-medium text-[#17150F] w-7">{score}</span>
                              {renderTempBadge(temp)}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <label className="sr-only" htmlFor={`tstatus-${lead.id}`}>
                              Pipeline stage for {lead.full_name}
                            </label>
                            <select
                              id={`tstatus-${lead.id}`}
                              value={(lead.status || 'NEW').toUpperCase()}
                              onChange={(e) => handleUpdateStatus(lead.id, e.target.value)}
                              className={SMALL_SELECT}
                            >
                              {PIPELINE_STATUSES.map((st) => (
                                <option key={st.value} value={st.value}>
                                  {st.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3 text-[#6E6556]">
                            {lead.assigned_sales_rep || <span className="text-[#A3998A]">Unassigned</span>}
                          </td>
                          <td className="py-3 px-3 text-[#6E6556]">{lead.campaign_name || 'Direct'}</td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openCallForLead(lead)}
                                title="Call lead"
                                aria-label={`Call ${lead.full_name}`}
                                className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#E6DFD1] bg-[#FFFDF8] text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                              >
                                <PhoneCall className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <Link
                                href={`/dashboard/leads/${lead.id}`}
                                className="h-7 px-2.5 inline-flex items-center gap-1 rounded-lg border border-[#E6DFD1] bg-[#FFFDF8] text-xs font-medium text-[#17150F] hover:bg-[#F5F1E8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                              >
                                View
                                <ChevronRight className="w-3 h-3" aria-hidden="true" />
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

      {/* Add lead */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        size="md"
        title="Add a lead"
        description="Only add people who have agreed to be contacted."
      >
        <form onSubmit={handleAddLead} className="space-y-4">
          <FormField label="Full name" htmlFor="new-lead-name" required>
            <Input
              id="new-lead-name"
              type="text"
              required
              placeholder="For example, Karan Malhotra"
              value={newLeadName}
              onChange={(e) => setNewLeadName(e.target.value)}
            />
          </FormField>

          <FormField label="Mobile number" required hint="Indian mobile number, saved in +91 format.">
            <IndiaPhoneInput
              value={newLeadPhone}
              onChange={setNewLeadPhone}
              placeholder="98100 00005"
              required
            />
          </FormField>

          <FormField label="Email (optional)" htmlFor="new-lead-email">
            <Input
              id="new-lead-email"
              type="email"
              placeholder="karan@example.com"
              value={newLeadEmail}
              onChange={(e) => setNewLeadEmail(e.target.value)}
            />
          </FormField>

          <ModalFooter className="-mx-5 -mb-5 mt-4">
            <Button variant="outline" size="sm" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={addingLead}
              leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Save lead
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
