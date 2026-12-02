'use client';

import React from 'react';
import Link from 'next/link';
import { Check, Minus, ArrowLeft } from 'lucide-react';
import { ROLE_PERMISSIONS, PERMISSIONS, UserRole, Permission, rolePolicy } from '@/lib/auth/rbac';
import { useAuth } from '@/components/auth/AuthProvider';
import { PageHeader, Card, Badge, Button } from '@/components/ui';

const ROLES: Array<{ key: UserRole; title: string; desc: string }> = [
  {
    key: 'ORGANIZATION_OWNER',
    title: 'Owner',
    desc: 'Everything, including legal settings and assigning Admin or Owner. Always has every permission.',
  },
  {
    key: 'ORGANIZATION_ADMIN',
    title: 'Admin',
    desc: 'Runs the workspace day to day: agents, campaigns, leads, billing and members.',
  },
  {
    key: 'MANAGER',
    title: 'Manager',
    desc: 'Builds agents, imports leads and runs campaigns. Can view billing.',
  },
  {
    key: 'OPERATOR',
    title: 'Operator',
    desc: 'Places calls, listens to recordings and updates leads.',
  },
  {
    key: 'VIEWER',
    title: 'Viewer',
    desc: 'Read-only access to agents, campaigns, calls, leads, analytics and billing.',
  },
];

// Human labels for every permission defined in src/lib/auth/rbac.ts.
const PERMISSION_LABELS: Record<Permission, string> = {
  [PERMISSIONS.ORG_MANAGE_PROFILE]: 'Edit organization profile',
  [PERMISSIONS.ORG_MANAGE_LEGAL]: 'Edit legal and compliance details',
  [PERMISSIONS.ORG_MANAGE_MEMBERS]: 'Manage members',
  [PERMISSIONS.ORG_MANAGE_ROLES]: 'Change member roles',
  [PERMISSIONS.ORG_VIEW_MEMBERS]: 'View team members',
  [PERMISSIONS.AGENT_CREATE]: 'Create agents',
  [PERMISSIONS.AGENT_UPDATE]: 'Edit agents',
  [PERMISSIONS.AGENT_DELETE]: 'Delete agents',
  [PERMISSIONS.AGENT_SYNC]: 'Sync agents to the voice platform',
  [PERMISSIONS.AGENT_VIEW]: 'View agents',
  [PERMISSIONS.CAMPAIGN_CREATE]: 'Create campaigns',
  [PERMISSIONS.CAMPAIGN_UPDATE]: 'Edit campaigns',
  [PERMISSIONS.CAMPAIGN_DISPATCH]: 'Start and pause campaigns',
  [PERMISSIONS.CAMPAIGN_VIEW]: 'View campaigns',
  [PERMISSIONS.CALL_DISPATCH]: 'Place calls',
  [PERMISSIONS.CALL_VIEW]: 'View call history',
  [PERMISSIONS.RECORDING_VIEW]: 'Listen to recordings',
  [PERMISSIONS.RECORDING_DOWNLOAD]: 'Download recordings',
  [PERMISSIONS.LEAD_IMPORT]: 'Import leads',
  [PERMISSIONS.LEAD_EXPORT]: 'Export leads',
  [PERMISSIONS.LEAD_VIEW]: 'View leads',
  [PERMISSIONS.LEAD_UPDATE]: 'Update leads',
  [PERMISSIONS.ANALYTICS_VIEW]: 'View analytics',
  [PERMISSIONS.BILLING_VIEW]: 'View wallet, usage and invoices',
  [PERMISSIONS.BILLING_MANAGE]: 'Manage billing and top-ups',
  [PERMISSIONS.KNOWLEDGE_MANAGE]: 'Manage knowledge base',
  [PERMISSIONS.KNOWLEDGE_VIEW]: 'View knowledge base',
  [PERMISSIONS.AUDIT_VIEW]: 'View audit logs',
};

const GROUPS: Array<{ prefix: string; title: string }> = [
  { prefix: 'org:', title: 'Organization and team' },
  { prefix: 'agent:', title: 'Agents' },
  { prefix: 'campaign:', title: 'Campaigns' },
  { prefix: 'call:', title: 'Calls and recordings' },
  { prefix: 'recording:', title: 'Calls and recordings' },
  { prefix: 'lead:', title: 'Leads' },
  { prefix: 'analytics:', title: 'Analytics' },
  { prefix: 'billing:', title: 'Billing' },
  { prefix: 'knowledge:', title: 'Knowledge base' },
  { prefix: 'audit:', title: 'Audit' },
];

function groupPermissions() {
  const all = Object.values(PERMISSIONS) as Permission[];
  const map = new Map<string, Permission[]>();
  for (const p of all) {
    const g = GROUPS.find((x) => p.startsWith(x.prefix))?.title || 'Other';
    if (!map.has(g)) map.set(g, []);
    map.get(g)!.push(p);
  }
  return Array.from(map.entries());
}

export default function RolesPage() {
  const { membership } = useAuth();
  const groups = groupPermissions();

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Roles and permissions"
        subtitle="What each role can do in this workspace. The same rules are enforced by the server on every request."
        breadcrumbs={[{ label: 'Team', href: '/dashboard/team' }, { label: 'Roles and permissions' }]}
        actions={
          <Link href="/dashboard/team">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />}>
              Back to team
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {ROLES.map((r) => {
          const isMine = membership?.role === r.key;
          return (
            <Card key={r.key} padding="sm" className={isMine ? 'border-[#D6CCB9] bg-[#FAF7F0]' : undefined}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg text-[#17150F]">{r.title}</h2>
                {isMine && <Badge variant="orange">Your role</Badge>}
              </div>
              <p className="mt-1.5 text-xs text-[#6E6556] leading-relaxed">{r.desc}</p>
              <p className="mt-3 text-[11px] text-[#A3998A] tabular-nums">
                {r.key === 'ORGANIZATION_OWNER'
                  ? 'All permissions'
                  : `${ROLE_PERMISSIONS[r.key].length} of ${Object.keys(PERMISSIONS).length} permissions`}
              </p>
            </Card>
          );
        })}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[640px]">
            <caption className="sr-only">Permission matrix by role</caption>
            <thead className="bg-[#FAF7F0] text-[#6E6556] border-b border-[#E6DFD1]">
              <tr>
                <th scope="col" className="py-3 px-4 font-medium text-xs min-w-[220px]">
                  Permission
                </th>
                {ROLES.map((r) => (
                  <th scope="col" key={r.key} className="py-3 px-3 text-center font-medium text-xs whitespace-nowrap">
                    {r.title}
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map(([title, perms]) => (
              <tbody key={title} className="border-b border-[#E6DFD1] last:border-b-0">
                <tr>
                  <th
                    scope="colgroup"
                    colSpan={ROLES.length + 1}
                    className="pt-4 pb-2 px-4 text-left text-[13px] font-semibold text-[#17150F]"
                  >
                    {title}
                  </th>
                </tr>
                {perms.map((perm) => (
                  <tr key={perm} className="hover:bg-[#FAF7F0] transition-colors">
                    <th scope="row" className="py-2.5 px-4 font-normal text-left">
                      <span className="block text-[13px] text-[#17150F]">{PERMISSION_LABELS[perm] || perm}</span>
                      <span className="text-[11px] font-mono text-[#A3998A]">{perm}</span>
                    </th>
                    {ROLES.map((r) => {
                      const granted = rolePolicy.hasPermission(r.key, perm);
                      return (
                        <td key={r.key} className="py-2.5 px-3 text-center">
                          {granted ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#EEF7EF] text-[#138A4B]">
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span className="sr-only">Allowed</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-6 h-6 text-[#D6CCB9]">
                              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span className="sr-only">Not allowed</span>
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </Card>

      <p className="text-xs text-[#6E6556] leading-relaxed">
        Source of truth: the role permission map in the server code. Individual members can also be granted extra
        permissions, which are not shown here.
      </p>
    </div>
  );
}
