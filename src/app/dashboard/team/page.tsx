'use client';

import React, { useState, useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/components/auth/AuthProvider';
import { UserRole } from '@/lib/auth/rbac';

const ROLES_LIST: UserRole[] = [
  'ORGANIZATION_OWNER',
  'ORGANIZATION_ADMIN',
  'MANAGER',
  'OPERATOR',
  'VIEWER',
];

export default function TeamPage() {
  const { user, organization, membership, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');

  const fetchMembers = async () => {
    if (!organization) return;
    try {
      const memRes = await fetch('/api/organization/members');
      if (memRes.ok) {
        const memData = await memRes.json();
        setMembers(memData.members);
      }
    } catch (err: any) {
      console.error('Fetch members error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (organization) {
      fetchMembers();
    }
  }, [organization]);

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
    } catch (err: any) {
      toast.error(err.message || 'Error updating role');
    } finally {
      setUpdatingId(null);
    }
  };

  if (authLoading || !user || !organization || !membership || loading) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isOwner = membership.role === 'ORGANIZATION_OWNER';
  const isAdmin = membership.role === 'ORGANIZATION_ADMIN' || isOwner;

  return (
    <div className="flex h-screen bg-[#0A0A0A] overflow-hidden">
      <Sidebar
        user={user}
        organization={organization}
        role={membership.role}
        permissions={membership.permissions}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          organization={organization}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
        />

        <main className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-6">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-purple-400" />
              Team Members & Role-Based Access Control
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Manage organization memberships, seat permissions, and access privileges.
            </p>
          </div>

          <div className="bg-[#121214] border border-zinc-800/80 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Active Members ({members.length})</span>
              <span className="text-xs text-zinc-500">Tenant-Scoped Isolation</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-zinc-500 border-b border-zinc-800/80 uppercase tracking-wider font-semibold bg-zinc-900/40">
                  <tr>
                    <th className="py-3 px-4">Member Name</th>
                    <th className="py-3 px-4">Email Address</th>
                    <th className="py-3 px-4">Assigned Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Joined At</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/50 text-zinc-300">
                  {members.map((m) => (
                    <tr key={m.member_id} className="hover:bg-zinc-900/30">
                      <td className="py-3 px-4 font-medium text-white flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-[11px] font-semibold uppercase text-zinc-200">
                          {m.full_name?.substring(0, 2) || 'U'}
                        </div>
                        <span>{m.full_name}</span>
                        {m.user_id === user.id && (
                          <span className="text-[10px] bg-brand/10 text-brand px-1.5 py-0.2 rounded font-semibold border border-brand/20">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-zinc-400">{m.email}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          m.role === 'ORGANIZATION_OWNER'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : m.role === 'ORGANIZATION_ADMIN'
                            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}>
                          {m.role.replace('ORGANIZATION_', '')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-emerald-400 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          Active
                        </span>
                      </td>
                      <td className="py-3 px-4 text-zinc-500">
                        {new Date(m.created_at).toLocaleDateString()}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right">
                          {m.role === 'ORGANIZATION_OWNER' && !isOwner ? (
                            <span className="text-zinc-600 text-[11px] italic">Protected</span>
                          ) : (
                            <select
                              disabled={updatingId === m.member_id}
                              value={m.role}
                              onChange={(e) => handleRoleChange(m.member_id, e.target.value as UserRole)}
                              className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-brand"
                            >
                              {ROLES_LIST.map((r) => (
                                <option key={r} value={r} disabled={r === 'ORGANIZATION_OWNER' && !isOwner}>
                                  {r.replace('ORGANIZATION_', '')}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
