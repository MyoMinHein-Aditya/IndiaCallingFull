'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Sliders,
  Building2,
  Search,
  RefreshCw,
  PlayCircle,
  PauseCircle,
  ShieldAlert,
  XCircle,
  X,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  Badge,
  Button,
  DataTable,
  Modal,
  FormField,
  Input,
  Textarea,
  EmptyState,
  MetricCardSkeleton,
  TableSkeleton,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';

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

const STATUS_BADGE_VARIANT: Record<
  OrgMatrixItem['canonicalStatus'],
  'success' | 'warning' | 'orange' | 'error' | 'neutral'
> = {
  ACTIVE: 'success',
  PAUSED: 'warning',
  PAYMENT_PENDING: 'orange',
  SUSPENDED: 'error',
  DEACTIVATED: 'neutral',
};

export default function SuperAdminServiceControlPage() {
  const [items, setItems] = useState<OrgMatrixItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [error, setError] = useState<string | null>(null);

  const [modalTarget, setModalTarget] = useState<{
    org: OrgMatrixItem;
    targetStatus: 'ACTIVE' | 'PAUSED' | 'SUSPENDED' | 'DEACTIVATED';
  } | null>(null);
  const [transitionReason, setTransitionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadMatrix = useCallback(async () => {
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error fetching matrix';
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadMatrix();
  }, [loadMatrix]);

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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating status';
      setNotification({ type: 'error', message: msg });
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
    active: items.filter((i) => i.canonicalStatus === 'ACTIVE').length,
    paused: items.filter((i) => i.canonicalStatus === 'PAUSED').length,
    paymentPending: items.filter((i) => i.canonicalStatus === 'PAYMENT_PENDING').length,
    suspended: items.filter((i) => i.canonicalStatus === 'SUSPENDED').length,
    deactivated: items.filter((i) => i.canonicalStatus === 'DEACTIVATED').length,
  };

  const columns: DataTableColumn<OrgMatrixItem>[] = [
    {
      key: 'name',
      header: 'Organization',
      render: (org) => (
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#EA580C] shrink-0" />
          <div>
            <p className="font-semibold text-xs text-[#18181B]">{org.name}</p>
            <p className="text-[11px] text-[#71717A] font-mono">{org.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'canonicalStatus',
      header: 'Status',
      render: (org) => (
        <Badge variant={STATUS_BADGE_VARIANT[org.canonicalStatus]} dot>
          {org.canonicalStatus}
        </Badge>
      ),
    },
    {
      key: 'assets',
      header: 'Agents / Campaigns',
      align: 'center',
      render: (org) => (
        <span className="font-mono text-xs">
          <strong className="text-[#18181B]">{org.agentsCount}</strong>
          <span className="text-[#71717A]"> / </span>
          <strong className="text-[#18181B]">{org.campaignsCount}</strong>
        </span>
      ),
    },
    {
      key: 'usageLimit',
      header: 'Unbilled / Limit',
      align: 'right',
      render: (org) => (
        <span className="font-mono text-xs whitespace-nowrap">
          <span
            className={
              org.unbilledUsageInr >= org.creditLimitInr
                ? 'text-[#DC2626] font-bold'
                : 'text-[#18181B] font-semibold'
            }
          >
            ₹{org.unbilledUsageInr.toFixed(0)}
          </span>
          <span className="text-[#71717A]"> / ₹{org.creditLimitInr.toFixed(0)}</span>
        </span>
      ),
    },
    {
      key: 'suspensionReason',
      header: 'Status Note',
      render: (org) => (
        <span className="text-xs text-[#71717A] max-w-xs truncate block">
          {org.suspensionReason || 'Operating normally within bounds'}
        </span>
      ),
    },
    {
      key: 'controls',
      header: 'Quick Controls',
      align: 'right',
      render: (org) => (
        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
          {org.canonicalStatus !== 'ACTIVE' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalTarget({ org, targetStatus: 'ACTIVE' })}
              className="text-[#15803D] border-[#BBF7D0] bg-[#F0FDF4] hover:bg-[#DCFCE7]"
              leftIcon={<PlayCircle className="h-3 w-3" />}
            >
              Active
            </Button>
          )}
          {org.canonicalStatus === 'ACTIVE' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalTarget({ org, targetStatus: 'PAUSED' })}
              className="text-[#B45309] border-[#FDE68A] bg-[#FFFBEB] hover:bg-[#FEF3C7]"
              leftIcon={<PauseCircle className="h-3 w-3" />}
            >
              Pause
            </Button>
          )}
          {org.canonicalStatus !== 'SUSPENDED' && org.canonicalStatus !== 'DEACTIVATED' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalTarget({ org, targetStatus: 'SUSPENDED' })}
              className="text-[#B91C1C] border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2]"
              leftIcon={<ShieldAlert className="h-3 w-3" />}
            >
              Suspend
            </Button>
          )}
          {org.canonicalStatus !== 'DEACTIVATED' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalTarget({ org, targetStatus: 'DEACTIVATED' })}
              leftIcon={<XCircle className="h-3 w-3" />}
            >
              Deactivate
            </Button>
          )}
        </div>
      ),
    },
  ];

  const filterCards = [
    {
      key: 'ALL',
      label: 'All Tenants',
      count: counts.total,
      labelClass: 'text-[#71717A]',
      activeClass: 'border-[#EA580C] bg-[#FFF7ED] ring-1 ring-[#EA580C]',
    },
    {
      key: 'ACTIVE',
      label: 'Active',
      count: counts.active,
      labelClass: 'text-[#16A34A]',
      activeClass: 'border-[#16A34A] bg-[#F0FDF4] ring-1 ring-[#16A34A]',
    },
    {
      key: 'PAUSED',
      label: 'Paused',
      count: counts.paused,
      labelClass: 'text-[#D97706]',
      activeClass: 'border-[#D97706] bg-[#FFFBEB] ring-1 ring-[#D97706]',
    },
    {
      key: 'PAYMENT_PENDING',
      label: 'Pay Pending',
      count: counts.paymentPending,
      labelClass: 'text-[#EA580C]',
      activeClass: 'border-[#EA580C] bg-[#FFF7ED] ring-1 ring-[#EA580C]',
    },
    {
      key: 'SUSPENDED',
      label: 'Suspended',
      count: counts.suspended,
      labelClass: 'text-[#DC2626]',
      activeClass: 'border-[#DC2626] bg-[#FEF2F2] ring-1 ring-[#DC2626]',
    },
    {
      key: 'DEACTIVATED',
      label: 'Deactivated',
      count: counts.deactivated,
      labelClass: 'text-[#71717A]',
      activeClass: 'border-[#71717A] bg-[#F4F4F5] ring-1 ring-[#71717A]',
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Organization Service Control Matrix"
        subtitle="Centrally manage tenant operational modes: Active, Paused, Payment Pending, Suspended, or Deactivated."
        badge={<Badge variant="warning">Kill-Switch Ready</Badge>}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadMatrix}
            loading={refreshing}
            leftIcon={!refreshing ? <RefreshCw className="h-3.5 w-3.5 text-[#EA580C]" /> : undefined}
          >
            Refresh Matrix
          </Button>
        }
      />

      {notification && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center justify-between ${
            notification.type === 'success'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-current opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Status Filter Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {filterCards.map((fc) => (
          <button
            key={fc.key}
            type="button"
            onClick={() => setStatusFilter(fc.key)}
            className={`rounded-2xl border p-3.5 text-left transition-colors shadow-[0_1px_2px_rgba(24,24,27,0.04)] ${
              statusFilter === fc.key
                ? fc.activeClass
                : 'border-[#E4E4E7] bg-white hover:bg-[#FAFAFA]'
            }`}
          >
            <p className={`text-[10px] font-semibold uppercase tracking-wider ${fc.labelClass}`}>
              {fc.label}
            </p>
            <p className="mt-1 text-xl font-bold font-mono text-[#18181B]">{fc.count}</p>
          </button>
        ))}
      </div>

      {/* Search Input */}
      <Input
        type="text"
        placeholder="Filter organizations by name or slug..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && loadMatrix()}
        leftIcon={<Search className="h-4 w-4" />}
      />

      {/* Matrix DataTable */}
      <DataTable
        columns={columns}
        data={items}
        rowKey={(org) => org.organizationId}
        emptyState={
          <EmptyState
            icon={<Sliders className="w-5 h-5" />}
            title="No organizations match filter"
            description="Adjust your status filter or search query to view tenant controls."
          />
        }
      />

      {/* Confirmation Modal */}
      <Modal
        open={Boolean(modalTarget)}
        onClose={() => setModalTarget(null)}
        size="sm"
        title={
          modalTarget ? (
            <span className="inline-flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#EA580C]" />
              Change Status to {modalTarget.targetStatus}
            </span>
          ) : undefined
        }
      >
        {modalTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-[#71717A] leading-relaxed">
              Are you sure you want to transition{' '}
              <strong className="text-[#18181B]">{modalTarget.org.name}</strong> from{' '}
              <span className="font-mono text-[#D97706] font-semibold">
                {modalTarget.org.canonicalStatus}
              </span>{' '}
              to{' '}
              <span className="font-mono text-[#16A34A] font-semibold">
                {modalTarget.targetStatus}
              </span>
              ?
            </p>

            <FormField label="Action Reason / Audit Note" required>
              <Textarea
                rows={3}
                placeholder={`Reason for setting to ${modalTarget.targetStatus}...`}
                value={transitionReason}
                onChange={(e) => setTransitionReason(e.target.value)}
              />
            </FormField>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#E4E4E7]">
              <Button variant="outline" size="sm" onClick={() => setModalTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={submitting}
                onClick={handleStatusChange}
              >
                {submitting ? 'Applying...' : `Set ${modalTarget.targetStatus}`}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
