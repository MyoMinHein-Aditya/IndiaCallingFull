'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  RefreshCw,
  Building2,
  User,
  Clock,
  CheckCircle2,
  PauseCircle,
  AlertTriangle,
  FileText,
  Sparkles
} from 'lucide-react';
import { TableSkeleton } from '@/components/ui/Skeleton';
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
  metadata?: any;
  created_at: string;
}

export default function SuperAdminAuditPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function loadAuditLogs() {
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
  }

  useEffect(() => {
    loadAuditLogs();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <TableSkeleton rows={8} cols={5} />
      </div>
    );
  }

  function renderActionBadge(action: string) {
    if (action === 'MANAGED_PROMPT_SUPPORT_CONFIGURED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-[10px] font-bold text-[#FF6A00] border border-orange-200">
          <Sparkles className="h-3 w-3" /> MANAGED PROMPT SUPPORT
        </span>
      );
    }
    if (action === 'ORG_PAUSED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
          <PauseCircle className="h-3 w-3" /> SERVICE PAUSED
        </span>
      );
    }
    if (action === 'ORG_RESUMED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="h-3 w-3" /> SERVICE RESUMED
        </span>
      );
    }
    if (action === 'ORG_DEACTIVATED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
          <AlertTriangle className="h-3 w-3" /> DEACTIVATED
        </span>
      );
    }
    if (action === 'ORG_REACTIVATED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="h-3 w-3" /> REACTIVATED
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 border border-slate-200">
        <FileText className="h-3 w-3 text-slate-400" /> {action}
      </span>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-slate-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-[#FF6A00]" />
            Platform Regulatory Audit Trail
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Immutable log of Super Admin administrative interventions, prompt configurations, pause/resume actions, and deactivations.
          </p>
        </div>
        <button
          onClick={loadAuditLogs}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 shadow-sm transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#FF6A00] ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target Organization</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Reason / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                    {formatNumericDateTime(log.created_at)}
                  </td>
                  <td className="py-3.5 px-4">{renderActionBadge(log.action)}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-900">{log.target_org_name || log.target_organization_id || 'System-wide'}</div>
                    {log.target_organization_id && (
                      <div className="text-[10px] text-slate-400 font-mono">{log.target_organization_id}</div>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-slate-900 font-semibold">{log.actor_name || 'Super Admin'}</div>
                    <div className="text-[10px] text-slate-400">{log.actor_email}</div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 max-w-sm">
                    {log.reason || 'Administrative action'}
                  </td>
                </tr>
              ))}

              {logs.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    No platform audit log entries recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
