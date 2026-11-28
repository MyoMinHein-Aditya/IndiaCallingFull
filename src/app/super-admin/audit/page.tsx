'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldAlert,
  RefreshCw,
  CheckCircle2,
  PauseCircle,
  AlertTriangle,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  PageHeader,
  DataTable,
  Badge,
  Button,
  EmptyState,
  TableSkeleton,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';
import { formatNumericDateTime } from '@/lib/utils/dateTime';

interface AuditLogItem {
  id: string;
  actor_user_id: string;
  actor_name?: string;
  actor_email?: string;
  action: string;
  target_organization_id?: string;
  target_org_name?: string;
  reason?: string;
  metadata?: unknown;
  created_at: string;
}

function renderActionBadge(action: string) {
  if (action === 'MANAGED_PROMPT_SUPPORT_CONFIGURED') {
    return (
      <Badge variant="orange" icon={<Sparkles className="h-3 w-3" />}>
        MANAGED PROMPT SUPPORT
      </Badge>
    );
  }
  if (action === 'ORG_PAUSED') {
    return (
      <Badge variant="warning" icon={<PauseCircle className="h-3 w-3" />}>
        SERVICE PAUSED
      </Badge>
    );
  }
  if (action === 'ORG_RESUMED') {
    return (
      <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
        SERVICE RESUMED
      </Badge>
    );
  }
  if (action === 'ORG_DEACTIVATED') {
    return (
      <Badge variant="error" icon={<AlertTriangle className="h-3 w-3" />}>
        DEACTIVATED
      </Badge>
    );
  }
  if (action === 'ORG_REACTIVATED') {
    return (
      <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
        REACTIVATED
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" icon={<FileText className="h-3 w-3" />}>
      {action}
    </Badge>
  );
}

export default function SuperAdminAuditPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAuditLogs = useCallback(async () => {
    try {
      setRefreshing(true);
      const res = await fetch('/api/super-admin/audit?limit=100');
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } catch (e) {
      console.error('Failed to load audit logs:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <TableSkeleton rows={8} cols={5} />
      </div>
    );
  }

  const columns: DataTableColumn<AuditLogItem>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (log) => (
        <span className="whitespace-nowrap text-[#71717A] font-mono text-xs">
          {formatNumericDateTime(log.created_at)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (log) => renderActionBadge(log.action),
    },
    {
      key: 'target_org_name',
      header: 'Target Organization',
      render: (log) => (
        <div>
          <div className="font-semibold text-xs text-[#18181B]">
            {log.target_org_name || log.target_organization_id || 'System-wide'}
          </div>
          {log.target_organization_id && (
            <div className="text-[11px] text-[#71717A] font-mono">
              {log.target_organization_id}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actor_name',
      header: 'Actor',
      render: (log) => (
        <div>
          <div className="text-xs text-[#18181B] font-semibold">
            {log.actor_name || 'Super Admin'}
          </div>
          <div className="text-[11px] text-[#71717A]">{log.actor_email}</div>
        </div>
      ),
    },
    {
      key: 'reason',
      header: 'Reason / Notes',
      render: (log) => (
        <span className="text-xs text-[#71717A] max-w-sm block">
          {log.reason || 'Administrative action'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Platform Regulatory Audit Trail"
        subtitle="Immutable log of Super Admin administrative interventions, prompt configurations, pause/resume actions, and deactivations."
        badge={
          <Badge variant="orange" icon={<ShieldAlert className="h-3 w-3" />}>
            Immutable Ledger
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadAuditLogs}
            loading={refreshing}
            leftIcon={!refreshing ? <RefreshCw className="h-3.5 w-3.5 text-[#EA580C]" /> : undefined}
          >
            Refresh
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={logs}
        rowKey={(log) => log.id}
        loading={refreshing && logs.length === 0}
        emptyState={
          <EmptyState
            icon={<ShieldAlert className="w-5 h-5" />}
            title="No platform audit log entries recorded yet"
            description="Administrative interventions and service transitions are logged here automatically."
          />
        }
      />
    </div>
  );
}
