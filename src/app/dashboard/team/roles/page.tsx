'use client';

import React from 'react';
import Link from 'next/link';
import { Check, X as XIcon, Crown, Key, ShieldCheck, ArrowLeft } from 'lucide-react';
import { ROLE_PERMISSIONS, UserRole } from '@/lib/auth/rbac';
import { PageHeader, Card, CardHeader, CardTitle, Badge, Button } from '@/components/ui';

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
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Role-Based Access Control (RBAC) Matrix"
        subtitle="Cryptographically enforced permissions matrix across the 5 organizational tenant roles."
        breadcrumbs={[
          { label: 'Team Members', href: '/dashboard/team' },
          { label: 'Roles & Permissions' },
        ]}
        badge={
          <Badge variant="orange" icon={<ShieldCheck className="w-3 h-3" />}>
            5 Tenant Roles
          </Badge>
        }
        actions={
          <Link href="/dashboard/team">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
              Back to Team
            </Button>
          </Link>
        }
      />

      {/* Role Cards Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {roles.map((r) => (
          <Card key={r.key} padding="sm" className="flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B] mb-1.5">
                {r.isLeader && <Crown className="w-3.5 h-3.5 text-[#D97706] shrink-0" />}
                <span>{r.title}</span>
              </div>
              <p className="text-xs text-[#71717A] leading-relaxed">{r.desc}</p>
            </div>
            <div className="mt-3 pt-2 border-t border-[#E4E4E7]">
              <Badge variant={r.isLeader ? 'warning' : 'neutral'} className="font-mono">
                {r.key.replace('ORGANIZATION_', '')}
              </Badge>
            </div>
          </Card>
        ))}
      </div>

      {/* Permissions Matrix Tables */}
      <div className="space-y-5">
        {permissionCategories.map((cat, idx) => (
          <Card key={idx} className="overflow-hidden">
            <CardHeader className="bg-[#FAFAFA] py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Key className="w-4 h-4 text-[#EA580C]" />
                {cat.category}
              </CardTitle>
            </CardHeader>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAFAFA] text-[#71717A] border-b border-[#E4E4E7] text-[11px] uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-2.5 px-4 w-1/3 min-w-[200px]">Permission</th>
                    {roles.map((r) => (
                      <th key={r.key} className="py-2.5 px-3 text-center whitespace-nowrap">
                        {r.title.replace('Organization ', '')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]">
                  {cat.permissions.map((perm) => (
                    <tr key={perm.code} className="hover:bg-[#FAFAFA] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#18181B]">{perm.label}</div>
                        <span className="text-[11px] font-mono text-[#71717A]">{perm.code}</span>
                      </td>
                      {roles.map((r) => {
                        const rolePerms = ROLE_PERMISSIONS[r.key] as readonly string[];
                        const granted = rolePerms?.includes(perm.code);
                        return (
                          <td key={r.key} className="py-3 px-3 text-center">
                            {granted ? (
                              <span
                                className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]"
                                aria-label="Granted"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F4F4F5] text-[#A1A1AA]"
                                aria-label="Not granted"
                              >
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
          </Card>
        ))}
      </div>
    </div>
  );
}
