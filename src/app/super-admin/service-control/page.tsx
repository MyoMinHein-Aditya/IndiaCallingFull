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
import { MetricCardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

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
      <div className="space-y-6 max-w-7xl mx-auto">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <MetricCardSkeleton key={i} />
          ))}
        </div>
        <TableSkeleton rows={8} cols={6} />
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
    <div className="space-y-6 max-w-7xl mx-auto text-slate-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Organization Service Control Matrix
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              Kill-Switch Ready
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Centrally manage tenant operational modes: Active, Paused, Payment Pending, Suspended, or Deactivated.
          </p>
        </div>
        <button
          onClick={loadMatrix}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 shadow-sm transition-colors self-start sm:self-auto"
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
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Status Filter Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          onClick={() => setStatusFilter('ALL')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-sm ${
            statusFilter === 'ALL' ? 'border-[#FF6A00] bg-orange-50/60 ring-1 ring-[#FF6A00]' : 'border-slate-200/80 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">All Tenants</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{counts.total}</p>
        </button>

        <button
          onClick={() => setStatusFilter('ACTIVE')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-sm ${
            statusFilter === 'ACTIVE' ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500' : 'border-slate-200/80 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Active</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{counts.active}</p>
        </button>

        <button
          onClick={() => setStatusFilter('PAUSED')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-sm ${
            statusFilter === 'PAUSED' ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-500' : 'border-slate-200/80 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Paused</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{counts.paused}</p>
        </button>

        <button
          onClick={() => setStatusFilter('PAYMENT_PENDING')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-sm ${
            statusFilter === 'PAYMENT_PENDING' ? 'border-orange-500 bg-orange-50 ring-1 ring-orange-500' : 'border-slate-200/80 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#FF6A00]">Pay Pending</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{counts.paymentPending}</p>
        </button>

        <button
          onClick={() => setStatusFilter('SUSPENDED')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-sm ${
            statusFilter === 'SUSPENDED' ? 'border-rose-500 bg-rose-50 ring-1 ring-rose-500' : 'border-slate-200/80 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Suspended</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{counts.suspended}</p>
        </button>

        <button
          onClick={() => setStatusFilter('DEACTIVATED')}
          className={`rounded-2xl border p-3.5 text-left transition-colors shadow-sm ${
            statusFilter === 'DEACTIVATED' ? 'border-slate-400 bg-slate-100 ring-1 ring-slate-400' : 'border-slate-200/80 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Deactivated</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{counts.deactivated}</p>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Filter organizations by name or slug..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadMatrix()}
          className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-[#FF6A00] focus:outline-none transition-colors shadow-xs"
        />
      </div>

      {/* Matrix Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200 text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Agents / Campaigns</th>
                <th className="py-3 px-4 text-right">Unbilled / Limit</th>
                <th className="py-3 px-4">Status Note</th>
                <th className="py-3 px-4 text-right">Quick Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-900">
              {items.map((org) => {
                const statusStyles: Record<string, string> = {
                  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                  PAUSED: 'bg-amber-50 text-amber-700 border-amber-200',
                  PAYMENT_PENDING: 'bg-orange-50 text-orange-700 border-orange-200',
                  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
                  DEACTIVATED: 'bg-slate-100 text-slate-600 border-slate-200',
                };

                return (
                  <tr key={org.organizationId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#FF6A00] shrink-0" />
                        <div>
                          <p className="font-bold text-slate-900">{org.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{org.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${statusStyles[org.canonicalStatus] || statusStyles.ACTIVE}`}>
                        {org.canonicalStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="font-bold text-slate-900">{org.agentsCount}</span>
                      <span className="text-slate-400"> / </span>
                      <span className="font-bold text-slate-900">{org.campaignsCount}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      <span className={org.unbilledUsageInr >= org.creditLimitInr ? 'text-rose-600 font-bold' : 'text-slate-900'}>
                        ₹{org.unbilledUsageInr.toFixed(0)}
                      </span>
                      <span className="text-slate-400"> / ₹{org.creditLimitInr.toFixed(0)}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 max-w-xs truncate">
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
                            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200 transition-colors shadow-xs"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#FF6A00]" />
                Change Status to {modalTarget.targetStatus}
              </h3>
              <button onClick={() => setModalTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-xs">
              <p className="text-slate-600">
                Are you sure you want to transition <strong className="text-slate-900">{modalTarget.org.name}</strong> from <span className="font-mono text-amber-700 font-bold">{modalTarget.org.canonicalStatus}</span> to <span className="font-mono text-emerald-700 font-bold">{modalTarget.targetStatus}</span>?
              </p>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5">Action Reason / Audit Note *</label>
                <textarea
                  rows={3}
                  placeholder={`Reason for setting to ${modalTarget.targetStatus}...`}
                  value={transitionReason}
                  onChange={(e) => setTransitionReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 placeholder-slate-400 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStatusChange}
                disabled={submitting}
                className="rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] px-4 py-2 text-xs font-bold text-white transition-colors shadow-md shadow-[#FF6A00]/20 disabled:opacity-50"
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
