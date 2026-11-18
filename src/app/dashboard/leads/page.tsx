'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users2,
  Plus,
  Upload,
  RotateCw,
  Search,
  Filter,
  PhoneCall,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  FileSpreadsheet,
  Flame,
  Sun,
  Snowflake,
  Sparkles,
  Calendar,
  Clock,
  ShieldCheck,
  ShieldAlert,
  FileText,
  ChevronRight,
  Edit2,
  MessageSquare,
  History,
  Check,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface Lead {
  id: string;
  full_name: string;
  phone_e164: string;
  maskedPhone: string;
  email: string | null;
  status: string;
  qualification_status: string;
  consent_status: string;
  source: string;
  campaign_id: string | null;
  campaign_name: string | null;
  dynamic_variables: Record<string, any>;
  notes: string | null;
  custom_message?: string | null;
  created_at: string;
  updated_at: string;
}

interface CampaignOption {
  id: string;
  name: string;
}

interface AgentOption {
  id: string;
  name: string;
  status: string;
}

interface LeadDetailData extends Lead {
  calls?: Array<{
    id: string;
    agent_id: string;
    agent_name?: string;
    direction: string;
    call_type: string;
    status: string;
    duration_seconds: number;
    billableAmountInr: number;
    recording_url?: string;
    summary?: string;
    qualification_status?: string;
    created_at: string;
  }>;
  appointments?: Array<{
    id: string;
    title: string;
    description?: string;
    start_time: string;
    end_time: string;
    status: string;
    meeting_link?: string;
    created_at: string;
  }>;
  notesList?: Array<{
    id: string;
    content: string;
    created_at: string;
    author_name?: string;
  }>;
  activities?: Array<{
    id: string;
    activity_type: string;
    description: string;
    created_at: string;
    author_name?: string;
    metadata?: Record<string, any>;
  }>;
}

export default function LeadsPage() {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [qualificationFilter, setQualificationFilter] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Dropdown options
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  // Drawer / View Lead Profile
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [leadDetail, setLeadDetail] = useState<LeadDetailData | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'profile' | 'notes' | 'calls' | 'appointments' | 'activities'>('profile');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [addingNote, setAddingNote] = useState(false);

  // Single Add Lead Form
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCampaignId, setNewCampaignId] = useState('');
  const [newQualification, setNewQualification] = useState('UNQUALIFIED');
  const [newConsentConfirmed, setNewConsentConfirmed] = useState(false);
  const [newSource, setNewSource] = useState('MANUAL');
  const [newNotes, setNewNotes] = useState('');
  const [savingLead, setSavingLead] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // CSV Import Form
  const [csvText, setCsvText] = useState(
    'fullName,phone,email,qualification,budget,city\nRajesh Sharma,9876543210,rajesh@example.com,HOT,75 Lakhs,Mumbai\nPriya Patel,9823456789,priya@example.com,WARM,1.2 Crore,Ahmedabad\nVikram Singh,9811223344,vikram@example.com,CALLBACK_REQUESTED,50 Lakhs,Delhi'
  );
  const [csvCampaignId, setCsvCampaignId] = useState('');
  const [csvConsentConfirmed, setCsvConsentConfirmed] = useState(false);
  const [csvSkipDuplicates, setCsvSkipDuplicates] = useState(true);
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvResultNotice, setCsvResultNotice] = useState<string | null>(null);
  const [csvErrorsList, setCsvErrorsList] = useState<Array<{ row: number; error: string; name?: string; phone?: string }>>([]);

  // Call Dispatch State
  const [dispatchingCall, setDispatchingCall] = useState(false);
  const [dispatchAgentId, setDispatchAgentId] = useState('');
  const [dispatchMessage, setDispatchMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load campaigns and agents
  useEffect(() => {
    async function loadMeta() {
      try {
        const [campRes, agentRes] = await Promise.all([
          fetch('/api/campaigns').then((r) => (r.ok ? r.json() : { campaigns: [] })),
          fetch('/api/agents').then((r) => (r.ok ? r.json() : { agents: [] })),
        ]);
        if (campRes.campaigns) setCampaigns(campRes.campaigns);
        if (agentRes.agents) {
          setAgents(agentRes.agents);
          if (agentRes.agents.length > 0) {
            setDispatchAgentId(agentRes.agents[0].id);
          }
        }
      } catch (e) {
        console.error('Failed to load metadata:', e);
      }
    }
    loadMeta();
  }, []);

  const fetchLeads = async () => {
    try {
      setLoading(true);
      setError(null);
      let url = '/api/leads?limit=100';
      if (statusFilter) url += `&status=${encodeURIComponent(statusFilter)}`;
      if (qualificationFilter) url += `&qualification=${encodeURIComponent(qualificationFilter)}`;
      if (campaignFilter) url += `&campaignId=${encodeURIComponent(campaignFilter)}`;
      if (searchQuery) url += `&search=${encodeURIComponent(searchQuery)}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load leads');
      const data = await res.json();
      setLeads(data.leads || []);
      setTotalLeads(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Error loading leads');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [statusFilter, qualificationFilter, campaignFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLeads();
  };

  // View full lead profile
  const handleOpenLeadDrawer = async (leadId: string) => {
    setSelectedLeadId(leadId);
    setDrawerTab('profile');
    setDispatchMessage(null);
    try {
      setLoadingDetail(true);
      const res = await fetch(`/api/leads/${leadId}`);
      if (!res.ok) throw new Error('Failed to load lead profile');
      const data = await res.json();
      setLeadDetail(data.lead);
    } catch (err: any) {
      toast.error(err.message || 'Could not load lead profile');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAddSingleLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim() || !newPhone.trim()) return;

    try {
      setSavingLead(true);
      setAddError(null);
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newFullName.trim(),
          phone: newPhone.trim(),
          email: newEmail.trim() || null,
          campaignId: newCampaignId || null,
          qualificationStatus: newQualification,
          confirmConsent: newConsentConfirmed,
          consentStatus: newConsentConfirmed ? 'CONSENT_GRANTED' : 'PENDING_CONSENT',
          source: newSource || 'MANUAL',
          notes: newNotes.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to add lead');
      }

      setAddModalOpen(false);
      setNewFullName('');
      setNewPhone('');
      setNewEmail('');
      setNewCampaignId('');
      setNewQualification('UNQUALIFIED');
      setNewConsentConfirmed(false);
      setNewNotes('');
      await fetchLeads();
    } catch (err: any) {
      setAddError(err.message || 'Error saving lead');
    } finally {
      setSavingLead(false);
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;

    try {
      setImportingCsv(true);
      setCsvResultNotice(null);
      setCsvErrorsList([]);

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csvContent: csvText,
          campaignId: csvCampaignId || null,
          confirmConsent: csvConsentConfirmed,
          skipDuplicates: csvSkipDuplicates,
          source: 'CSV_IMPORT',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to import CSV');
      }

      setCsvResultNotice(
        `Import completed: ${data.importedCount} imported, ${data.duplicateCount} duplicate(s) skipped/flagged, ${data.failedCount} error(s).`
      );

      if (data.errors && data.errors.length > 0) {
        setCsvErrorsList(data.errors);
      } else {
        setTimeout(() => {
          setCsvModalOpen(false);
        }, 1500);
      }

      await fetchLeads();
    } catch (err: any) {
      setCsvResultNotice(err.message || 'Error processing CSV');
    } finally {
      setImportingCsv(false);
    }
  };

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setLeads((prev) =>
          prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
        );
        if (leadDetail && leadDetail.id === leadId) {
          setLeadDetail({ ...leadDetail, status: newStatus });
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleQualificationChange = async (leadId: string, newQual: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qualificationStatus: newQual }),
      });
      if (res.ok) {
        setLeads((prev) =>
          prev.map((l) => (l.id === leadId ? { ...l, qualification_status: newQual } : l))
        );
        if (leadDetail && leadDetail.id === leadId) {
          setLeadDetail({ ...leadDetail, qualification_status: newQual });
          // refresh details for updated activities
          handleOpenLeadDrawer(leadId);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId || !newNoteContent.trim()) return;

    try {
      setAddingNote(true);
      const res = await fetch(`/api/leads/${selectedLeadId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newNoteContent.trim() }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to add note');
      }
      setNewNoteContent('');
      toast.success('Note added to lead file');
      await handleOpenLeadDrawer(selectedLeadId);
    } catch (err: any) {
      toast.error(err.message || 'Error adding note');
    } finally {
      setAddingNote(false);
    }
  };

  const handleDispatchCall = async () => {
    if (!selectedLeadId || !leadDetail) return;
    if (leadDetail.status === 'DNC') {
      toast.warning('Cannot initiate call: Lead is marked as Do Not Call (DNC).');
      return;
    }
    if (leadDetail.consent_status === 'REVOKED') {
      toast.warning('Cannot initiate call: Customer consent has been revoked.');
      return;
    }

    const agreed = await confirm({
      title: 'Dispatch Voice AI Call',
      message: `Initiate authorized autonomous AI call to ${leadDetail.full_name} (${leadDetail.maskedPhone})?`,
      confirmText: 'Dispatch AI Call',
      variant: 'primary',
    });
    if (!agreed) return;

    try {
      setDispatchingCall(true);
      setDispatchMessage(null);
      const res = await fetch(`/api/leads/${selectedLeadId}/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: dispatchAgentId || undefined }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to dispatch call');
      }

      toast.success(`Call dispatched to ${leadDetail.full_name}!`);
      setDispatchMessage({
        type: 'success',
        text: `Call successfully dispatched via agent "${data.agentName || 'AI Assistant'}". Execution ID: ${data.executionId}`,
      });

      await handleOpenLeadDrawer(selectedLeadId);
      await fetchLeads();
    } catch (err: any) {
      toast.error(err.message || 'Call dispatch failed');
      setDispatchMessage({
        type: 'error',
        text: err.message || 'Call dispatch failed',
      });
    } finally {
      setDispatchingCall(false);
    }
  };

  const handleDeleteLead = async (leadId: string, name: string) => {
    const agreed = await confirm({
      title: 'Delete Lead Contact',
      message: `Are you sure you want to delete lead "${name}"? This action cannot be undone.`,
      confirmText: 'Delete Contact',
      variant: 'danger',
    });
    if (!agreed) return;

    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success(`Lead "${name}" deleted`);
        setLeads((prev) => prev.filter((l) => l.id !== leadId));
        if (selectedLeadId === leadId) setSelectedLeadId(null);
      } else {
        toast.error('Failed to delete lead');
      }
    } catch (err: any) {
      toast.error('Error deleting lead');
      console.error(err);
    }
  };

  const getQualificationBadge = (qual: string) => {
    switch (qual) {
      case 'HOT':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <Flame className="w-3 h-3 text-rose-500" /> Hot
          </span>
        );
      case 'WARM':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Sun className="w-3 h-3 text-amber-500" /> Warm
          </span>
        );
      case 'COLD':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <Snowflake className="w-3 h-3 text-blue-400" /> Cold
          </span>
        );
      case 'CALLBACK_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <PhoneCall className="w-3 h-3 text-purple-400" /> Callback
          </span>
        );
      case 'APPOINTMENT_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Calendar className="w-3 h-3 text-emerald-400" /> Appt Requested
          </span>
        );
      case 'NOT_INTERESTED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-stone-100 text-stone-600 border border-[#EBE6DC]">
            Not Interested
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-stone-50 text-stone-500 border border-[#EBE6DC]">
            Unqualified
          </span>
        );
    }
  };

  const getConsentBadge = (consent: string) => {
    switch (consent) {
      case 'CONSENT_GRANTED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Granted
          </span>
        );
      case 'REVOKED':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] text-rose-400 font-medium">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> Revoked
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Pending
          </span>
        );
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF2E5] text-[#C2410C] border border-[#FFD8BF] mb-2.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
            <span>Admission, Counseling &amp; Enrollment</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2.5">
            <Users2 className="w-6 h-6 text-[#FF6A00]" />
            Admission &amp; Course Counseling
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Assigned student enrollment cadences, qualification statuses, and automated AI outreach.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/leads/analysis"
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#FAF7F2] text-stone-700 border border-[#EBE6DC] transition-all duration-150 active:scale-95 shadow-sm flex items-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
            AI Lead Insights
          </Link>
          <button
            onClick={() => setCsvModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#FAF7F2] text-stone-700 border border-[#EBE6DC] transition-all duration-150 active:scale-95 shadow-sm flex items-center gap-2"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            onClick={() => setAddModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm flex items-center gap-2 transition-all duration-150 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            + Add Student Enrollment
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="space-y-3 bg-white border border-[#EBE6DC] p-4 rounded-2xl shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Qualification Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            <span className="text-stone-500 font-semibold mr-1 text-[11px] uppercase tracking-wider">Filter:</span>
            {[
              { id: '', label: 'ALL' },
              { id: 'NEW', label: 'NEW' },
              { id: 'CONTACTED', label: 'CONTACTED' },
              { id: 'QUALIFIED', label: 'QUALIFIED' },
              { id: 'CLOSED', label: 'CLOSED' },
            ].map((q) => (
              <button
                key={q.id}
                onClick={() => setStatusFilter(q.id)}
                className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-all duration-150 active:scale-95 ${
                  statusFilter === q.id
                    ? 'bg-[#18181B] text-white shadow-sm'
                    : 'bg-[#FAF7F2] border border-[#EBE6DC] text-stone-600 hover:text-stone-900'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Search student enrollments by name, company, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-4 py-2 text-xs rounded-xl bg-[#FAF7F2] border border-[#E2DDD5] text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] w-72"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-[#18181B] text-white hover:bg-black transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Secondary filters: Status & Campaign */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EBE6DC] text-xs">
          <div className="flex items-center gap-2">
            <span className="text-stone-500">Qualification:</span>
            <select
              value={qualificationFilter}
              onChange={(e) => setQualificationFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E2DDD5] text-stone-700 focus:outline-none focus:border-[#FF6A00]"
            >
              <option value="">All Qualifications</option>
              <option value="HOT">🔥 Hot</option>
              <option value="WARM">☀️ Warm</option>
              <option value="COLD">❄️ Cold</option>
              <option value="CALLBACK_REQUESTED">📞 Callback</option>
              <option value="APPOINTMENT_REQUESTED">📅 Appt Requested</option>
              <option value="NOT_INTERESTED">Not Interested</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-stone-500">Campaign:</span>
            <select
              value={campaignFilter}
              onChange={(e) => setCampaignFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E2DDD5] text-stone-700 focus:outline-none focus:border-[#FF6A00] max-w-xs"
            >
              <option value="">All Campaigns</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {(statusFilter || qualificationFilter || campaignFilter || searchQuery) && (
            <button
              onClick={() => {
                setStatusFilter('');
                setQualificationFilter('');
                setCampaignFilter('');
                setSearchQuery('');
              }}
              className="text-[#FF6A00] hover:underline text-[11px] ml-auto font-semibold"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* Leads Table */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-sm text-stone-500">Loading verified enrollments...</p>
        </div>
      ) : leads.length === 0 ? (
        <div className="py-20 text-center border border-[#EBE6DC] rounded-3xl bg-white shadow-sm flex flex-col items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-[#FAF7F2] flex items-center justify-center mb-4">
            <Users2 className="w-8 h-8 text-stone-400" />
          </div>
          <h3 className="text-lg font-bold text-stone-900">No Student Enrollments Found</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-6">
            Add your first contact or connect your website inbound forms to initiate automated qualification
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => setAddModalOpen(true)}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm transition-all duration-150 active:scale-95"
            >
              + Add Student Enrollment
            </button>
            <button
              onClick={() => setCsvModalOpen(true)}
              className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-white hover:bg-[#FAF7F2] text-stone-700 border border-[#EBE6DC] shadow-sm transition-all duration-150 active:scale-95"
            >
              Import CSV
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-[#EBE6DC] rounded-2xl overflow-hidden bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF7F2] text-stone-600 border-b border-[#EBE6DC] uppercase font-bold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Lead Name</th>
                  <th className="py-3 px-4">Indian Phone (Masked)</th>
                  <th className="py-3 px-4">Qualification</th>
                  <th className="py-3 px-4">Calling Status</th>
                  <th className="py-3 px-4">Consent</th>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBE6DC]">
                {leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => handleOpenLeadDrawer(lead.id)}
                    className="hover:bg-[#FAF7F2] text-stone-700 transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span>{lead.full_name}</span>
                        {lead.notes && (
                          <span title="Has follow-up notes" className="text-stone-400">
                            <FileText className="w-3 h-3 text-[#FF6A00]" />
                          </span>
                        )}
                      </div>
                      {lead.email && <div className="text-[11px] text-stone-400 font-normal">{lead.email}</div>}
                    </td>
                    <td className="py-3 px-4 font-mono text-stone-700 whitespace-nowrap">
                      {lead.maskedPhone}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={lead.qualification_status || 'UNQUALIFIED'}
                        onChange={(e) => handleQualificationChange(lead.id, e.target.value)}
                        className="text-[10px] font-bold uppercase rounded-lg px-2 py-1 bg-[#FAF7F2] border border-[#E2DDD5] text-stone-800 focus:outline-none focus:border-[#FF6A00]"
                      >
                        <option value="UNQUALIFIED">Unqualified</option>
                        <option value="HOT">🔥 Hot</option>
                        <option value="WARM">☀️ Warm</option>
                        <option value="COLD">❄️ Cold</option>
                        <option value="CALLBACK_REQUESTED">📞 Callback</option>
                        <option value="APPOINTMENT_REQUESTED">📅 Appt Requested</option>
                        <option value="NOT_INTERESTED">Not Interested</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={lead.status}
                        onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                        className={`text-[10px] font-bold uppercase rounded-lg px-2 py-1 bg-[#FAF7F2] border border-[#E2DDD5] focus:outline-none ${
                          lead.status === 'QUALIFIED'
                            ? 'text-[#00B853] border-emerald-300 font-bold'
                            : lead.status === 'INTERESTED'
                            ? 'text-[#FF6A00] border-orange-300 font-bold'
                            : lead.status === 'CONTACTED'
                            ? 'text-blue-600 border-blue-300'
                            : lead.status === 'NOT_INTERESTED' || lead.status === 'DNC'
                            ? 'text-rose-600 border-rose-300'
                            : 'text-stone-700'
                        }`}
                      >
                        <option value="NEW">NEW</option>
                        <option value="QUEUED">QUEUED</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="INTERESTED">INTERESTED</option>
                        <option value="QUALIFIED">QUALIFIED</option>
                        <option value="NOT_INTERESTED">NOT INTERESTED</option>
                        <option value="DNC">DNC (DO NOT CALL)</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {getConsentBadge(lead.consent_status)}
                    </td>
                    <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                      {lead.campaign_name || <span className="text-stone-400">Direct / None</span>}
                    </td>
                    <td className="py-3 px-4 text-stone-400 text-[11px] whitespace-nowrap">
                      {lead.source || 'MANUAL'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenLeadDrawer(lead.id)}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                          title="View lead profile & history"
                        >
                          Profile
                          <ChevronRight className="w-3 h-3 text-stone-400" />
                        </button>
                        <button
                          onClick={() => handleDeleteLead(lead.id, lead.full_name)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 transition-colors"
                          title="Delete lead"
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
          <div className="p-3 bg-[#FAF7F2] border-t border-[#EBE6DC] text-xs text-stone-500 flex items-center justify-between">
            <span>Showing {leads.length} of {totalLeads} total leads</span>
            <span className="text-[11px] text-stone-400">Click any row to open lead profile, call history, and notes.</span>
          </div>
        </div>
      )}

      {/* Lead Profile Drawer / Modal */}
      {selectedLeadId && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end animate-in fade-in duration-200">
          <div className="bg-white border-l border-[#EBE6DC] w-full max-w-2xl h-full flex flex-col shadow-2xl relative animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="p-5 border-b border-[#EBE6DC] flex items-center justify-between bg-[#FAF7F2]">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-stone-900 text-lg">
                    {loadingDetail ? 'Loading...' : leadDetail?.full_name}
                  </h3>
                  {leadDetail && getQualificationBadge(leadDetail.qualification_status)}
                </div>
                <p className="text-xs text-stone-500 mt-0.5 font-mono">
                  {leadDetail?.maskedPhone} • {leadDetail?.email || 'No email registered'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedLeadId(null)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="p-4 bg-white border-b border-[#EBE6DC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-stone-600">Agent:</span>
                <select
                  value={dispatchAgentId}
                  onChange={(e) => setDispatchAgentId(e.target.value)}
                  className="px-2.5 py-1 text-xs rounded-lg bg-[#FAF7F2] border border-[#E2DDD5] text-stone-800 focus:outline-none focus:border-[#FF6A00]"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.status})
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleDispatchCall}
                disabled={dispatchingCall}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#00B853] hover:bg-[#00A148] text-white shadow-sm flex items-center gap-2 transition-all duration-150 active:scale-95 disabled:opacity-50"
              >
                {dispatchingCall ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <PhoneCall className="w-3.5 h-3.5" />
                )}
                Call Lead Now
              </button>
            </div>

            {/* Dispatch Feedback Notice */}
            {dispatchMessage && (
              <div
                className={`p-3 text-xs border-b ${
                  dispatchMessage.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                }`}
              >
                {dispatchMessage.text}
              </div>
            )}

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 px-5 border-b border-[#EBE6DC] bg-[#FAF7F2] text-xs font-medium">
              {[
                { id: 'profile', label: 'Overview & Profile', icon: FileText },
                { id: 'notes', label: `Notes (${leadDetail?.notesList?.length || 0})`, icon: MessageSquare },
                { id: 'calls', label: `Calls (${leadDetail?.calls?.length || 0})`, icon: PhoneCall },
                { id: 'appointments', label: `Appointments (${leadDetail?.appointments?.length || 0})`, icon: Calendar },
                { id: 'activities', label: `Timeline (${leadDetail?.activities?.length || 0})`, icon: History },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setDrawerTab(tab.id as any)}
                    className={`py-3 px-3 flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                      drawerTab === tab.id
                        ? 'border-[#FF6A00] text-[#FF6A00] font-semibold'
                        : 'border-transparent text-stone-500 hover:text-stone-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Drawer Body Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingDetail ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-2">
                  <RotateCw className="w-6 h-6 text-[#FF6A00] animate-spin" />
                  <p className="text-xs text-stone-500">Loading lead records...</p>
                </div>
              ) : !leadDetail ? (
                <p className="text-xs text-stone-500">Lead profile unavailable</p>
              ) : (
                <>
                  {/* TAB 1: OVERVIEW & PROFILE */}
                  {drawerTab === 'profile' && (
                    <div className="space-y-5 text-xs">
                      {/* Grid Stats */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
                          <span className="text-stone-500 block text-[10px] uppercase font-semibold">Consent Status</span>
                          <div className="mt-1 flex items-center justify-between">
                            {getConsentBadge(leadDetail.consent_status)}
                            <button
                              onClick={async () => {
                                const newConsent =
                                  leadDetail.consent_status === 'CONSENT_GRANTED'
                                    ? 'REVOKED'
                                    : 'CONSENT_GRANTED';
                                await fetch(`/api/leads/${leadDetail.id}`, {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ consentStatus: newConsent }),
                                });
                                handleOpenLeadDrawer(leadDetail.id);
                                fetchLeads();
                              }}
                              className="text-[10px] text-stone-500 hover:text-[#FF6A00] underline"
                            >
                              Toggle
                            </button>
                          </div>
                        </div>

                        <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
                          <span className="text-stone-500 block text-[10px] uppercase font-semibold">Campaign</span>
                          <span className="text-stone-900 font-medium block mt-1">
                            {leadDetail.campaign_name || 'Direct / Unassigned'}
                          </span>
                        </div>

                        <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
                          <span className="text-stone-500 block text-[10px] uppercase font-semibold">Source</span>
                          <span className="text-stone-700 font-medium block mt-1">{leadDetail.source || 'MANUAL'}</span>
                        </div>

                        <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
                          <span className="text-stone-500 block text-[10px] uppercase font-semibold">Created Date</span>
                          <span className="text-stone-700 font-medium block mt-1">
                            {new Date(leadDetail.created_at).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Custom Dynamic Variables */}
                      <div>
                        <h4 className="font-semibold text-stone-900 mb-2 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" /> Dynamic CRM Variables
                        </h4>
                        {Object.keys(leadDetail.dynamic_variables || {}).length === 0 ? (
                          <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-stone-500 text-[11px]">
                            No dynamic variables configured for this lead.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            {Object.entries(leadDetail.dynamic_variables).map(([key, val]) => (
                              <div key={key} className="p-2.5 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
                                <span className="text-[10px] text-stone-500 uppercase font-mono block">{key}</span>
                                <span className="text-stone-800 font-medium">{String(val)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Primary Note Preview */}
                      {leadDetail.notes && (
                        <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC]">
                          <span className="text-[10px] text-[#FF6A00] uppercase font-semibold block mb-1">Latest Follow-up Note</span>
                          <p className="text-stone-700 whitespace-pre-wrap">{leadDetail.notes}</p>
                        </div>
                      )}

                      {/* Custom Message / Instructions Preview */}
                      {(leadDetail.custom_message || leadDetail.dynamic_variables?.message) && (
                        <div className="p-3 rounded-lg bg-orange-50/60 border border-orange-200">
                          <span className="text-[10px] text-[#FF6A00] uppercase font-semibold block mb-1">Custom Message / Prompt</span>
                          <p className="text-stone-800 whitespace-pre-wrap">
                            {leadDetail.custom_message || leadDetail.dynamic_variables?.message}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: NOTES & FOLLOW-UPS */}
                  {drawerTab === 'notes' && (
                    <div className="space-y-4">
                      {/* Add Note Form */}
                      <form onSubmit={handleAddNote} className="space-y-2">
                        <textarea
                          rows={3}
                          placeholder="Add customer follow-up notes, call remarks, property preference..."
                          value={newNoteContent}
                          onChange={(e) => setNewNoteContent(e.target.value)}
                          className="w-full p-3 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#FF6A00]"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={addingNote || !newNoteContent.trim()}
                            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                          >
                            {addingNote ? <RotateCw className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                            Save Note
                          </button>
                        </div>
                      </form>

                      {/* Notes List */}
                      <div className="space-y-2.5 pt-2">
                        {(leadDetail.notesList || []).length === 0 ? (
                          <p className="text-xs text-stone-500 py-6 text-center">No notes added yet.</p>
                        ) : (
                          leadDetail.notesList?.map((n) => (
                            <div key={n.id} className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-xs space-y-1">
                              <p className="text-stone-800 whitespace-pre-wrap">{n.content}</p>
                              <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1">
                                <span>{n.author_name ? `By ${n.author_name}` : 'Staff Note'}</span>
                                <span>{new Date(n.created_at).toLocaleString()}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: CALL HISTORY */}
                  {drawerTab === 'calls' && (
                    <div className="space-y-3">
                      {(leadDetail.calls || []).length === 0 ? (
                        <div className="py-10 text-center text-xs text-stone-500">
                          <PhoneCall className="w-8 h-8 mx-auto mb-2 text-stone-400" />
                          No calls recorded yet for this lead.
                        </div>
                      ) : (
                        leadDetail.calls?.map((c) => (
                          <div key={c.id} className="p-3.5 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-xs space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-stone-900 flex items-center gap-1.5">
                                <PhoneCall className="w-3.5 h-3.5 text-[#FF6A00]" />
                                {c.direction} Call • {c.agent_name || 'AI Assistant'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  c.status === 'COMPLETED'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : c.status === 'FAILED'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-stone-100 text-stone-700 border border-[#EBE6DC]'
                                }`}
                              >
                                {c.status}
                              </span>
                            </div>

                            <div className="flex items-center gap-4 text-[11px] text-stone-500">
                              <span>Duration: {c.duration_seconds}s</span>
                              <span>Telephony Charge: ₹{c.billableAmountInr.toFixed(2)}</span>
                              <span>{new Date(c.created_at).toLocaleString()}</span>
                            </div>

                            {c.summary && (
                              <p className="text-[11px] text-stone-700 bg-white p-2 rounded border border-[#EBE6DC]">
                                <strong className="text-[#FF6A00]">Summary:</strong> {c.summary}
                              </p>
                            )}

                            {c.recording_url && (
                              <div className="pt-1">
                                <a
                                  href={c.recording_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
                                >
                                  <ExternalLink className="w-3 h-3" /> Play Call Recording
                                </a>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* TAB 4: APPOINTMENTS */}
                  {drawerTab === 'appointments' && (
                    <div className="space-y-3">
                      {(leadDetail.appointments || []).length === 0 ? (
                        <div className="py-10 text-center text-xs text-stone-500">
                          <Calendar className="w-8 h-8 mx-auto mb-2 text-stone-400" />
                          No appointments booked yet for this contact.
                        </div>
                      ) : (
                        leadDetail.appointments?.map((app) => (
                          <div key={app.id} className="p-3.5 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-xs space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-stone-900">{app.title}</span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {app.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-500">
                              Scheduled: {new Date(app.start_time).toLocaleString()} – {new Date(app.end_time).toLocaleTimeString()}
                            </p>
                            {app.description && <p className="text-stone-700 text-[11px]">{app.description}</p>}
                            {app.meeting_link && (
                              <a
                                href={app.meeting_link}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#FF6A00] hover:underline flex items-center gap-1 text-[11px]"
                              >
                                Join Meeting <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* TAB 5: TIMELINE & ACTIVITIES */}
                  {drawerTab === 'activities' && (
                    <div className="space-y-3">
                      {(leadDetail.activities || []).length === 0 ? (
                        <p className="text-xs text-stone-500 py-6 text-center">No activity history recorded.</p>
                      ) : (
                        leadDetail.activities?.map((act) => (
                          <div key={act.id} className="flex gap-3 text-xs border-l-2 border-[#EBE6DC] pl-3 py-1">
                            <div>
                              <p className="text-stone-800 font-medium">{act.description}</p>
                              <div className="flex items-center gap-2 text-[10px] text-stone-500 mt-0.5">
                                <span className="font-mono text-[#FF6A00] uppercase">{act.activity_type}</span>
                                <span>•</span>
                                <span>{new Date(act.created_at).toLocaleString()}</span>
                                {act.author_name && <span>• by {act.author_name}</span>}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Single Lead Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#EBE6DC] rounded-2xl max-w-lg w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setAddModalOpen(false)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-semibold text-stone-900 text-base mb-1">Add Lead Manually</h3>
            <p className="text-xs text-stone-500 mb-4">
              Add a contact with strict Indian phone number validation (+91) and consent recording.
            </p>

            <form onSubmit={handleAddSingleLead} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rajesh Kumar"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Indian Mobile Number *</label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs text-stone-400 font-mono">+91</span>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full pl-12 pr-3 py-2 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                  />
                </div>
                <p className="text-[10px] text-stone-500 mt-1">Normalized automatically to strict E.164 (+91XXXXXXXXXX).</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    placeholder="customer@example.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Campaign</label>
                  <select
                    value={newCampaignId}
                    onChange={(e) => setNewCampaignId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                  >
                    <option value="">No Campaign (Direct)</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Initial Qualification</label>
                  <select
                    value={newQualification}
                    onChange={(e) => setNewQualification(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                  >
                    <option value="UNQUALIFIED">Unqualified</option>
                    <option value="HOT">🔥 Hot</option>
                    <option value="WARM">☀️ Warm</option>
                    <option value="COLD">❄️ Cold</option>
                    <option value="CALLBACK_REQUESTED">📞 Callback Requested</option>
                    <option value="APPOINTMENT_REQUESTED">📅 Appointment Requested</option>
                    <option value="NOT_INTERESTED">Not Interested</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Source Tag</label>
                  <input
                    type="text"
                    placeholder="e.g. Website, Referral, Direct"
                    value={newSource}
                    onChange={(e) => setNewSource(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                  />
                </div>
              </div>

              {/* Consent Checkbox */}
              <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] space-y-2">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={newConsentConfirmed}
                    onChange={(e) => setNewConsentConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-[#E2DDD5] text-[#FF6A00] focus:ring-0"
                  />
                  <div>
                    <span className="font-semibold text-stone-900">Explicit Customer Consent Obtained</span>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Confirm this customer has opted in for telephonic communications under TRAI guidelines.
                    </p>
                  </div>
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Follow-up Note (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Notes regarding budget, preferences or previous conversation..."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              {addError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {addError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 border border-[#EBE6DC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLead}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm"
                >
                  {savingLead ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : 'Save Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {csvModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#EBE6DC] rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setCsvModalOpen(false)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-orange-50 border border-[#FF6A00]/20 flex items-center justify-center text-[#FF6A00]">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-stone-900 text-base">Bulk Lead CSV Import</h3>
                <p className="text-xs text-stone-500">Paste CSV with automatic duplicate detection & validation</p>
              </div>
            </div>

            <form onSubmit={handleImportCsv} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  CSV Data (Header row required)
                </label>
                <textarea
                  rows={6}
                  required
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full p-3 text-xs font-mono rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                />
                <p className="text-[11px] text-stone-500 mt-1">
                  Supported headers: <code className="text-stone-700">fullName, phone, email, qualification, [custom CRM fields]</code>.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Assign to Campaign</label>
                  <select
                    value={csvCampaignId}
                    onChange={(e) => setCsvCampaignId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:border-[#FF6A00]"
                  >
                    <option value="">No Campaign (Direct)</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-stone-700">
                    <input
                      type="checkbox"
                      checked={csvSkipDuplicates}
                      onChange={(e) => setCsvSkipDuplicates(e.target.checked)}
                      className="rounded border-[#E2DDD5] text-[#FF6A00]"
                    />
                    Skip duplicate phone numbers
                  </label>
                </div>
              </div>

              {/* Statutory Consent Affirmation */}
              <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200/80 space-y-1">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={csvConsentConfirmed}
                    onChange={(e) => setCsvConsentConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-[#E2DDD5] text-[#FF6A00] focus:ring-0"
                  />
                  <div>
                    <span className="font-semibold text-amber-800">Affirm Customer Consent</span>
                    <p className="text-[11px] text-stone-600 mt-0.5">
                      I confirm that these contacts have consented to telephonic communication.
                      If unchecked, contacts will be stored as <code className="text-stone-700">PENDING_CONSENT</code>.
                    </p>
                  </div>
                </label>
              </div>

              {csvResultNotice && (
                <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-xs text-stone-700">
                  {csvResultNotice}
                </div>
              )}

              {/* Row-Level CSV Errors Report */}
              {csvErrorsList.length > 0 && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 max-h-36 overflow-y-auto space-y-1 text-xs">
                  <span className="font-semibold text-rose-700 block mb-1">Row-level issues detected:</span>
                  {csvErrorsList.map((err, i) => (
                    <div key={i} className="text-rose-600 text-[11px]">
                      Row {err.row}: {err.error} {err.phone ? `(${err.phone})` : ''}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 border border-[#EBE6DC]"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={importingCsv}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm flex items-center gap-2"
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
