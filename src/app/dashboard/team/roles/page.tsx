'use client';

import React from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  ArrowLeft,
  Users,
  Check,
  X as XIcon,
  Crown,
  Key,
} from 'lucide-react';
import { ROLE_PERMISSIONS, UserRole } from '@/lib/auth/rbac';

export default function RolesPage() {
  const roles: Array<{ key: UserRole; title: string; desc: string; isLeader?: boolean }> = [
    {
      key: 'ORGANIZATION_OWNER',
      title: 'Organization Owner',
      desc: 'Full administrative authority, billing controls, tenant deletion, and team ownership.',
      isLeader: true,
    },
    {
      key: 'ORGANIZATION_ADMIN',
      title: 'Administrator',
      desc: 'Operational management across all voice agents, campaigns, leads, and billing top-ups.',
    },
    {
      key: 'MANAGER',
      title: 'Campaign Manager',
      desc: 'Can create and configure agents, upload leads, and start/pause outbound campaigns.',
    },
    {
      key: 'OPERATOR',
      title: 'Calling Operator',
      desc: 'Can trigger calls, view transcripts, listen to recordings, and update lead qualification.',
    },
    {
      key: 'VIEWER',
      title: 'Auditor / Viewer',
      desc: 'Read-only access to campaign analytics, dashboard metrics, and call records.',
    },
  ];

  const permissionCategories = [
    {
      category: 'Agent Studio & AI',
      permissions: [
        { code: 'agent:view', label: 'View AI Voice Agents' },
        { code: 'agent:create', label: 'Create New Voice Agents' },
        { code: 'agent:edit', label: 'Edit & Sync to Voice Cloud' },
        { code: 'agent:delete', label: 'Delete Agents' },
        { code: 'agent:test', label: 'Dispatch Outbound Test Calls' },
      ],
    },
    {
      category: 'Campaigns & Queue',
      permissions: [
        { code: 'campaign:view', label: 'View Calling Campaigns' },
        { code: 'campaign:create', label: 'Create Campaigns' },
        { code: 'campaign:execute', label: 'Start / Pause Call Batches' },
        { code: 'campaign:delete', label: 'Delete Campaigns' },
      ],
    },
    {
      category: 'Lead Management',
      permissions: [
        { code: 'lead:view', label: 'View Leads & Analysis' },
        { code: 'lead:import', label: 'Bulk Import CSV Leads' },
        { code: 'lead:export', label: 'Export Leads & Data' },
        { code: 'lead:delete', label: 'Delete Leads' },
      ],
    },
    {
      category: 'Telephony & Calls',
      permissions: [
        { code: 'call:view', label: 'View Call Logs' },
        { code: 'call:initiate', label: 'Dispatch Outbound Calls' },
        { code: 'call:recording:listen', label: 'Listen to Call Audio' },
        { code: 'call:transcript:view', label: 'Read Speech Transcripts' },
      ],
    },
    {
      category: 'Billing & Wallet',
      permissions: [
        { code: 'billing:view', label: 'View Balance & Telephony Ledger' },
        { code: 'billing:manage', label: 'Top Up Credit Wallet' },
      ],
    },
    {
      category: 'Organization & Admin',
      permissions: [
        { code: 'org:manage:profile', label: 'Update Business Profile' },
        { code: 'org:manage:members', label: 'Invite / Remove Members' },
        { code: 'audit:view', label: 'Inspect Security Audit Logs' },
      ],
    },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Navigation breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-500">
        <Link href="/dashboard/team" className="hover:text-neutral-900 flex items-center gap-1 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Team
        </Link>
        <span>/</span>
        <span className="text-zinc-200">Roles & Permissions</span>
      </div>

      <div className="border-b border-[#E5E7EB] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-purple-400" />
          Role-Based Access Control (RBAC) Matrix
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Cryptographically enforced permissions matrix across the 5 organizational tenant roles.
        </p>
      </div>

      {/* Role Cards Overview */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {roles.map((r) => (
          <div
            key={r.key}
            className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900 mb-1">
                {r.isLeader && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                {r.title}
              </div>
              <p className="text-[11px] text-neutral-500 leading-snug">{r.desc}</p>
            </div>
            <div className="mt-3 text-[10px] font-mono text-neutral-400 uppercase">
              {r.key.replace('ORGANIZATION_', '')}
            </div>
          </div>
        ))}
      </div>

      {/* Permissions Matrix Table */}
      <div className="space-y-6 pt-4">
        {permissionCategories.map((cat, idx) => (
          <div key={idx} className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-sm">
            <div className="bg-[#F4F5F7]/90 px-4 py-2.5 border-b border-[#E5E7EB] font-semibold text-xs text-neutral-900 flex items-center gap-2">
              <Key className="w-3.5 h-3.5 text-brand" />
              {cat.category}
            </div>

            <table className="w-full text-xs text-left">
              <thead className="bg-[#F4F5F7] text-neutral-600 border-b border-[#E5E7EB] text-[10px] uppercase font-semibold">
                <tr>
                  <th className="py-2.5 px-4 w-1/3">Permission</th>
                  {roles.map((r) => (
                    <th key={r.key} className="py-2.5 px-3 text-center">
                      {r.title.replace('Organization ', '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {cat.permissions.map((perm) => (
                  <tr key={perm.code} className="hover:bg-neutral-100/20 text-neutral-700">
                    <td className="py-2.5 px-4 font-medium text-neutral-900">
                      <div>{perm.label}</div>
                      <span className="text-[10px] font-mono text-neutral-400">{perm.code}</span>
                    </td>
                    {roles.map((r) => {
                      const rolePerms = ROLE_PERMISSIONS[r.key] as readonly string[];
                      const granted = rolePerms?.includes(perm.code);
                      return (
                        <td key={r.key} className="py-2.5 px-3 text-center">
                          {granted ? (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-400">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#F4F5F7] text-zinc-600">
                              <XIcon className="w-3 h-3" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
