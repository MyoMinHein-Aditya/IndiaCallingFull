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
  Bot
} from 'lucide-react';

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
    telephonyRatePerMin: 3.50,
    creditLimitInr: 25000,
  });
  const [editForm, setEditForm] = useState({
    name: '',
    legalName: '',
    industry: '',
    telephonyRatePerMin: 3.50,
    creditLimitInr: 25000,
  });
  const [pauseReason, setPauseReason] = useState('');
  const [deactivateReason, setDeactivateReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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
      setCreateForm({
        name: '',
        legalName: '',
        industry: 'Real Estate',
        adminFullName: '',
        adminEmail: '',
        adminPassword: '',
        telephonyRatePerMin: 3.50,
        creditLimitInr: 25000,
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

      setNotification({ type: 'success', message: 'Organization updated successfully.' });
      setShowEditModal(null);
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePauseOrg() {
    if (!showPauseModal || !pauseReason.trim()) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showPauseModal.id}/pause`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: pauseReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to pause organization');

      setNotification({ type: 'success', message: `Calling services for "${showPauseModal.name}" paused.` });
      setShowPauseModal(null);
      setPauseReason('');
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
      if (!res.ok) throw new Error(data.error || 'Failed to resume organization');

      setNotification({ type: 'success', message: `Calling services for "${org.name}" resumed.` });
      loadOrganizations();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeactivateOrg() {
    if (!showDeactivateModal || !deactivateReason.trim()) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showDeactivateModal.id}/deactivate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: deactivateReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to deactivate organization');

      setNotification({ type: 'success', message: `Organization "${showDeactivateModal.name}" deactivated safely.` });
      setShowDeactivateModal(null);
      setDeactivateReason('');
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
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header & Create Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Organization Management</h2>
          <p className="text-xs text-slate-400 mt-1">
            Provision, monitor, and regulate platform tenants with service control guards.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" /> Create Organization
        </button>
      </div>

      {notification && (
        <div
          className={`flex items-center justify-between rounded-xl p-4 text-xs ${
            notification.type === 'success'
              ? 'border border-emerald-500/30 bg-emerald-950/30 text-emerald-300'
              : 'border border-red-500/30 bg-red-950/30 text-red-300'
          }`}
        >
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="underline ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <form onSubmit={handleSearch} className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, legal name, or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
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
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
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
            className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 transition"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Organizations Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 font-semibold">
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Industry</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Assets & Volumes</th>
                <th className="py-3 px-4">Billing & Dues</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {organizations.map((org) => {
                const isDeactivated = !org.isActive;
                const isPaused = org.isActive && org.callingSuspended;
                const isActive = org.isActive && !org.callingSuspended;

                return (
                  <tr key={org.id} className="hover:bg-slate-800/20 transition">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-200">{org.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">/{org.slug}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{org.industry}</td>
                    <td className="py-3 px-4">
                      {isActive && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 border border-emerald-500/20">
                          <CheckCircle2 className="h-3 w-3" /> Active
                        </span>
                      )}
                      {isPaused && (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-400 border border-amber-500/20 w-fit">
                            <PauseCircle className="h-3 w-3" /> Paused
                          </span>
                          {org.suspensionReason && (
                            <span className="text-[10px] text-amber-400/80 max-w-xs truncate" title={org.suspensionReason}>
                              {org.suspensionReason}
                            </span>
                          )}
                        </div>
                      )}
                      {isDeactivated && (
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-400 border border-red-500/20 w-fit">
                            <XCircle className="h-3 w-3" /> Deactivated
                          </span>
                          {org.deactivationReason && (
                            <span className="text-[10px] text-red-400/80 max-w-xs truncate" title={org.deactivationReason}>
                              {org.deactivationReason}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 text-[11px] text-slate-300">
                        <span title="Agents" className="inline-flex items-center gap-1">
                          <Bot className="h-3 w-3 text-slate-500" /> {org.stats.agentsCount}
                        </span>
                        <span title="Campaigns" className="inline-flex items-center gap-1">
                          <FileText className="h-3 w-3 text-slate-500" /> {org.stats.campaignsCount}
                        </span>
                        <span title="Calls" className="inline-flex items-center gap-1">
                          <PhoneCall className="h-3 w-3 text-slate-500" /> {org.stats.totalCalls} ({org.stats.totalDurationMinutes}m)
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-200 font-medium">
                        Unbilled: ₹{org.stats.unbilledUsageInr.toFixed(2)}
                      </div>
                      {org.stats.outstandingBalanceInr > 0 ? (
                        <div className="text-[11px] text-amber-400 font-semibold">
                          Due: ₹{org.stats.outstandingBalanceInr.toFixed(2)}
                        </div>
                      ) : (
                        <div className="text-[11px] text-emerald-400">All Invoices Settled</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {/* Edit Org */}
                        <button
                          onClick={() => {
                            setShowEditModal(org);
                            setEditForm({
                              name: org.name,
                              legalName: org.legalName,
                              industry: org.industry,
                              telephonyRatePerMin: 3.50,
                              creditLimitInr: 25000,
                            });
                          }}
                          className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 transition"
                          title="Edit Details"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>

                        {/* Pause / Resume Controls */}
                        {isActive && (
                          <button
                            onClick={() => {
                              setShowPauseModal(org);
                              setPauseReason('');
                            }}
                            className="rounded-lg border border-amber-600/30 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 transition"
                          >
                            Pause
                          </button>
                        )}
                        {isPaused && (
                          <button
                            onClick={() => handleResumeOrg(org)}
                            className="rounded-lg border border-emerald-600/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 transition"
                          >
                            Resume
                          </button>
                        )}

                        {/* Deactivate / Reactivate Safeguards */}
                        {!isDeactivated ? (
                          <button
                            onClick={() => {
                              setShowDeactivateModal(org);
                              setDeactivateReason('');
                            }}
                            className="rounded-lg border border-red-900/40 bg-red-950/20 px-2 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-900/30 transition"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            onClick={() => handleReactivateOrg(org)}
                            className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 transition"
                          >
                            Reactivate
                          </button>
                        )}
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

      {/* CREATE ORGANIZATION MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-1">Create New Organization</h3>
            <p className="text-xs text-slate-400 mb-4">
              Provisions an isolated multi-tenant organization and creates its Organization Owner admin.
            </p>

            <form onSubmit={handleCreateOrg} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Organization Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Realty Ventures"
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Legal Company Name</label>
                <input
                  type="text"
                  placeholder="e.g. Apex Realty Private Limited"
                  value={createForm.legalName}
                  onChange={(e) => setCreateForm({ ...createForm, legalName: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Industry</label>
                  <select
                    value={createForm.industry}
                    onChange={(e) => setCreateForm({ ...createForm, industry: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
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
                  <label className="block text-slate-300 font-medium mb-1">Telephony Rate (₹/min)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={createForm.telephonyRatePerMin}
                    onChange={(e) => setCreateForm({ ...createForm, telephonyRatePerMin: parseFloat(e.target.value) })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  Assigned Organization Admin
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Admin Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vikram Sharma"
                    value={createForm.adminFullName}
                    onChange={(e) => setCreateForm({ ...createForm, adminFullName: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Admin Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. admin@apexrealty.in"
                    value={createForm.adminEmail}
                    onChange={(e) => setCreateForm({ ...createForm, adminEmail: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 font-medium text-slate-300 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500 transition"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-800/40 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-3 text-amber-400">
              <PauseCircle className="h-6 w-6" />
              <h3 className="text-base font-bold text-white">Pause Calling Services</h3>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Pausing <span className="font-semibold text-slate-200">"{showPauseModal.name}"</span> prevents all subsequent direct test calls and campaign dispatches. Active calls will conclude normally without unexpected termination.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Reason for Service Pause *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Mandatory regulatory compliance audit / Outstanding ledger verification required"
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-slate-100 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowPauseModal(null)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePauseOrg}
                  disabled={actionLoading || !pauseReason.trim()}
                  className="rounded-xl bg-amber-600 px-4 py-2 font-semibold text-white hover:bg-amber-500 transition disabled:opacity-50"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-800/40 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-3 text-red-400">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-base font-bold text-white">Deactivate Organization</h3>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Deactivating <span className="font-semibold text-slate-200">"{showDeactivateModal.name}"</span> halts all tenant activity. Under compliance safeguards, historical financial records, invoices, and audit logs are <span className="text-emerald-400 font-semibold">strictly preserved</span>.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Deactivation Reason *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Account closure requested by client / Contractual term completion"
                  value={deactivateReason}
                  onChange={(e) => setDeactivateReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-slate-100 focus:border-red-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowDeactivateModal(null)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeactivateOrg}
                  disabled={actionLoading || !deactivateReason.trim()}
                  className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-500 transition disabled:opacity-50"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-3">Edit Organization Details</h3>

            <form onSubmit={handleEditOrg} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Legal Name</label>
                <input
                  type="text"
                  value={editForm.legalName}
                  onChange={(e) => setEditForm({ ...editForm, legalName: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Industry</label>
                <select
                  value={editForm.industry}
                  onChange={(e) => setEditForm({ ...editForm, industry: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Real Estate">Real Estate</option>
                  <option value="Automotive">Automotive</option>
                  <option value="Healthcare">Healthcare</option>
                  <option value="Financial Services">Financial Services</option>
                  <option value="Education">Education</option>
                  <option value="Commercial Services">Commercial Services</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-slate-300 hover:bg-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-500 transition"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
