'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Users, KeyRound, Link2, Copy, Check, AlertTriangle, Info, UserPlus, UserMinus } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { UserRole, PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';
import {
  PageHeader,
  DataTable,
  Badge,
  Button,
  Select,
  EmptyState,
  TableSkeleton,
  Modal,
  FormField,
  Input,
  useToast,
  useConfirm,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';
import { formatEventDate, formatEventDateTime } from '@/lib/utils/dateTime';

interface TeamMember {
  member_id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active?: boolean;
  created_at: string;
}

interface InviteResult {
  url: string;
  expiresAt?: string;
  email: string;
}

interface ResetLinkState {
  member: TeamMember;
  status: 'loading' | 'ready' | 'error';
  url?: string;
  expiresAt?: string;
  error?: string;
}

const ROLES_LIST: UserRole[] = [
  'ORGANIZATION_OWNER',
  'ORGANIZATION_ADMIN',
  'MANAGER',
  'OPERATOR',
  'VIEWER',
];

const ROLE_LABELS: Record<UserRole, string> = {
  ORGANIZATION_OWNER: 'Owner',
  ORGANIZATION_ADMIN: 'Admin',
  MANAGER: 'Manager',
  OPERATOR: 'Operator',
  VIEWER: 'Viewer',
};

function getRoleBadgeVariant(role: UserRole): 'orange' | 'info' | 'neutral' {
  if (role === 'ORGANIZATION_OWNER') return 'orange';
  if (role === 'ORGANIZATION_ADMIN') return 'info';
  return 'neutral';
}

function initials(name?: string) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'U';
}

function resetLinkErrorMessage(status: number, body: { message?: string; error?: string }) {
  if (status === 404) {
    return body.message || body.error || 'Reset links are not available yet on this server, or the member was not found.';
  }
  if (status === 401) return 'Your session has expired. Sign in again and retry.';
  if (status === 403) return body.message || body.error || 'Your role is not allowed to create a reset link for this member.';
  if (status === 429) return 'Too many reset links were requested. Wait a few minutes and try again.';
  return body.message || body.error || 'The reset link could not be created. Try again in a moment.';
}

export default function TeamPage() {
  const { user, organization, membership, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [resetLink, setResetLink] = useState<ResetLinkState | null>(null);
  const [copied, setCopied] = useState(false);
  const { confirm } = useConfirm();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState<{ email: string; fullName: string; role: UserRole }>({
    email: '',
    fullName: '',
    role: 'OPERATOR',
  });
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteResult, setInviteResult] = useState<InviteResult | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    if (!organization) return;
    try {
      const memRes = await fetch('/api/organization/members');
      const memData = await memRes.json().catch(() => ({}));
      if (memRes.ok) {
        setMembers(memData.members || []);
        setLoadError(null);
      } else {
        setLoadError(memData.message || memData.error || 'Team members could not be loaded.');
      }
    } catch (err: unknown) {
      console.error('Fetch members error:', err);
      setLoadError('Team members could not be loaded. Check your connection and refresh.');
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

      toast.success('Role updated');
      await fetchMembers();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating role';
      toast.error(msg);
    } finally {
      setUpdatingId(null);
    }
  };

  const openInvite = () => {
    setInviteForm({ email: '', fullName: '', role: 'OPERATOR' });
    setInviteError(null);
    setInviteResult(null);
    setInviteCopied(false);
    setInviteOpen(true);
  };

  const submitInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviting(true);
    try {
      const res = await fetch('/api/organization/members/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inviteForm.email.trim(),
          fullName: inviteForm.fullName.trim(),
          role: inviteForm.role,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.inviteUrl) {
        if (res.status === 409) {
          setInviteError(body.message || 'An account with this email already exists.');
        } else if (res.status === 403) {
          setInviteError(body.message || 'Your role cannot invite someone with this role.');
        } else if (res.status === 400) {
          setInviteError(body.message || body.error || 'Check the name, email and role, then try again.');
        } else if (res.status === 404) {
          setInviteError('Inviting members is not available on this server yet.');
        } else {
          setInviteError(body.message || body.error || 'The invitation could not be created. Try again.');
        }
        return;
      }
      setInviteResult({ url: body.inviteUrl, expiresAt: body.expiresAt, email: inviteForm.email.trim() });
      fetchMembers();
    } catch {
      setInviteError('The invitation could not be created. Check your connection and try again.');
    } finally {
      setInviting(false);
    }
  };

  const copyInvite = async () => {
    if (!inviteResult) return;
    try {
      await navigator.clipboard.writeText(inviteResult.url);
      setInviteCopied(true);
      toast.success('Invite link copied');
    } catch {
      toast.error('Copy failed. Select the link and copy it manually.');
    }
  };

  const removeMember = async (member: TeamMember) => {
    const ok = await confirm({
      title: `Remove ${member.full_name || member.email}?`,
      message: 'They lose access to this workspace straight away. Their past calls and records stay.',
      confirmText: 'Remove member',
      variant: 'danger',
    });
    if (!ok) return;
    setRemovingId(member.member_id);
    try {
      const res = await fetch(`/api/organization/members/${encodeURIComponent(member.user_id)}`, {
        method: 'DELETE',
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 404 || res.status === 405) {
          throw new Error(body.message || 'Removing members is not available on this server yet.');
        }
        throw new Error(body.message || body.error || 'The member could not be removed.');
      }
      toast.success('Member removed');
      await fetchMembers();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'The member could not be removed.');
    } finally {
      setRemovingId(null);
    }
  };

  const createResetLink = async (member: TeamMember) => {
    setCopied(false);
    setResetLink({ member, status: 'loading' });
    try {
      const res = await fetch(`/api/organization/members/${encodeURIComponent(member.user_id)}/reset-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.url) {
        setResetLink({
          member,
          status: 'error',
          error: res.ok ? 'The server did not return a link.' : resetLinkErrorMessage(res.status, body),
        });
        return;
      }
      setResetLink({ member, status: 'ready', url: body.url, expiresAt: body.expiresAt });
    } catch {
      setResetLink({
        member,
        status: 'error',
        error: 'The reset link could not be created. Check your connection and try again.',
      });
    }
  };

  const copyResetLink = async () => {
    if (!resetLink?.url) return;
    try {
      await navigator.clipboard.writeText(resetLink.url);
      setCopied(true);
      toast.success('Link copied');
    } catch {
      toast.error('Copy failed. Select the link and copy it manually.');
    }
  };

  if (authLoading || !user || !organization || !membership || loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        <TableSkeleton rows={5} cols={5} />
      </div>
    );
  }

  const myRole = membership.role;
  const myCustom = membership.permissions || [];
  const isOwner = myRole === 'ORGANIZATION_OWNER';
  // Mirrors the backend: PATCH /api/organization/members requires org:manage_roles.
  const canChangeRoles = rolePolicy.hasPermission(myRole, PERMISSIONS.ORG_MANAGE_ROLES, myCustom);
  // Invites, removal and reset links need org:manage_members (owners and admins).
  const canManageMembers = rolePolicy.hasPermission(myRole, PERMISSIONS.ORG_MANAGE_MEMBERS, myCustom);
  const canCreateResetLinks = canManageMembers;
  const showActions = canChangeRoles || canManageMembers;
  // Mirrors the invite API: admins can invite up to Manager; only the owner can invite admins.
  const invitableRoles: UserRole[] = (['ORGANIZATION_ADMIN', 'MANAGER', 'OPERATOR', 'VIEWER'] as UserRole[]).filter(
    (r) => r !== 'ORGANIZATION_ADMIN' || isOwner
  );

  const activeCount = members.filter((m) => m.is_active !== false).length;

  const columns: DataTableColumn<TeamMember>[] = [
    {
      key: 'full_name',
      header: 'Member',
      render: (m) => (
        <div className="flex items-center gap-3 min-w-[220px]">
          <div
            className="w-8 h-8 rounded-full bg-[#EDE6D8] border border-[#E6DFD1] text-[#17150F] flex items-center justify-center text-[11px] font-semibold shrink-0"
            aria-hidden="true"
          >
            {initials(m.full_name)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-medium text-[13px] text-[#17150F]">{m.full_name || 'Unnamed member'}</span>
              {m.user_id === user.id && <Badge variant="neutral">You</Badge>}
            </div>
            <span className="block text-xs text-[#6E6556] truncate">{m.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (m) => <Badge variant={getRoleBadgeVariant(m.role)}>{ROLE_LABELS[m.role] || m.role}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) =>
        m.is_active === false ? (
          <Badge variant="neutral" dot>
            Not active
          </Badge>
        ) : (
          <Badge variant="success" dot>
            Active
          </Badge>
        ),
    },
    {
      key: 'created_at',
      header: 'Joined',
      render: (m) => (
        <span className="text-xs text-[#6E6556] whitespace-nowrap tabular-nums">{formatEventDate(m.created_at)}</span>
      ),
    },
    ...(showActions
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            render: (m: TeamMember) => {
              const isSelf = m.user_id === user.id;
              const protectedOwner = m.role === 'ORGANIZATION_OWNER' && !isOwner;
              if (isSelf) {
                return <span className="text-xs text-[#A3998A]">Your own access</span>;
              }
              if (protectedOwner) {
                return <span className="text-xs text-[#A3998A]">Only the owner can change this</span>;
              }
              return (
                <div className="flex items-center justify-end gap-2">
                  {canChangeRoles && (
                    <div className="w-36 text-left">
                      <Select
                        disabled={updatingId === m.member_id}
                        value={m.role}
                        aria-label={`Change role for ${m.full_name}`}
                        onChange={(e) => handleRoleChange(m.member_id, e.target.value as UserRole)}
                        options={ROLES_LIST.map((r) => ({
                          value: r,
                          label: ROLE_LABELS[r],
                          disabled: (r === 'ORGANIZATION_OWNER' || r === 'ORGANIZATION_ADMIN') && !isOwner,
                        }))}
                      />
                    </div>
                  )}
                  {canManageMembers && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={removingId === m.member_id}
                      leftIcon={removingId !== m.member_id ? <UserMinus className="w-3.5 h-3.5" aria-hidden="true" /> : undefined}
                      onClick={() => removeMember(m)}
                      aria-label={`Remove ${m.full_name} from the workspace`}
                    >
                      Remove
                    </Button>
                  )}
                  {canCreateResetLinks && (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Link2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      onClick={() => createResetLink(m)}
                      aria-label={`Create password reset link for ${m.full_name}`}
                    >
                      Reset link
                    </Button>
                  )}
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
        title="Team"
        subtitle="Everyone with access to this workspace, their role and what they can do."
        badge={
          <Badge variant="neutral">
            {activeCount} active {activeCount === 1 ? 'member' : 'members'}
          </Badge>
        }
        actions={
          <>
          {canManageMembers && (
            <Button variant="primary" size="sm" onClick={openInvite} leftIcon={<UserPlus className="w-3.5 h-3.5" aria-hidden="true" />}>
              Invite member
            </Button>
          )}
          <Link href="/dashboard/team/roles">
            <Button variant="outline" size="sm" leftIcon={<KeyRound className="w-3.5 h-3.5" aria-hidden="true" />}>
              Roles and permissions
            </Button>
          </Link>
          </>
        }
      />

      <div className="flex items-start gap-3 rounded-2xl border border-[#E6DFD1] bg-[#FAF7F0] px-4 py-3 text-xs text-[#6E6556] leading-relaxed">
        <Info className="w-4 h-4 text-[#2F5E8C] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          {canManageMembers
            ? 'Invite teammates with a single-use link that you share yourself; no email is sent. '
            : 'Owners and admins invite new members. '}
          {canChangeRoles
            ? 'You can change roles here; only the owner can grant Admin or Owner.'
            : canManageMembers
              ? 'Only the workspace owner can change roles.'
              : 'Your role can view the team but not change it.'}
        </p>
      </div>

      {loadError ? (
        <EmptyState
          icon={<AlertTriangle className="w-5 h-5" aria-hidden="true" />}
          title="Team could not be loaded"
          description={loadError}
          action={
            <Button variant="outline" size="sm" onClick={() => { setLoading(true); fetchMembers(); }}>
              Try again
            </Button>
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={members}
          rowKey={(m) => m.member_id}
          loading={loading}
          emptyState={
            <EmptyState
              icon={<Users className="w-5 h-5" aria-hidden="true" />}
              title="No team members yet"
              description="Members added to this workspace will appear here."
            />
          }
        />
      )}

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title={inviteResult ? 'Invitation created' : 'Invite a member'}
        description={
          inviteResult
            ? `Share this link with ${inviteResult.email}. No email has been sent.`
            : 'They get a link to set their password and join this workspace.'
        }
      >
        {inviteResult ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="invite-link-url" className="block text-xs font-medium text-[#17150F] mb-1.5">
                Invite link
              </label>
              <div className="flex gap-2">
                <input
                  id="invite-link-url"
                  readOnly
                  value={inviteResult.url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 h-9 px-3 rounded-[10px] border border-[#E6DFD1] bg-[#FAF7F0] text-xs font-mono text-[#17150F] focus:outline-none focus:ring-2 focus:ring-[#E65C00]"
                />
                <Button
                  variant="outline"
                  onClick={copyInvite}
                  leftIcon={inviteCopied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  {inviteCopied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
            {inviteResult.expiresAt && (
              <p className="text-xs text-[#6E6556]">
                Expires <span className="text-[#17150F] font-medium tabular-nums">{formatEventDateTime(inviteResult.expiresAt)}</span>
              </p>
            )}
            <p className="text-xs text-[#6E6556] leading-relaxed">
              The link works once. Share it privately; anyone with it can join as this member. They show as not
              active until they accept.
            </p>
            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setInviteOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={submitInvite} className="space-y-4">
            <FormField label="Full name" required>
              <Input
                value={inviteForm.fullName}
                onChange={(e) => setInviteForm((f) => ({ ...f, fullName: e.target.value }))}
                required
                minLength={2}
                autoComplete="off"
              />
            </FormField>
            <FormField label="Work email" required>
              <Input
                type="email"
                value={inviteForm.email}
                onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))}
                required
                autoComplete="off"
              />
            </FormField>
            <FormField label="Role" hint="See roles and permissions for what each role can do.">
              <Select
                value={inviteForm.role}
                onChange={(e) => setInviteForm((f) => ({ ...f, role: e.target.value as UserRole }))}
                options={invitableRoles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
              />
            </FormField>
            {inviteError && (
              <p role="alert" className="text-sm text-[#A61F1F]">
                {inviteError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" size="sm" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={inviting}>
                {inviting ? 'Creating link...' : 'Create invite link'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={!!resetLink}
        onClose={() => setResetLink(null)}
        title="Password reset link"
        description={resetLink ? `For ${resetLink.member.full_name || resetLink.member.email}` : undefined}
        footer={
          <Button variant="primary" size="sm" onClick={() => setResetLink(null)}>
            Done
          </Button>
        }
      >
        {resetLink?.status === 'loading' && (
          <p className="text-sm text-[#6E6556]" role="status">
            Creating a reset link...
          </p>
        )}
        {resetLink?.status === 'error' && (
          <div className="flex items-start gap-3 text-sm" role="alert">
            <AlertTriangle className="w-4 h-4 text-[#C62828] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-[#17150F] font-medium">No link was created</p>
              <p className="mt-1 text-[#6E6556] leading-relaxed">{resetLink.error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => createResetLink(resetLink.member)}>
                Try again
              </Button>
            </div>
          </div>
        )}
        {resetLink?.status === 'ready' && resetLink.url && (
          <div className="space-y-4">
            <div>
              <label htmlFor="reset-link-url" className="block text-xs font-medium text-[#17150F] mb-1.5">
                Reset link
              </label>
              <div className="flex gap-2">
                <input
                  id="reset-link-url"
                  readOnly
                  value={resetLink.url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 h-9 px-3 rounded-[10px] border border-[#E6DFD1] bg-[#FAF7F0] text-xs font-mono text-[#17150F] focus:outline-none focus:ring-2 focus:ring-[#E65C00]"
                />
                <Button
                  variant="outline"
                  size="md"
                  onClick={copyResetLink}
                  leftIcon={copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
            {resetLink.expiresAt && (
              <p className="text-xs text-[#6E6556]">
                Expires <span className="text-[#17150F] font-medium tabular-nums">{formatEventDateTime(resetLink.expiresAt)}</span>
              </p>
            )}
            <ul className="text-xs text-[#6E6556] leading-relaxed list-disc pl-4 space-y-1">
              <li>The link works once. After the member sets a new password it stops working.</li>
              <li>Share it privately, for example in a direct message. Anyone with the link can set this member&apos;s password.</li>
              <li>If the link is lost or reaches the wrong person, create a new one.</li>
            </ul>
          </div>
        )}
      </Modal>
    </div>
  );
}
