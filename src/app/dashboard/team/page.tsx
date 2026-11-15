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
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#FF6A00] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isOwner = membership.role === 'ORGANIZATION_OWNER';
  const isAdmin = membership.role === 'ORGANIZATION_ADMIN' || isOwner;

  return (
    <div className="flex h-screen bg-[#FAF7F2] overflow-hidden">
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
            <h2 className="text-xl font-bold tracking-tight text-stone-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-purple-600" />
              Team Members &amp; Role-Based Access Control
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              Manage organization memberships, seat permissions, and access privileges.
            </p>
          </div>

          <div className="bg-white border border-[#EBE6DC] rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-[#EBE6DC] flex items-center justify-between">
              <span className="text-sm font-semibold text-stone-900">Active Members ({members.length})</span>
              <span className="text-xs text-stone-400">Tenant-Scoped Isolation</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-stone-500 border-b border-[#EBE6DC] uppercase tracking-wider font-semibold bg-[#FAF7F2]">
                  <tr>
                    <th className="py-3 px-4">Member Name</th>
                    <th className="py-3 px-4">Email Address</th>
                    <th className="py-3 px-4">Assigned Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Joined At</th>
                    {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBE6DC] text-stone-700">
                  {members.map((m) => (
                    <tr key={m.member_id} className="hover:bg-[#FAF7F2] transition-colors">
                      <td className="py-3 px-4 font-semibold text-stone-900 flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#18181B] text-white flex items-center justify-center text-[11px] font-semibold uppercase">
                          {m.full_name?.substring(0, 2) || 'U'}
                        </div>
                        <span>{m.full_name}</span>
                        {m.role === 'ORGANIZATION_OWNER' && (
                          <span className="text-[10px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full font-semibold border border-amber-200">
                            Account Owner
                          </span>
                        )}
                        {m.user_id === user.id && (
                          <span className="text-[10px] bg-[#FFF2E5] text-[#C2410C] px-2 py-0.5 rounded-full font-semibold border border-[#FFD8BF]">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-stone-500">{m.email}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                          m.role === 'ORGANIZATION_OWNER'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : m.role === 'ORGANIZATION_ADMIN'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-stone-100 text-stone-600 border-stone-200'
                        }`}>
                          {m.role.replace('ORGANIZATION_', '')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[#00B853] flex items-center gap-1 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#00B853]" />
                          Active
                        </span>
                      </td>
                      <td className="py-3 px-4 text-stone-400">
                        {new Date(m.created_at).toLocaleDateString()}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right">
                          {m.user_id === user.id ? (
                            <span className="text-stone-400 text-[11px] italic font-medium">Your Role (Locked)</span>
                          ) : m.role === 'ORGANIZATION_OWNER' && !isOwner ? (
                            <span className="text-stone-400 text-[11px] italic">Owner (Protected)</span>
                          ) : (
                            <select
                              disabled={updatingId === m.member_id}
                              value={m.role}
                              onChange={(e) => handleRoleChange(m.member_id, e.target.value as UserRole)}
                              className="bg-[#FAF7F2] border border-[#E2DDD5] rounded-lg px-2.5 py-1 text-xs text-stone-800 focus:outline-none focus:border-[#FF6A00]"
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
