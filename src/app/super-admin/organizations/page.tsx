'use client';

import React, { useEffect, useState } from 'react';
import {
  Building2,
  Search,
  Plus,
  PlayCircle,
  PauseCircle,
  XCircle,
  CheckCircle2,
  RefreshCw,
  Edit2,
  AlertTriangle,
  FileText,
  PhoneCall,
  Bot,
  Link as LinkIcon,
  Copy,
  Trash2,
  Check,
  ShieldAlert,
  Sparkles,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { SupportPromptConfigModal } from '@/components/super-admin/SupportPromptConfigModal';
import { TableSkeleton } from '@/components/ui/Skeleton';

interface OrgItem {
  id: string;
  name: string;
  legalName: string;
  slug: string;
  industry: string;
  isActive: boolean;
  callingSuspended: boolean;
  suspensionReason?: string;
  suspendedAt?: string;
  deactivatedAt?: string;
  deactivationReason?: string;
  supportCategory?: string | null;
  supportChargeInr?: number;
  createdAt: string;
  stats: {
    agentsCount: number;
    campaignsCount: number;
    totalCalls: number;
    totalDurationMinutes: number;
    unbilledUsageInr: number;
    outstandingBalanceInr: number;
  };
}

export default function SuperAdminOrganizationsPage() {
  const [organizations, setOrganizations] = useState<OrgItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED' | 'DEACTIVATED'>('ALL');
  const [industryFilter, setIndustryFilter] = useState('ALL');
  const [total, setTotal] = useState(0);

  // Managed Support Modal State
  const [supportOrg, setSupportOrg] = useState<{ id: string; name: string } | null>(null);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPauseModal, setShowPauseModal] = useState<OrgItem | null>(null);
  const [showDeactivateModal, setShowDeactivateModal] = useState<OrgItem | null>(null);
  const [showEditModal, setShowEditModal] = useState<OrgItem | null>(null);

  // Form states
  const [createForm, setCreateForm] = useState({
    name: '',
    legalName: '',
    industry: 'Real Estate',
    adminFullName: '',
    adminEmail: '',
    adminPassword: '',
    telephonyRatePerMin: 5.00,
    creditLimitInr: 25000,
    supportCategory: 'NONE' as string,
  });
  const [editForm, setEditForm] = useState({
    name: '',
    legalName: '',
    industry: '',
    telephonyRatePerMin: 5.00,
    creditLimitInr: 25000,
    supportCategory: 'NONE' as string,
  });
  const [pauseReason, setPauseReason] = useState('');
  const [deactivateReason, setDeactivateReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Invitation & Termination Modals
  const [showInviteModal, setShowInviteModal] = useState<{ orgName: string; email: string; inviteUrl: string } | null>(null);
  const [showTerminateModal, setShowTerminateModal] = useState<OrgItem | null>(null);
  const [terminateReason, setTerminateReason] = useState('');
  const [copied, setCopied] = useState(false);
  const [impersonatingOrgId, setImpersonatingOrgId] = useState<string | null>(null);

  async function handleAccessOrganization(org: OrgItem) {
    try {
      setImpersonatingOrgId(org.id);
      const res = await fetch('/api/super-admin/impersonate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizationId: org.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to access organization');
      }
      window.location.href = data.redirectUrl || '/dashboard';
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Failed to access organization' });
      setImpersonatingOrgId(null);
    }
  }

  async function handleCopyInvite(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  }

  async function handleGenerateInvite(org: OrgItem) {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${org.id}/invite`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate invitation link');

      const fullUrl = window.location.origin + data.inviteUrl;
      setShowInviteModal({
        orgName: org.name,
        email: data.adminEmail,
        inviteUrl: fullUrl,
      });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleTerminateOrg() {
    if (!showTerminateModal || !terminateReason.trim()) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showTerminateModal.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: terminateReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to terminate organization');

      setNotification({ type: 'success', message: `Organization "${showTerminateModal.name}" terminated and revoked.` });
      setShowTerminateModal(null);
      setTerminateReason('');
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function loadOrganizations() {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (industryFilter !== 'ALL') params.set('industry', industryFilter);

      const res = await fetch(`/api/super-admin/organizations?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to load organizations');
      }
      const data = await res.json();
      setOrganizations(data.organizations || []);
      setTotal(data.total || 0);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrganizations();
  }, [statusFilter, industryFilter]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    loadOrganizations();
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    try {
      setActionLoading(true);
      const res = await fetch('/api/super-admin/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create organization');

      setNotification({ type: 'success', message: `Organization "${createForm.name}" created successfully!` });
      setShowCreateModal(false);
      if (data.invitationUrl) {
        const fullUrl = window.location.origin + data.invitationUrl;
        setShowInviteModal({
          orgName: createForm.name,
          email: createForm.adminEmail,
          inviteUrl: fullUrl,
        });
      }
      setCreateForm({
        name: '',
        legalName: '',
        industry: 'Real Estate',
        adminFullName: '',
        adminEmail: '',
        adminPassword: '',
        telephonyRatePerMin: 5.00,
        creditLimitInr: 25000,
        supportCategory: 'NONE',
      });
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleEditOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!showEditModal) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showEditModal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update organization');

      setNotification({ type: 'success', message: `Organization "${editForm.name}" updated.` });
      setShowEditModal(null);
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePauseOrg() {
    if (!showPauseModal) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showPauseModal.id}/pause`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: pauseReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to pause organization calling');

      setNotification({ type: 'success', message: `Calling suspended for "${showPauseModal.name}".` });
      setShowPauseModal(null);
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleResumeOrg(org: OrgItem) {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${org.id}/resume`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to resume organization calling');

      setNotification({ type: 'success', message: `Calling resumed for "${org.name}".` });
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeactivateOrg() {
    if (!showDeactivateModal) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showDeactivateModal.id}/deactivate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: deactivateReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to deactivate organization');

      setNotification({ type: 'success', message: `Organization "${showDeactivateModal.name}" deactivated.` });
      setShowDeactivateModal(null);
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReactivateOrg(org: OrgItem) {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${org.id}/reactivate`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reactivate organization');

      setNotification({ type: 'success', message: `Organization "${org.name}" reactivated.` });
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-slate-900">
      {/* Header & Create Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Organization Management
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Multi-Tenant
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Provision, monitor, regulate, and configure agent prompts for platform client organizations.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" /> Create Organization
        </button>
      </div>

      {notification && (
        <div
          className={`flex items-center justify-between rounded-xl p-4 text-xs ${
            notification.type === 'success'
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="underline ml-4 font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <form onSubmit={handleSearch} className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, legal name, or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#FF6A00] focus:outline-none transition-colors"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Calling</option>
            <option value="PAUSED">Paused Services</option>
            <option value="DEACTIVATED">Deactivated</option>
          </select>

          {/* Industry Filter */}
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
          >
            <option value="ALL">All Industries</option>
            <option value="Real Estate">Real Estate</option>
            <option value="Automotive">Automotive</option>
            <option value="Healthcare">Healthcare</option>
            <option value="Financial Services">Financial Services</option>
            <option value="Education">Education</option>
            <option value="Commercial Services">Commercial Services</option>
          </select>

          <button
            onClick={loadOrganizations}
            className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-500 hover:bg-slate-100 hover:text-[#FF6A00] transition-colors"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Organizations Table */}
      {loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Industry</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Assets & Volumes</th>
                <th className="py-3 px-4">Billing & Ledger</th>
                <th className="py-3 px-4 text-right">Actions & Prompt Support</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {organizations.map((org) => {
                const isDeactivated = !org.isActive;
                const isPaused = org.isActive && org.callingSuspended;
                const isActive = org.isActive && !org.callingSuspended;

                return (
                  <tr key={org.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <span>{org.name}</span>
                        {org.supportCategory && org.supportCategory !== 'NONE' && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-orange-50 text-[#FF6A00] border border-orange-200">
                            {org.supportCategory === 'QUICK_SETUP' ? 'Quick Setup' : org.supportCategory === 'STANDARD' ? 'Standard' : 'Special'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">/{org.slug}</div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">{org.id}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">{org.industry}</td>
                    <td className="py-3.5 px-4">
                      {isActive && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </span>
                      )}
                      {isPaused && (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 border border-amber-200 w-fit">
                            <PauseCircle className="h-3 w-3" /> Paused
                          </span>
                          {org.suspensionReason && (
                            <span className="text-[10px] text-amber-700 max-w-xs truncate" title={org.suspensionReason}>
                              {org.suspensionReason}
                            </span>
                          )}
                        </div>
                      )}
                      {isDeactivated && (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 border border-rose-200 w-fit">
                            <XCircle className="h-3 w-3" /> Deactivated
                          </span>
                          {org.deactivationReason && (
                            <span className="text-[10px] text-rose-700 max-w-xs truncate" title={org.deactivationReason}>
                              {org.deactivationReason}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3 text-[11px] text-slate-600">
                        <span title="Agents" className="inline-flex items-center gap-1 font-semibold text-slate-900">
                          <Bot className="h-3.5 w-3.5 text-[#FF6A00]" /> {org.stats.agentsCount}
                        </span>
                        <span title="Campaigns" className="inline-flex items-center gap-1 text-slate-500">
                          <FileText className="h-3.5 w-3.5 text-slate-400" /> {org.stats.campaignsCount}
                        </span>
                        <span title="Calls" className="inline-flex items-center gap-1 text-slate-500">
                          <PhoneCall className="h-3.5 w-3.5 text-slate-400" /> {org.stats.totalCalls} ({org.stats.totalDurationMinutes}m)
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-900 font-semibold">
                        Unbilled: ₹{org.stats.unbilledUsageInr.toFixed(2)}
                      </div>
                      {org.stats.outstandingBalanceInr > 0 ? (
                        <div className="text-[11px] text-[#FF6A00] font-bold">
                          Due: ₹{org.stats.outstandingBalanceInr.toFixed(2)}
                        </div>
                      ) : (
                        <div className="text-[11px] text-emerald-600 font-medium">All Settled</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {/* Direct Organization Access / Controlled Impersonation */}
                        <button
                          onClick={() => handleAccessOrganization(org)}
                          disabled={impersonatingOrgId === org.id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-black px-3 py-1.5 text-xs font-bold text-white transition-all shadow-2xs disabled:opacity-50"
                          title="Access Organization Portal as Super Admin"
                        >
                          {impersonatingOrgId === org.id ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#FF6A00]" />
                          ) : (
                            <ExternalLink className="h-3.5 w-3.5 text-orange-400" />
                          )}
                          <span>Access Org</span>
                        </button>

                        {/* Chargeable Prompt & Agent Support Button */}
                        <button
                          onClick={() => setSupportOrg({ id: org.id, name: org.name })}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 px-3 py-1.5 text-xs font-bold text-[#FF6A00] border border-orange-200 transition-all shadow-2xs"
                          title="Manage prompts and agent configuration for this organization (Chargeable Support Service)"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#FF6A00]" />
                          <span>Prompt Support</span>
                        </button>

                        {/* Edit Org */}
                        <button
                          onClick={() => {
                            setShowEditModal(org);
                            setEditForm({
                              name: org.name,
                              legalName: org.legalName,
                              industry: org.industry,
                              telephonyRatePerMin: 5.00,
                              creditLimitInr: 25000,
                              supportCategory: org.supportCategory || 'NONE',
                            });
                          }}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 hover:text-[#FF6A00] transition-colors shadow-2xs"
                          title="Edit Details"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>

                        {/* Invite Link Generator */}
                        <button
                          onClick={() => handleGenerateInvite(org)}
                          disabled={actionLoading}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 hover:text-indigo-600 transition-colors shadow-2xs"
                          title="Generate / Copy Activation Invite"
                        >
                          <LinkIcon className="h-3.5 w-3.5" />
                        </button>

                        {/* Pause / Resume Controls */}
                        {isActive && (
                          <button
                            onClick={() => {
                              setShowPauseModal(org);
                              setPauseReason('');
                            }}
                            className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100 transition-colors shadow-2xs"
                          >
                            Pause
                          </button>
                        )}
                        {isPaused && (
                          <button
                            onClick={() => handleResumeOrg(org)}
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors shadow-2xs"
                          >
                            Resume
                          </button>
                        )}

                        {/* Deactivate / Reactivate */}
                        {!isDeactivated ? (
                          <button
                            onClick={() => {
                              setShowDeactivateModal(org);
                              setDeactivateReason('');
                            }}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition-colors shadow-2xs"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            onClick={() => handleReactivateOrg(org)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors shadow-2xs"
                          >
                            Reactivate
                          </button>
                        )}

                        {/* Terminate Organization */}
                        <button
                          onClick={() => {
                            setShowTerminateModal(org);
                            setTerminateReason('');
                          }}
                          className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 transition-colors shadow-2xs"
                          title="Terminate Organization"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {organizations.length === 0 && !loading && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    No organizations match the selected filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* CREATE ORGANIZATION MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-900">
            <h3 className="text-base font-bold text-slate-900 mb-1">Create New Organization</h3>
            <p className="text-xs text-slate-500 mb-4">
              Provisions an isolated multi-tenant organization and creates its Organization Owner admin.
            </p>

            <form onSubmit={handleCreateOrg} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Organization Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Realty Ventures"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Legal Company Name</label>
                <input
                  type="text"
                  placeholder="e.g. Apex Realty Private Limited"
                  value={createForm.legalName}
                  onChange={(e) => setCreateForm({ ...createForm, legalName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Industry</label>
                  <select
                    value={createForm.industry}
                    onChange={(e) => setCreateForm({ ...createForm, industry: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
                  >
                    <option value="Real Estate">Real Estate</option>
                    <option value="Automotive">Automotive</option>
                    <option value="Healthcare">Healthcare</option>
                    <option value="Financial Services">Financial Services</option>
                    <option value="Education">Education</option>
                    <option value="Commercial Services">Commercial Services</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Telephony Rate (₹/min)</label>
                  <input
                    type="number"
                    step="0.01"
                    disabled
                    value={createForm.telephonyRatePerMin}
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-slate-700 focus:outline-none cursor-not-allowed font-mono text-xs"
                    title="Platform standard rate: ₹5.00/min across all organizations"
                  />
                  <span className="text-[10px] text-slate-500">Platform Standard: ₹5.00/min</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Support / Setup Category</label>
                <select
                  value={createForm.supportCategory}
                  onChange={(e) => setCreateForm({ ...createForm, supportCategory: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none cursor-pointer"
                >
                  <option value="NONE">None (₹0)</option>
                  <option value="QUICK_SETUP">Quick Setup Support (₹500)</option>
                  <option value="STANDARD">Standard Support (₹1,500)</option>
                  <option value="SPECIAL">Special Support (₹3,000)</option>
                </select>
                <span className="text-[10px] text-slate-500">Configured setup fee itemized separately on canonical invoice</span>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <span className="text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  Assigned Organization Admin
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Admin Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vikram Sharma"
                    value={createForm.adminFullName}
                    onChange={(e) => setCreateForm({ ...createForm, adminFullName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Admin Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. admin@apexrealty.in"
                    value={createForm.adminEmail}
                    onChange={(e) => setCreateForm({ ...createForm, adminEmail: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-4 py-2 font-bold text-white transition-colors shadow-sm"
                >
                  {actionLoading ? 'Provisioning...' : 'Provision Organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PAUSE ORGANIZATION MODAL */}
      {showPauseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 shadow-2xl text-slate-900">
            <div className="flex items-center gap-3 mb-3 text-amber-600">
              <PauseCircle className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900">Pause Calling Services</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Pausing <span className="font-bold text-slate-900">"{showPauseModal.name}"</span> prevents all subsequent direct test calls and campaign dispatches. Active calls will conclude normally.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Reason for Service Pause *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Mandatory regulatory compliance audit / Outstanding ledger verification required"
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowPauseModal(null)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePauseOrg}
                  disabled={actionLoading || !pauseReason.trim()}
                  className="rounded-xl bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-700 transition-colors disabled:opacity-50"
                >
                  {actionLoading ? 'Pausing...' : 'Confirm Service Pause'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DEACTIVATE ORGANIZATION MODAL */}
      {showDeactivateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl text-slate-900">
            <div className="flex items-center gap-3 mb-3 text-rose-600">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900">Deactivate Organization</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Deactivating <span className="font-bold text-slate-900">"{showDeactivateModal.name}"</span> halts all tenant activity. Under compliance safeguards, historical financial records, invoices, and audit logs are <span className="text-emerald-600 font-bold">strictly preserved</span>.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Deactivation Reason *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Account closure requested by client / Contractual term completion"
                  value={deactivateReason}
                  onChange={(e) => setDeactivateReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:bg-white focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowDeactivateModal(null)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeactivateOrg}
                  disabled={actionLoading || !deactivateReason.trim()}
                  className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700 transition-colors disabled:opacity-50"
                >
                  {actionLoading ? 'Deactivating...' : 'Confirm Soft Deactivation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT ORGANIZATION MODAL */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-900">
            <h3 className="text-base font-bold text-slate-900 mb-3">Edit Organization Details</h3>

            <form onSubmit={handleEditOrg} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Legal Name</label>
                <input
                  type="text"
                  value={editForm.legalName}
                  onChange={(e) => setEditForm({ ...editForm, legalName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Industry</label>
                <select
                  value={editForm.industry}
                  onChange={(e) => setEditForm({ ...editForm, industry: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none"
                >
                  <option value="Real Estate">Real Estate</option>
                  <option value="Automotive">Automotive</option>
                  <option value="Healthcare">Healthcare</option>
                  <option value="Financial Services">Financial Services</option>
                  <option value="Education">Education</option>
                  <option value="Commercial Services">Commercial Services</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Support / Setup Category</label>
                <select
                  value={editForm.supportCategory}
                  onChange={(e) => setEditForm({ ...editForm, supportCategory: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:bg-white focus:border-[#FF6A00] focus:outline-none cursor-pointer"
                >
                  <option value="NONE">None (₹0)</option>
                  <option value="QUICK_SETUP">Quick Setup Support (₹500)</option>
                  <option value="STANDARD">Standard Support (₹1,500)</option>
                  <option value="SPECIAL">Special Support (₹3,000)</option>
                </select>
                <span className="text-[10px] text-slate-500">Configured setup fee itemized separately on canonical invoice</span>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-4 py-2 font-bold text-white transition-colors shadow-sm"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECURE ACTIVATION INVITATION LINK MODAL */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-indigo-200 bg-white p-6 shadow-2xl text-slate-900">
            <div className="flex items-center gap-3 mb-2 text-indigo-600">
              <LinkIcon className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900">Client Activation Link Generated</h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              A secure single-use invitation token has been created for <span className="font-bold text-slate-900">{showInviteModal.orgName}</span>. Under our zero-plaintext policy, the client will set their own private password upon activation.
            </p>

            <div className="space-y-4 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Organization:</span>
                  <span className="font-bold text-slate-900">{showInviteModal.orgName}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Invited Owner:</span>
                  <span className="font-mono text-slate-900">{showInviteModal.email}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Validity:</span>
                  <span className="text-emerald-600 font-semibold">7 Days (Single-use)</span>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Activation Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={showInviteModal.inviteUrl}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-[11px] text-slate-900 select-all focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyInvite(showInviteModal.inviteUrl)}
                    className="flex items-center gap-1.5 rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-4 py-2.5 text-xs font-bold text-white transition-colors flex-shrink-0 shadow-xs"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copy Link
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(null)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TERMINATE ORGANIZATION MODAL */}
      {showTerminateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl text-slate-900">
            <div className="flex items-center gap-3 mb-3 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900">Controlled Organization Termination</h3>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              You are about to terminate <span className="font-bold text-slate-900">"{showTerminateModal.name}"</span> (ID: <code className="font-mono text-slate-600">{showTerminateModal.id}</code>).
            </p>
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 mb-4 text-[11px] text-rose-800 space-y-1">
              <p className="font-bold text-rose-900">Enforcement consequences:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Immediate revocation of all member login sessions.</li>
                <li>Permanent halt of outbound calls and campaigns.</li>
                <li>Financial and compliance records preserved for audit.</li>
              </ul>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Termination Reason *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="e.g. Contractual termination / Tenant requested complete deletion"
                  value={terminateReason}
                  onChange={(e) => setTerminateReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:bg-white focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowTerminateModal(null)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleTerminateOrg}
                  disabled={actionLoading || !terminateReason.trim()}
                  className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 font-bold text-white transition-colors disabled:opacity-50 shadow-xs"
                >
                  {actionLoading ? 'Terminating...' : 'Confirm Termination'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Prompt Support Modal */}
      {supportOrg && (
        <SupportPromptConfigModal
          organizationId={supportOrg.id}
          organizationName={supportOrg.name}
          isOpen={true}
          onClose={() => setSupportOrg(null)}
          onSuccess={() => {
            loadOrganizations();
          }}
        />
      )}
    </div>
  );
}
