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
  FileText
} from 'lucide-react';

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

  function renderActionBadge(action: string) {
    if (action === 'ORG_PAUSED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-500/20">
          <PauseCircle className="h-3 w-3" /> SERVICE PAUSED
        </span>
      );
    }
    if (action === 'ORG_RESUMED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 border border-emerald-500/20">
          <CheckCircle2 className="h-3 w-3" /> SERVICE RESUMED
        </span>
      );
    }
    if (action === 'ORG_DEACTIVATED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-red-300 border border-red-500/20">
          <AlertTriangle className="h-3 w-3" /> DEACTIVATED
        </span>
      );
    }
    if (action === 'ORG_REACTIVATED') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 border border-emerald-500/20">
          <CheckCircle2 className="h-3 w-3" /> REACTIVATED
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-300 border border-indigo-500/20">
        <FileText className="h-3 w-3" /> {action}
      </span>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-indigo-400" />
            Platform Regulatory Audit Trail
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Immutable log of Super Admin administrative interventions, pause/resume actions, and deactivations.
          </p>
        </div>
        <button
          onClick={loadAuditLogs}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-200 border border-slate-700 transition self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 font-semibold">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target Organization</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Reason / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/20 transition">
                  <td className="py-3 px-4 whitespace-nowrap text-slate-400 font-mono text-[11px]">
                    {new Date(log.created_at).toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4">{renderActionBadge(log.action)}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-200">{log.target_org_name || log.target_organization_id || 'System-wide'}</div>
                    {log.target_organization_id && (
                      <div className="text-[10px] text-slate-500 font-mono">{log.target_organization_id}</div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-slate-300 font-medium">{log.actor_name || 'Super Admin'}</div>
                    <div className="text-[10px] text-slate-500">{log.actor_email}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-300 max-w-sm">
                    {log.reason || 'Administrative action'}
                  </td>
                </tr>
              ))}

              {logs.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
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
