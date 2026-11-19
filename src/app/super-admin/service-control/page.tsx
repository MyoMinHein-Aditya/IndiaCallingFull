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
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
          <p className="text-xs text-slate-400">Loading Service Control Matrix...</p>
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
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Organization Service Control Matrix</h2>
          <p className="text-xs text-slate-400 mt-1">
            Centrally manage tenant operational modes: Active, Paused, Payment Pending, Suspended, or Deactivated.
          </p>
        </div>
        <button
          onClick={loadMatrix}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:bg-slate-700 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Matrix
        </button>
      </div>

      {notification && (
        <div className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
          notification.type === 'success' ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300' : 'bg-red-950/40 border-red-800 text-red-300'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Status Filter Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          onClick={() => setStatusFilter('ALL')}
          className={`rounded-xl border p-3 text-left transition ${
            statusFilter === 'ALL' ? 'border-indigo-500 bg-indigo-950/30' : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">All Tenants</p>
          <p className="mt-1 text-xl font-black text-white">{counts.total}</p>
        </button>

        <button
          onClick={() => setStatusFilter('ACTIVE')}
          className={`rounded-xl border p-3 text-left transition ${
            statusFilter === 'ACTIVE' ? 'border-emerald-500 bg-emerald-950/30' : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">Active</p>
          <p className="mt-1 text-xl font-black text-white">{counts.active}</p>
        </button>

        <button
          onClick={() => setStatusFilter('PAUSED')}
          className={`rounded-xl border p-3 text-left transition ${
            statusFilter === 'PAUSED' ? 'border-amber-500 bg-amber-950/30' : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">Paused</p>
          <p className="mt-1 text-xl font-black text-white">{counts.paused}</p>
        </button>

        <button
          onClick={() => setStatusFilter('PAYMENT_PENDING')}
          className={`rounded-xl border p-3 text-left transition ${
            statusFilter === 'PAYMENT_PENDING' ? 'border-orange-500 bg-orange-950/30' : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-400">Pay Pending</p>
          <p className="mt-1 text-xl font-black text-white">{counts.paymentPending}</p>
        </button>

        <button
          onClick={() => setStatusFilter('SUSPENDED')}
          className={`rounded-xl border p-3 text-left transition ${
            statusFilter === 'SUSPENDED' ? 'border-rose-500 bg-rose-950/30' : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">Suspended</p>
          <p className="mt-1 text-xl font-black text-white">{counts.suspended}</p>
        </button>

        <button
          onClick={() => setStatusFilter('DEACTIVATED')}
          className={`rounded-xl border p-3 text-left transition ${
            statusFilter === 'DEACTIVATED' ? 'border-slate-500 bg-slate-800/40' : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Deactivated</p>
          <p className="mt-1 text-xl font-black text-white">{counts.deactivated}</p>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-500" />
        <input
          type="text"
          placeholder="Filter organizations by name or slug..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadMatrix()}
          className="w-full rounded-xl border border-slate-800 bg-slate-900/80 pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {/* Matrix Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden backdrop-blur">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 uppercase font-semibold border-b border-slate-800 text-[11px]">
              <tr>
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Agents / Campaigns</th>
                <th className="py-3 px-4 text-right">Unbilled / Limit</th>
                <th className="py-3 px-4">Status Note</th>
                <th className="py-3 px-4 text-right">Quick Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {items.map((org) => {
                const statusStyles: Record<string, string> = {
                  ACTIVE: 'bg-emerald-950/80 text-emerald-400 border-emerald-800',
                  PAUSED: 'bg-amber-950/80 text-amber-400 border-amber-800',
                  PAYMENT_PENDING: 'bg-orange-950/80 text-orange-400 border-orange-800',
                  SUSPENDED: 'bg-rose-950/80 text-rose-400 border-rose-800',
                  DEACTIVATED: 'bg-slate-800 text-slate-400 border-slate-700',
                };

                return (
                  <tr key={org.organizationId} className="hover:bg-slate-800/30 transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                        <div>
                          <p className="font-semibold text-white">{org.name}</p>
                          <p className="text-[10px] text-slate-500 font-mono">{org.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${statusStyles[org.canonicalStatus] || statusStyles.ACTIVE}`}>
                        {org.canonicalStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="font-medium text-white">{org.agentsCount}</span>
                      <span className="text-slate-500"> / </span>
                      <span className="font-medium text-white">{org.campaignsCount}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      <span className={org.unbilledUsageInr >= org.creditLimitInr ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                        ₹{org.unbilledUsageInr.toFixed(0)}
                      </span>
                      <span className="text-slate-500"> / ₹{org.creditLimitInr.toFixed(0)}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 max-w-xs truncate">
                      {org.suspensionReason || 'Operating normally within bounds'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {org.canonicalStatus !== 'ACTIVE' && (
                          <button
                            onClick={() => setModalTarget({ org, targetStatus: 'ACTIVE' })}
                            title="Activate / Resume Organization"
                            className="inline-flex items-center gap-1 rounded bg-emerald-950/60 border border-emerald-800/80 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-900 transition"
                          >
                            <PlayCircle className="h-3 w-3" />
                            Active
                          </button>
                        )}

                        {org.canonicalStatus === 'ACTIVE' && (
                          <button
                            onClick={() => setModalTarget({ org, targetStatus: 'PAUSED' })}
                            title="Pause Calling"
                            className="inline-flex items-center gap-1 rounded bg-amber-950/60 border border-amber-800/80 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-900 transition"
                          >
                            <PauseCircle className="h-3 w-3" />
                            Pause
                          </button>
                        )}

                        {org.canonicalStatus !== 'SUSPENDED' && org.canonicalStatus !== 'DEACTIVATED' && (
                          <button
                            onClick={() => setModalTarget({ org, targetStatus: 'SUSPENDED' })}
                            title="Suspend (Non-payment or Violation)"
                            className="inline-flex items-center gap-1 rounded bg-rose-950/60 border border-rose-800/80 px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-900 transition"
                          >
                            <ShieldAlert className="h-3 w-3" />
                            Suspend
                          </button>
                        )}

                        {org.canonicalStatus !== 'DEACTIVATED' && (
                          <button
                            onClick={() => setModalTarget({ org, targetStatus: 'DEACTIVATED' })}
                            title="Deactivate Organization"
                            className="inline-flex items-center gap-1 rounded bg-slate-800 border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 transition"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sliders className="h-4 w-4 text-indigo-400" />
                Change Status to {modalTarget.targetStatus}
              </h3>
              <button onClick={() => setModalTarget(null)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs">
              <p className="text-slate-300">
                Are you sure you want to transition <strong className="text-white">{modalTarget.org.name}</strong> from <span className="font-mono text-amber-400">{modalTarget.org.canonicalStatus}</span> to <span className="font-mono text-emerald-400">{modalTarget.targetStatus}</span>?
              </p>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Action Reason / Audit Note *</label>
                <textarea
                  rows={3}
                  placeholder={`Reason for setting to ${modalTarget.targetStatus}...`}
                  value={transitionReason}
                  onChange={(e) => setTransitionReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStatusChange}
                disabled={submitting || (modalTarget.targetStatus !== 'ACTIVE' && !transitionReason.trim())}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition disabled:opacity-50"
              >
                {submitting ? 'Applying...' : 'Apply Status'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
