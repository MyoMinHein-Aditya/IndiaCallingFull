'use client';

import React, { useEffect, useState } from 'react';
import {
  Sliders,
  Building2,
  Search,
  RefreshCw,
  PlayCircle,
  PauseCircle,
  ShieldAlert,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  X,
  CreditCard,
  Bot
} from 'lucide-react';

interface OrgMatrixItem {
  organizationId: string;
  name: string;
  slug: string;
  industry: string;
  canonicalStatus: 'ACTIVE' | 'PAUSED' | 'PAYMENT_PENDING' | 'SUSPENDED' | 'DEACTIVATED';
  callingSuspended: boolean;
  isActive: boolean;
  suspensionReason?: string;
  unbilledUsageInr: number;
  outstandingBalanceInr: number;
  creditLimitInr: number;
  agentsCount: number;
  campaignsCount: number;
}

export default function SuperAdminServiceControlPage() {
  const [items, setItems] = useState<OrgMatrixItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [error, setError] = useState<string | null>(null);

  // Transition Modal State
  const [modalTarget, setModalTarget] = useState<{
    org: OrgMatrixItem;
    targetStatus: 'ACTIVE' | 'PAUSED' | 'SUSPENDED' | 'DEACTIVATED';
  } | null>(null);
  const [transitionReason, setTransitionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  async function loadMatrix() {
    try {
      setRefreshing(true);
      setError(null);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await fetch(`/api/super-admin/service-control?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load service control matrix');
      const data = await res.json();
      setItems(data);
    } catch (err: any) {
      setError(err.message || 'Error fetching matrix');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadMatrix();
  }, [statusFilter]);

  async function handleStatusChange() {
    if (!modalTarget) return;
    try {
      setSubmitting(true);
      const res = await fetch('/api/super-admin/service-control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId: modalTarget.org.organizationId,
          targetStatus: modalTarget.targetStatus,
          reason: transitionReason.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to update organization status');
      }

      setNotification({
        type: 'success',
        message: `${modalTarget.org.name} status updated to ${modalTarget.targetStatus}.`,
      });
      setModalTarget(null);
      setTransitionReason('');
      loadMatrix();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-xs text-[#78716C]">Loading Service Control Matrix...</p>
        </div>
      </div>
    );
  }

  const counts = {
    total: items.length,
    active: items.filter(i => i.canonicalStatus === 'ACTIVE').length,
    paused: items.filter(i => i.canonicalStatus === 'PAUSED').length,
    paymentPending: items.filter(i => i.canonicalStatus === 'PAYMENT_PENDING').length,
    suspended: items.filter(i => i.canonicalStatus === 'SUSPENDED').length,
    deactivated: items.filter(i => i.canonicalStatus === 'DEACTIVATED').length,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-[#292524]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E7E0D5] pb-5">
        <div>
          <h2 className="text-xl font-bold text-[#292524] tracking-tight flex items-center gap-2">
            Organization Service Control Matrix
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              Kill-Switch Ready
            </span>
          </h2>
          <p className="text-xs text-[#78716C] mt-1">
            Centrally manage tenant operational modes: Active, Paused, Payment Pending, Suspended, or Deactivated.
          </p>
        </div>
        <button
          onClick={loadMatrix}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#F7F5F0] px-3.5 py-2 text-xs font-semibold text-[#292524] border border-[#E7E0D5] shadow-xs transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#FF6A00] ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Matrix
        </button>
      </div>

      {notification && (
        <div className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
          notification.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="text-stone-400 hover:text-stone-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Status Filter Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          onClick={() => setStatusFilter('ALL')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-xs ${
            statusFilter === 'ALL' ? 'border-[#FF6A00] bg-[#FFF1E6]' : 'border-[#E7E0D5] bg-white hover:bg-[#F7F5F0]'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#78716C]">All Tenants</p>
          <p className="mt-1 text-xl font-bold text-[#292524]">{counts.total}</p>
        </button>

        <button
          onClick={() => setStatusFilter('ACTIVE')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-xs ${
            statusFilter === 'ACTIVE' ? 'border-emerald-500 bg-emerald-50' : 'border-[#E7E0D5] bg-white hover:bg-[#F7F5F0]'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Active</p>
          <p className="mt-1 text-xl font-bold text-[#292524]">{counts.active}</p>
        </button>

        <button
          onClick={() => setStatusFilter('PAUSED')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-xs ${
            statusFilter === 'PAUSED' ? 'border-amber-500 bg-amber-50' : 'border-[#E7E0D5] bg-white hover:bg-[#F7F5F0]'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Paused</p>
          <p className="mt-1 text-xl font-bold text-[#292524]">{counts.paused}</p>
        </button>

        <button
          onClick={() => setStatusFilter('PAYMENT_PENDING')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-xs ${
            statusFilter === 'PAYMENT_PENDING' ? 'border-orange-500 bg-orange-50' : 'border-[#E7E0D5] bg-white hover:bg-[#F7F5F0]'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-orange-700">Pay Pending</p>
          <p className="mt-1 text-xl font-bold text-[#292524]">{counts.paymentPending}</p>
        </button>

        <button
          onClick={() => setStatusFilter('SUSPENDED')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-xs ${
            statusFilter === 'SUSPENDED' ? 'border-rose-500 bg-rose-50' : 'border-[#E7E0D5] bg-white hover:bg-[#F7F5F0]'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Suspended</p>
          <p className="mt-1 text-xl font-bold text-[#292524]">{counts.suspended}</p>
        </button>

        <button
          onClick={() => setStatusFilter('DEACTIVATED')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-xs ${
            statusFilter === 'DEACTIVATED' ? 'border-stone-500 bg-stone-100' : 'border-[#E7E0D5] bg-white hover:bg-[#F7F5F0]'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Deactivated</p>
          <p className="mt-1 text-xl font-bold text-[#292524]">{counts.deactivated}</p>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#78716C]" />
        <input
          type="text"
          placeholder="Filter organizations by name or slug..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadMatrix()}
          className="w-full rounded-xl border border-[#E7E0D5] bg-white pl-10 pr-4 py-2 text-xs text-[#292524] placeholder-stone-400 focus:border-[#FF6A00] focus:outline-none transition-colors"
        />
      </div>

      {/* Matrix Table */}
      <div className="rounded-2xl border border-[#E7E0D5] bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F5F0] text-[#78716C] uppercase font-bold border-b border-[#E7E0D5] text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Agents / Campaigns</th>
                <th className="py-3 px-4 text-right">Unbilled / Limit</th>
                <th className="py-3 px-4">Status Note</th>
                <th className="py-3 px-4 text-right">Quick Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D5] text-[#292524]">
              {items.map((org) => {
                const statusStyles: Record<string, string> = {
                  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                  PAUSED: 'bg-amber-50 text-amber-700 border-amber-200',
                  PAYMENT_PENDING: 'bg-orange-50 text-orange-700 border-orange-200',
                  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
                  DEACTIVATED: 'bg-stone-100 text-stone-600 border-stone-200',
                };

                return (
                  <tr key={org.organizationId} className="hover:bg-[#FAF7F2] transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#FF6A00] shrink-0" />
                        <div>
                          <p className="font-bold text-[#292524]">{org.name}</p>
                          <p className="text-[10px] text-[#78716C] font-mono">{org.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${statusStyles[org.canonicalStatus] || statusStyles.ACTIVE}`}>
                        {org.canonicalStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="font-bold text-[#292524]">{org.agentsCount}</span>
                      <span className="text-[#78716C]"> / </span>
                      <span className="font-bold text-[#292524]">{org.campaignsCount}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      <span className={org.unbilledUsageInr >= org.creditLimitInr ? 'text-rose-600 font-bold' : 'text-[#292524]'}>
                        ₹{org.unbilledUsageInr.toFixed(0)}
                      </span>
                      <span className="text-[#78716C]"> / ₹{org.creditLimitInr.toFixed(0)}</span>
                    </td>
                    <td className="py-3.5 px-4 text-[#78716C] max-w-xs truncate">
                      {org.suspensionReason || 'Operating normally within bounds'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {org.canonicalStatus !== 'ACTIVE' && (
                          <button
                            onClick={() => setModalTarget({ org, targetStatus: 'ACTIVE' })}
                            title="Activate / Resume Organization"
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 transition-colors shadow-xs"
                          >
                            <PlayCircle className="h-3 w-3" />
                            Active
                          </button>
                        )}

                        {org.canonicalStatus === 'ACTIVE' && (
                          <button
                            onClick={() => setModalTarget({ org, targetStatus: 'PAUSED' })}
                            title="Pause Calling"
                            className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-700 hover:bg-amber-100 transition-colors shadow-xs"
                          >
                            <PauseCircle className="h-3 w-3" />
                            Pause
                          </button>
                        )}

                        {org.canonicalStatus !== 'SUSPENDED' && org.canonicalStatus !== 'DEACTIVATED' && (
                          <button
                            onClick={() => setModalTarget({ org, targetStatus: 'SUSPENDED' })}
                            title="Suspend (Non-payment or Violation)"
                            className="inline-flex items-center gap-1 rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 transition-colors shadow-xs"
                          >
                            <ShieldAlert className="h-3 w-3" />
                            Suspend
                          </button>
                        )}

                        {org.canonicalStatus !== 'DEACTIVATED' && (
                          <button
                            onClick={() => setModalTarget({ org, targetStatus: 'DEACTIVATED' })}
                            title="Deactivate Organization"
                            className="inline-flex items-center gap-1 rounded-xl bg-stone-100 border border-stone-200 px-2.5 py-1 text-[11px] font-bold text-stone-600 hover:bg-stone-200 transition-colors shadow-xs"
                          >
                            <XCircle className="h-3 w-3" />
                            Deactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal */}
      {modalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E0D5] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#E7E0D5]">
              <h3 className="text-base font-bold text-[#292524] flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#FF6A00]" />
                Change Status to {modalTarget.targetStatus}
              </h3>
              <button onClick={() => setModalTarget(null)} className="text-stone-400 hover:text-stone-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs">
              <p className="text-[#57534E]">
                Are you sure you want to transition <strong className="text-[#292524]">{modalTarget.org.name}</strong> from <span className="font-mono text-amber-600 font-bold">{modalTarget.org.canonicalStatus}</span> to <span className="font-mono text-emerald-600 font-bold">{modalTarget.targetStatus}</span>?
              </p>

              <div>
                <label className="block text-[#292524] font-semibold mb-1.5">Action Reason / Audit Note *</label>
                <textarea
                  rows={3}
                  placeholder={`Reason for setting to ${modalTarget.targetStatus}...`}
                  value={transitionReason}
                  onChange={(e) => setTransitionReason(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E0D5] bg-white p-3 text-[#292524] placeholder-stone-400 focus:border-[#FF6A00] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E7E0D5]">
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="rounded-xl border border-[#E7E0D5] bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#57534E] hover:bg-stone-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStatusChange}
                disabled={submitting}
                className="rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-4 py-2 text-xs font-bold text-white transition-colors shadow-md shadow-[#FF6A00]/20 disabled:opacity-50"
              >
                {submitting ? 'Applying...' : `Set ${modalTarget.targetStatus}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
