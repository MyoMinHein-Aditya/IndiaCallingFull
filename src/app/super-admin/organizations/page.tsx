'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Building2,
  Search,
  Plus,
  PauseCircle,
  XCircle,
  CheckCircle2,
  RefreshCw,
  Edit2,
  AlertTriangle,
  FileText,
  PhoneCall,
  Bot,
  Link as LinkIcon,
  Copy,
  Trash2,
  Check,
  ShieldAlert,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  Badge,
  Button,
  DataTable,
  Modal,
  FormField,
  Input,
  Textarea,
  Select,
  EmptyState,
  TableSkeleton,
} from '@/components/ui';
import type { DataTableColumn } from '@/components/ui';
import { SupportPromptConfigModal } from '@/components/super-admin/SupportPromptConfigModal';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

interface OrgItem {
  id: string;
  name: string;
  legalName: string;
  slug: string;
  industry: string;
  isActive: boolean;
  callingSuspended: boolean;
  suspensionReason?: string;
  suspendedAt?: string;
  deactivatedAt?: string;
  deactivationReason?: string;
  supportCategory?: string | null;
  supportChargeInr?: number;
  createdAt: string;
  stats: {
    agentsCount: number;
    campaignsCount: number;
    totalCalls: number;
    totalDurationMinutes: number;
    unbilledUsageInr: number;
    outstandingBalanceInr: number;
  };
}

export default function SuperAdminOrganizationsPage() {
  const [organizations, setOrganizations] = useState<OrgItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED' | 'DEACTIVATED'>(
    'ALL'
  );
  const [industryFilter, setIndustryFilter] = useState('ALL');

  const [supportOrg, setSupportOrg] = useState<{ id: string; name: string } | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPauseModal, setShowPauseModal] = useState<OrgItem | null>(null);
  const [showDeactivateModal, setShowDeactivateModal] = useState<OrgItem | null>(null);
  const [showEditModal, setShowEditModal] = useState<OrgItem | null>(null);

  const [createForm, setCreateForm] = useState({
    name: '',
    legalName: '',
    industry: 'Real Estate',
    adminFullName: '',
    adminEmail: '',
    adminPassword: '',
    telephonyRatePerMin: CUSTOMER_RATE_PER_MIN,
    creditLimitInr: 25000,
    supportCategory: 'NONE',
  });
  const [editForm, setEditForm] = useState({
    name: '',
    legalName: '',
    industry: '',
    telephonyRatePerMin: CUSTOMER_RATE_PER_MIN,
    creditLimitInr: 25000,
    supportCategory: 'NONE',
  });
  const [pauseReason, setPauseReason] = useState('');
  const [deactivateReason, setDeactivateReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [showInviteModal, setShowInviteModal] = useState<{
    orgName: string;
    email: string;
    inviteUrl: string;
  } | null>(null);
  const [showTerminateModal, setShowTerminateModal] = useState<OrgItem | null>(null);
  const [terminateReason, setTerminateReason] = useState('');
  const [copied, setCopied] = useState(false);
  const [impersonatingOrgId, setImpersonatingOrgId] = useState<string | null>(null);

  const loadOrganizations = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (industryFilter !== 'ALL') params.set('industry', industryFilter);

      const res = await fetch(`/api/super-admin/organizations?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to load organizations');
      }
      const data = await res.json();
      setOrganizations(data.organizations || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load organizations';
      setNotification({ type: 'error', message: msg });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, industryFilter]);

  useEffect(() => {
    loadOrganizations();
  }, [loadOrganizations]);

  async function handleAccessOrganization(org: OrgItem) {
    try {
      setImpersonatingOrgId(org.id);
      const res = await fetch('/api/super-admin/impersonate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizationId: org.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to access organization');
      }
      window.location.href = data.redirectUrl || '/dashboard';
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to access organization';
      setNotification({ type: 'error', message: msg });
      setImpersonatingOrgId(null);
    }
  }

  async function handleCopyInvite(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  }

  async function handleGenerateInvite(org: OrgItem) {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${org.id}/invite`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate invitation link');

      const fullUrl = window.location.origin + data.inviteUrl;
      setShowInviteModal({
        orgName: org.name,
        email: data.adminEmail,
        inviteUrl: fullUrl,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error generating invitation link';
      setNotification({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleTerminateOrg() {
    if (!showTerminateModal || !terminateReason.trim()) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showTerminateModal.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: terminateReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to terminate organization');

      setNotification({
        type: 'success',
        message: `Organization "${showTerminateModal.name}" terminated and revoked.`,
      });
      setShowTerminateModal(null);
      setTerminateReason('');
      loadOrganizations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error terminating organization';
      setNotification({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    loadOrganizations();
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    try {
      setActionLoading(true);
      const res = await fetch('/api/super-admin/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create organization');

      setNotification({
        type: 'success',
        message: `Organization "${createForm.name}" created successfully!`,
      });
      setShowCreateModal(false);
      if (data.invitationUrl) {
        const fullUrl = window.location.origin + data.invitationUrl;
        setShowInviteModal({
          orgName: createForm.name,
          email: createForm.adminEmail,
          inviteUrl: fullUrl,
        });
      }
      setCreateForm({
        name: '',
        legalName: '',
        industry: 'Real Estate',
        adminFullName: '',
        adminEmail: '',
        adminPassword: '',
        telephonyRatePerMin: CUSTOMER_RATE_PER_MIN,
        creditLimitInr: 25000,
        supportCategory: 'NONE',
      });
      loadOrganizations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error creating organization';
      setNotification({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleEditOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!showEditModal) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showEditModal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update organization');

      setNotification({ type: 'success', message: `Organization "${editForm.name}" updated.` });
      setShowEditModal(null);
      loadOrganizations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating organization';
      setNotification({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  }

  async function handlePauseOrg() {
    if (!showPauseModal) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showPauseModal.id}/pause`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: pauseReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to pause organization calling');

      setNotification({
        type: 'success',
        message: `Calling suspended for "${showPauseModal.name}".`,
      });
      setShowPauseModal(null);
      loadOrganizations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error pausing organization';
      setNotification({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleResumeOrg(org: OrgItem) {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${org.id}/resume`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to resume organization calling');

      setNotification({ type: 'success', message: `Calling resumed for "${org.name}".` });
      loadOrganizations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error resuming organization';
      setNotification({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDeactivateOrg() {
    if (!showDeactivateModal) return;
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${showDeactivateModal.id}/deactivate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: deactivateReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to deactivate organization');

      setNotification({
        type: 'success',
        message: `Organization "${showDeactivateModal.name}" deactivated.`,
      });
      setShowDeactivateModal(null);
      loadOrganizations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error deactivating organization';
      setNotification({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReactivateOrg(org: OrgItem) {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/super-admin/organizations/${org.id}/reactivate`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reactivate organization');

      setNotification({ type: 'success', message: `Organization "${org.name}" reactivated.` });
      loadOrganizations();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error reactivating organization';
      setNotification({ type: 'error', message: msg });
    } finally {
      setActionLoading(false);
    }
  }

  const columns: DataTableColumn<OrgItem>[] = [
    {
      key: 'name',
      header: 'Organization',
      render: (org) => (
        <div>
          <div className="font-semibold text-xs text-[#17150F] flex items-center gap-1.5 flex-wrap">
            <span>{org.name}</span>
            {org.supportCategory && org.supportCategory !== 'NONE' && (
              <Badge variant="orange">
                {org.supportCategory === 'QUICK_SETUP'
                  ? 'Quick Setup'
                  : org.supportCategory === 'STANDARD'
                    ? 'Standard'
                    : 'Special'}
              </Badge>
            )}
          </div>
          <div className="text-[11px] text-[#6E6556] font-mono">/{org.slug}</div>
          <div className="text-[10px] text-[#A3998A] font-mono mt-0.5">{org.id}</div>
        </div>
      ),
    },
    {
      key: 'industry',
      header: 'Industry',
      render: (org) => <span className="text-xs text-[#17150F] font-medium">{org.industry}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (org) => {
        const isDeactivated = !org.isActive;
        const isPaused = org.isActive && org.callingSuspended;
        const isActive = org.isActive && !org.callingSuspended;

        if (isActive) {
          return (
            <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
              Active
            </Badge>
          );
        }
        if (isPaused) {
          return (
            <div className="flex flex-col gap-0.5">
              <Badge variant="warning" icon={<PauseCircle className="h-3 w-3" />}>
                Paused
              </Badge>
              {org.suspensionReason && (
                <span
                  className="text-[10px] text-[#8F5300] max-w-[160px] truncate"
                  title={org.suspensionReason}
                >
                  {org.suspensionReason}
                </span>
              )}
            </div>
          );
        }
        return (
          <div className="flex flex-col gap-0.5">
            <Badge variant="error" icon={<XCircle className="h-3 w-3" />}>
              Deactivated
            </Badge>
            {org.deactivationReason && (
              <span
                className="text-[10px] text-[#A61F1F] max-w-[160px] truncate"
                title={org.deactivationReason}
              >
                {org.deactivationReason}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'stats',
      header: 'Assets & Volumes',
      render: (org) => (
        <div className="flex items-center gap-3 text-xs text-[#6E6556] whitespace-nowrap">
          <span title="Agents" className="inline-flex items-center gap-1 font-semibold text-[#17150F]">
            <Bot className="h-3.5 w-3.5 text-[#E65C00]" /> {org.stats.agentsCount}
          </span>
          <span title="Campaigns" className="inline-flex items-center gap-1">
            <FileText className="h-3.5 w-3.5" /> {org.stats.campaignsCount}
          </span>
          <span title="Calls" className="inline-flex items-center gap-1">
            <PhoneCall className="h-3.5 w-3.5" /> {org.stats.totalCalls} (
            {org.stats.totalDurationMinutes}m)
          </span>
        </div>
      ),
    },
    {
      key: 'billing',
      header: 'Billing & Ledger',
      render: (org) => (
        <div className="whitespace-nowrap">
          <div className="text-xs font-mono font-semibold text-[#17150F]">
            Unbilled: ₹{org.stats.unbilledUsageInr.toFixed(2)}
          </div>
          {org.stats.outstandingBalanceInr > 0 ? (
            <div className="text-[11px] font-mono text-[#E65C00] font-bold">
              Due: ₹{org.stats.outstandingBalanceInr.toFixed(2)}
            </div>
          ) : (
            <div className="text-[11px] text-[#138A4B] font-medium">All Settled</div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions & Prompt Support',
      align: 'right',
      render: (org) => {
        const isDeactivated = !org.isActive;
        const isPaused = org.isActive && org.callingSuspended;
        const isActive = org.isActive && !org.callingSuspended;

        return (
          <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Button
              variant="secondary"
              size="sm"
              loading={impersonatingOrgId === org.id}
              onClick={() => handleAccessOrganization(org)}
              leftIcon={
                impersonatingOrgId !== org.id ? (
                  <ExternalLink className="h-3.5 w-3.5 text-[#E65C00]" />
                ) : undefined
              }
            >
              Access Org
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setSupportOrg({ id: org.id, name: org.name })}
              leftIcon={<Sparkles className="h-3.5 w-3.5 text-[#E65C00]" />}
            >
              Prompt Support
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShowEditModal(org);
                setEditForm({
                  name: org.name,
                  legalName: org.legalName,
                  industry: org.industry,
                  telephonyRatePerMin: CUSTOMER_RATE_PER_MIN,
                  creditLimitInr: 25000,
                  supportCategory: org.supportCategory || 'NONE',
                });
              }}
              title="Edit Details"
              aria-label={`Edit ${org.name}`}
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handleGenerateInvite(org)}
              disabled={actionLoading}
              title="Generate / Copy Activation Invite"
              aria-label={`Invite link for ${org.name}`}
            >
              <LinkIcon className="h-3.5 w-3.5" />
            </Button>

            {isActive && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowPauseModal(org);
                  setPauseReason('');
                }}
                className="text-[#8F5300] border-[#F2D9A6] bg-[#FFF7E6] hover:bg-[#FEF3C7]"
              >
                Pause
              </Button>
            )}
            {isPaused && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleResumeOrg(org)}
                className="text-[#0F7240] border-[#C7E8D0] bg-[#EEF7EF] hover:bg-[#DCFCE7]"
              >
                Resume
              </Button>
            )}

            {!isDeactivated ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowDeactivateModal(org);
                  setDeactivateReason('');
                }}
                className="text-[#A61F1F] border-[#F3C9C2] bg-[#FDF1EF] hover:bg-[#FEE2E2]"
              >
                Deactivate
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={() => handleReactivateOrg(org)}>
                Reactivate
              </Button>
            )}

            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setShowTerminateModal(org);
                setTerminateReason('');
              }}
              title="Terminate Organization"
              aria-label={`Terminate ${org.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Organizations"
        subtitle="Create and manage workspaces, their owners, pricing, support plans and agent prompts."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowCreateModal(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Create Organization
          </Button>
        }
      />

      {notification && (
        <div
          className={`flex items-center justify-between rounded-2xl border p-4 text-xs ${
            notification.type === 'success'
              ? 'border-[#C7E8D0] bg-[#EEF7EF] text-[#0F7240]'
              : 'border-[#F3C9C2] bg-[#FDF1EF] text-[#A61F1F]'
          }`}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="underline ml-4 font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <Card padding="sm">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <form onSubmit={handleSearch} className="flex-1">
            <Input
              type="text"
              placeholder="Search by name, legal name, or slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                options={[
                  { value: 'ALL', label: 'All Statuses' },
                  { value: 'ACTIVE', label: 'Active Calling' },
                  { value: 'PAUSED', label: 'Paused Services' },
                  { value: 'DEACTIVATED', label: 'Deactivated' },
                ]}
              />
            </div>

            <div className="w-44">
              <Select
                value={industryFilter}
                onChange={(e) => setIndustryFilter(e.target.value)}
                options={[
                  { value: 'ALL', label: 'All Industries' },
                  { value: 'Real Estate', label: 'Real Estate' },
                  { value: 'Automotive', label: 'Automotive' },
                  { value: 'Healthcare', label: 'Healthcare' },
                  { value: 'Financial Services', label: 'Financial Services' },
                  { value: 'Education', label: 'Education' },
                  { value: 'Commercial Services', label: 'Commercial Services' },
                ]}
              />
            </div>

            <Button
              variant="outline"
              size="md"
              onClick={loadOrganizations}
              title="Refresh"
              aria-label="Refresh organizations"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-[#E65C00]' : ''}`} />
            </Button>
          </div>
        </div>
      </Card>

      {/* Organizations DataTable */}
      {loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : (
        <DataTable
          columns={columns}
          data={organizations}
          rowKey={(org) => org.id}
          emptyState={
            <EmptyState
              icon={<Building2 className="w-5 h-5" />}
              title="No organizations found"
              description="No organizations match the selected filter criteria."
            />
          }
        />
      )}

      {/* CREATE ORGANIZATION MODAL */}
      <Modal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        size="md"
        title="Create New Organization"
        description="Provisions an isolated multi-tenant organization and creates its Organization Owner admin."
      >
        <form onSubmit={handleCreateOrg} className="space-y-4 text-xs">
          <FormField label="Organization Name" required>
            <Input
              type="text"
              required
              placeholder="e.g. Apex Realty Ventures"
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
            />
          </FormField>

          <FormField label="Legal Company Name">
            <Input
              type="text"
              placeholder="e.g. Apex Realty Private Limited"
              value={createForm.legalName}
              onChange={(e) => setCreateForm({ ...createForm, legalName: e.target.value })}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Industry">
              <Select
                value={createForm.industry}
                onChange={(e) => setCreateForm({ ...createForm, industry: e.target.value })}
                options={[
                  { value: 'Real Estate', label: 'Real Estate' },
                  { value: 'Automotive', label: 'Automotive' },
                  { value: 'Healthcare', label: 'Healthcare' },
                  { value: 'Financial Services', label: 'Financial Services' },
                  { value: 'Education', label: 'Education' },
                  { value: 'Commercial Services', label: 'Commercial Services' },
                ]}
              />
            </FormField>

            <FormField label="Telephony Rate (₹/min)" hint={`Platform Standard: ₹${CUSTOMER_RATE_PER_MIN.toFixed(2)}/min`}>
              <Input
                type="number"
                step="0.01"
                disabled
                value={createForm.telephonyRatePerMin}
                className="font-mono"
              />
            </FormField>
          </div>

          <FormField
            label="Support / Setup Category"
            hint="Configured setup fee itemized separately on canonical invoice"
          >
            <Select
              value={createForm.supportCategory}
              onChange={(e) => setCreateForm({ ...createForm, supportCategory: e.target.value })}
              options={[
                { value: 'NONE', label: 'None (₹0)' },
                { value: 'QUICK_SETUP', label: 'Quick Setup Support (₹500)' },
                { value: 'STANDARD', label: 'Standard Support (₹1,500)' },
                { value: 'SPECIAL', label: 'Special Support (₹3,000)' },
              ]}
            />
          </FormField>

          <div className="border-t border-[#E6DFD1] pt-3">
            <span className="text-[#6E6556] font-medium text-[11px]">
              Assigned Organization Admin
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Admin Full Name" required>
              <Input
                type="text"
                required
                placeholder="e.g. Vikram Sharma"
                value={createForm.adminFullName}
                onChange={(e) => setCreateForm({ ...createForm, adminFullName: e.target.value })}
              />
            </FormField>

            <FormField label="Admin Email" required>
              <Input
                type="email"
                required
                placeholder="e.g. admin@apexrealty.in"
                value={createForm.adminEmail}
                onChange={(e) => setCreateForm({ ...createForm, adminEmail: e.target.value })}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#E6DFD1]">
            <Button variant="outline" size="sm" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={actionLoading}>
              {actionLoading ? 'Provisioning...' : 'Provision Organization'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* PAUSE ORGANIZATION MODAL */}
      <Modal
        open={Boolean(showPauseModal)}
        onClose={() => setShowPauseModal(null)}
        size="sm"
        title={
          <span className="inline-flex items-center gap-2 text-[#B26A00]">
            <PauseCircle className="h-5 w-5" />
            Pause Calling Services
          </span>
        }
      >
        {showPauseModal && (
          <div className="space-y-4 text-xs">
            <p className="text-[#6E6556] leading-relaxed">
              Pausing <strong className="text-[#17150F]">&quot;{showPauseModal.name}&quot;</strong>{' '}
              prevents all subsequent direct test calls and campaign dispatches. Active calls will
              conclude normally.
            </p>
            <FormField label="Reason for Service Pause" required>
              <Textarea
                required
                rows={3}
                placeholder="e.g. Mandatory regulatory compliance audit / Outstanding ledger verification required"
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E6DFD1]">
              <Button variant="outline" size="sm" onClick={() => setShowPauseModal(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={actionLoading}
                disabled={actionLoading || !pauseReason.trim()}
                onClick={handlePauseOrg}
              >
                {actionLoading ? 'Pausing...' : 'Confirm Service Pause'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* DEACTIVATE ORGANIZATION MODAL */}
      <Modal
        open={Boolean(showDeactivateModal)}
        onClose={() => setShowDeactivateModal(null)}
        size="sm"
        title={
          <span className="inline-flex items-center gap-2 text-[#C62828]">
            <AlertTriangle className="h-5 w-5" />
            Deactivate Organization
          </span>
        }
      >
        {showDeactivateModal && (
          <div className="space-y-4 text-xs">
            <p className="text-[#6E6556] leading-relaxed">
              Deactivating{' '}
              <strong className="text-[#17150F]">&quot;{showDeactivateModal.name}&quot;</strong>{' '}
              halts all tenant activity. Historical financial records, invoices, and audit logs are{' '}
              <span className="text-[#138A4B] font-semibold">strictly preserved</span>.
            </p>
            <FormField label="Deactivation Reason" required>
              <Textarea
                required
                rows={3}
                placeholder="e.g. Account closure requested by client / Contractual term completion"
                value={deactivateReason}
                onChange={(e) => setDeactivateReason(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E6DFD1]">
              <Button variant="outline" size="sm" onClick={() => setShowDeactivateModal(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={actionLoading}
                disabled={actionLoading || !deactivateReason.trim()}
                onClick={handleDeactivateOrg}
              >
                {actionLoading ? 'Deactivating...' : 'Confirm Soft Deactivation'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* EDIT ORGANIZATION MODAL */}
      <Modal
        open={Boolean(showEditModal)}
        onClose={() => setShowEditModal(null)}
        size="sm"
        title="Edit Organization Details"
      >
        <form onSubmit={handleEditOrg} className="space-y-4 text-xs">
          <FormField label="Display Name" required>
            <Input
              type="text"
              required
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            />
          </FormField>
          <FormField label="Legal Name">
            <Input
              type="text"
              value={editForm.legalName}
              onChange={(e) => setEditForm({ ...editForm, legalName: e.target.value })}
            />
          </FormField>
          <FormField label="Industry">
            <Select
              value={editForm.industry}
              onChange={(e) => setEditForm({ ...editForm, industry: e.target.value })}
              options={[
                { value: 'Real Estate', label: 'Real Estate' },
                { value: 'Automotive', label: 'Automotive' },
                { value: 'Healthcare', label: 'Healthcare' },
                { value: 'Financial Services', label: 'Financial Services' },
                { value: 'Education', label: 'Education' },
                { value: 'Commercial Services', label: 'Commercial Services' },
              ]}
            />
          </FormField>
          <FormField
            label="Support / Setup Category"
            hint="Configured setup fee itemized separately on canonical invoice"
          >
            <Select
              value={editForm.supportCategory}
              onChange={(e) => setEditForm({ ...editForm, supportCategory: e.target.value })}
              options={[
                { value: 'NONE', label: 'None (₹0)' },
                { value: 'QUICK_SETUP', label: 'Quick Setup Support (₹500)' },
                { value: 'STANDARD', label: 'Standard Support (₹1,500)' },
                { value: 'SPECIAL', label: 'Special Support (₹3,000)' },
              ]}
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E6DFD1]">
            <Button variant="outline" size="sm" onClick={() => setShowEditModal(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={actionLoading}>
              {actionLoading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* SECURE ACTIVATION INVITATION LINK MODAL */}
      <Modal
        open={Boolean(showInviteModal)}
        onClose={() => setShowInviteModal(null)}
        size="md"
        title={
          <span className="inline-flex items-center gap-2">
            <LinkIcon className="h-4 w-4 text-[#E65C00]" />
            Client Activation Link Generated
          </span>
        }
      >
        {showInviteModal && (
          <div className="space-y-4 text-xs">
            <p className="text-[#6E6556] leading-relaxed">
              A secure single-use invitation token has been created for{' '}
              <strong className="text-[#17150F]">{showInviteModal.orgName}</strong>. Under our
              zero-plaintext policy, the client will set their own private password upon activation.
            </p>

            <div className="rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] p-3.5 space-y-1.5">
              <div className="flex justify-between text-[#6E6556]">
                <span>Organization</span>
                <span className="font-semibold text-[#17150F]">{showInviteModal.orgName}</span>
              </div>
              <div className="flex justify-between text-[#6E6556]">
                <span>Invited Owner</span>
                <span className="font-mono text-[#17150F]">{showInviteModal.email}</span>
              </div>
              <div className="flex justify-between text-[#6E6556]">
                <span>Validity</span>
                <span className="text-[#138A4B] font-semibold">7 Days (Single-use)</span>
              </div>
            </div>

            <FormField label="Activation Link">
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  readOnly
                  value={showInviteModal.inviteUrl}
                  className="font-mono text-[11px] flex-1"
                />
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleCopyInvite(showInviteModal.inviteUrl)}
                  leftIcon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                >
                  {copied ? 'Copied' : 'Copy Link'}
                </Button>
              </div>
            </FormField>

            <div className="flex justify-end pt-2 border-t border-[#E6DFD1]">
              <Button variant="outline" size="sm" onClick={() => setShowInviteModal(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* TERMINATE ORGANIZATION MODAL */}
      <Modal
        open={Boolean(showTerminateModal)}
        onClose={() => setShowTerminateModal(null)}
        size="sm"
        title={
          <span className="inline-flex items-center gap-2 text-[#C62828]">
            <ShieldAlert className="h-5 w-5" />
            Controlled Organization Termination
          </span>
        }
      >
        {showTerminateModal && (
          <div className="space-y-4 text-xs">
            <p className="text-[#6E6556] leading-relaxed">
              You are about to terminate{' '}
              <strong className="text-[#17150F]">&quot;{showTerminateModal.name}&quot;</strong> (ID:{' '}
              <code className="font-mono text-[#17150F]">{showTerminateModal.id}</code>).
            </p>
            <div className="rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] p-3.5 text-xs text-[#A61F1F] space-y-1">
              <p className="font-semibold text-[#A61F1F]">Enforcement consequences:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Immediate revocation of all member login sessions.</li>
                <li>Permanent halt of outbound calls and campaigns.</li>
                <li>Financial and compliance records preserved for audit.</li>
              </ul>
            </div>

            <FormField label="Termination Reason" required>
              <Textarea
                required
                rows={2}
                placeholder="e.g. Contractual termination / Tenant requested complete deletion"
                value={terminateReason}
                onChange={(e) => setTerminateReason(e.target.value)}
              />
            </FormField>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E6DFD1]">
              <Button variant="outline" size="sm" onClick={() => setShowTerminateModal(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={actionLoading}
                disabled={actionLoading || !terminateReason.trim()}
                onClick={handleTerminateOrg}
              >
                {actionLoading ? 'Terminating...' : 'Confirm Termination'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {supportOrg && (
        <SupportPromptConfigModal
          organizationId={supportOrg.id}
          organizationName={supportOrg.name}
          isOpen={true}
          onClose={() => setSupportOrg(null)}
          onSuccess={() => {
            loadOrganizations();
          }}
        />
      )}
    </div>
  );
}
