'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ShieldCheck, Users, KeyRound } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { UserRole } from '@/lib/auth/rbac';
import {
  PageHeader,
  DataTable,
  Badge,
  Button,
  Select,
  EmptyState,
  TableSkeleton,
  useToast,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';
import { formatEventDate } from '@/lib/utils/dateTime';

interface TeamMember {
  member_id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

const ROLES_LIST: UserRole[] = [
  'ORGANIZATION_OWNER',
  'ORGANIZATION_ADMIN',
  'MANAGER',
  'OPERATOR',
  'VIEWER',
];

function getRoleBadgeVariant(role: UserRole): 'warning' | 'orange' | 'neutral' {
  if (role === 'ORGANIZATION_OWNER') return 'warning';
  if (role === 'ORGANIZATION_ADMIN') return 'orange';
  return 'neutral';
}

export default function TeamPage() {
  const { user, organization, membership, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    if (!organization) return;
    try {
      const memRes = await fetch('/api/organization/members');
      if (memRes.ok) {
        const memData = await memRes.json();
        setMembers(memData.members || []);
      }
    } catch (err: unknown) {
      console.error('Fetch members error:', err);
    } finally {
      setLoading(false);
    }
  }, [organization]);

  useEffect(() => {
    if (organization) {
      fetchMembers();
    }
  }, [organization, fetchMembers]);

  const handleRoleChange = async (memberId: string, newRole: UserRole) => {
    setUpdatingId(memberId);
    try {
      const res = await fetch('/api/organization/members', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId, newRole }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to update member role');
      }

      toast.success('Member role updated successfully');
      await fetchMembers();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating role';
      toast.error(msg);
    } finally {
      setUpdatingId(null);
    }
  };

  if (authLoading || !user || !organization || !membership || loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        <TableSkeleton rows={5} cols={5} />
      </div>
    );
  }

  const isOwner = membership.role === 'ORGANIZATION_OWNER';
  const isAdmin = membership.role === 'ORGANIZATION_ADMIN' || isOwner;

  const columns: DataTableColumn<TeamMember>[] = [
    {
      key: 'full_name',
      header: 'Member',
      render: (m) => (
        <div className="flex items-center gap-2.5 min-w-[200px]">
          <div className="w-8 h-8 rounded-full bg-[#18181B] text-white flex items-center justify-center text-[11px] font-semibold uppercase shrink-0">
            {m.full_name?.substring(0, 2) || 'U'}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-xs text-[#18181B]">{m.full_name}</span>
            {m.role === 'ORGANIZATION_OWNER' && <Badge variant="warning">Owner</Badge>}
            {m.user_id === user.id && <Badge variant="orange">You</Badge>}
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email Address',
      render: (m) => <span className="text-xs text-[#71717A]">{m.email}</span>,
    },
    {
      key: 'role',
      header: 'Assigned Role',
      render: (m) => (
        <Badge variant={getRoleBadgeVariant(m.role)}>
          {m.role.replace('ORGANIZATION_', '')}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: () => (
        <Badge variant="success" dot>
          Active
        </Badge>
      ),
    },
    {
      key: 'created_at',
      header: 'Joined At',
      render: (m) => (
        <span className="text-xs text-[#71717A] whitespace-nowrap">
          {formatEventDate(m.created_at)}
        </span>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            header: 'Role Assignment',
            align: 'right' as const,
            render: (m: TeamMember) => {
              if (m.user_id === user.id) {
                return (
                  <span className="text-[#71717A] text-xs italic">Your Role (Locked)</span>
                );
              }
              if (m.role === 'ORGANIZATION_OWNER' && !isOwner) {
                return (
                  <span className="text-[#71717A] text-xs italic">Owner (Protected)</span>
                );
              }
              return (
                <div className="inline-block w-40 text-left">
                  <Select
                    disabled={updatingId === m.member_id}
                    value={m.role}
                    aria-label={`Change role for ${m.full_name}`}
                    onChange={(e) => handleRoleChange(m.member_id, e.target.value as UserRole)}
                    options={ROLES_LIST.map((r) => ({
                      value: r,
                      label: r.replace('ORGANIZATION_', ''),
                      disabled: r === 'ORGANIZATION_OWNER' && !isOwner,
                    }))}
                  />
                </div>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Team Members & Access Control"
        subtitle="Manage organization memberships, seat permissions, and tenant-scoped access privileges."
        badge={
          <Badge variant="neutral" icon={<ShieldCheck className="w-3 h-3 text-[#EA580C]" />}>
            {members.length} Active {members.length === 1 ? 'Member' : 'Members'}
          </Badge>
        }
        actions={
          <Link href="/dashboard/team/roles">
            <Button variant="outline" size="sm" leftIcon={<KeyRound className="w-3.5 h-3.5" />}>
              View RBAC Matrix
            </Button>
          </Link>
        }
      />

      <DataTable
        columns={columns}
        data={members}
        rowKey={(m) => m.member_id}
        loading={loading}
        emptyState={
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title="No team members found"
            description="Organization members assigned to this workspace will appear here."
          />
        }
      />
    </div>
  );
}
