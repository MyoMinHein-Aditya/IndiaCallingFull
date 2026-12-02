'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Building2,
  Lock,
  Save,
  User,
  Key,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  LogOut,
  AlertCircle,
  Bell,
  Webhook,
  AlertTriangle,
  Trash2,
  ArrowUpRight,
  Scale,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Tabs,
  FormField,
  Input,
  Button,
  Badge,
  Modal,
  FormSkeleton,
  useToast,
} from '@/components/ui';
import type { TabItem } from '@/components/ui';
import { useAuth } from '@/components/auth/AuthProvider';
import { PERMISSIONS, rolePolicy } from '@/lib/auth/rbac';

type SettingsTab =
  | 'profile'
  | 'organization'
  | 'security'
  | 'preferences'
  | 'integrations'
  | 'compliance'
  | 'reset';

const VALID_TABS: readonly SettingsTab[] = [
  'profile',
  'organization',
  'security',
  'preferences',
  'integrations',
  'compliance',
  'reset',
];

function isValidTab(val: string | null): val is SettingsTab {
  return Boolean(val && VALID_TABS.includes(val as SettingsTab));
}

function SettingsContent() {
  const { user, organization, membership, loading: authLoading, refreshAuth, logout } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get('tab');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    isValidTab(tabParam) ? tabParam : 'profile'
  );
  const [savingOrg, setSavingOrg] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [copiedOrgId, setCopiedOrgId] = useState(false);

  // Sync activeTab when URL ?tab= query param changes
  useEffect(() => {
    if (isValidTab(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [tabParam, activeTab]);

  const handleTabChange = (nextId: string) => {
    const nextTab: SettingsTab = isValidTab(nextId) ? nextId : 'profile';
    setActiveTab(nextTab);
    router.replace(`/dashboard/settings?tab=${nextTab}`, { scroll: false });
  };

  // Application Data Reset State
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [confirmationPhrase, setConfirmationPhrase] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetSummary, setResetSummary] = useState<any | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);

  // Organization Form Data
  const [orgForm, setOrgForm] = useState({
    name: '',
    legalName: '',
    industry: '',
    displayName: '',
    logoUrl: '',
    description: '',
    contactEmail: '',
    contactPhone: '',
    website: '',
    address: '',
    createdAt: '',
  });

  // Personal Profile Form Data
  const [userProfileForm, setUserProfileForm] = useState({
    fullName: '',
    phone: '',
  });

  // Password Change Form Data
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      if (!organization || !user) return;
      try {
        const orgRes = await fetch('/api/organization');
        if (orgRes.ok) {
          const orgText = await orgRes.text();
          let orgData: any = {};
          try {
            orgData = orgText ? JSON.parse(orgText) : {};
          } catch {
            orgData = {};
          }
          const org = orgData.organization;
          if (org) {
            setOrgForm({
              name: org.name || '',
              legalName: org.legal_name || org.name || '',
              industry: org.industry || '',
              displayName: org.display_name || '',
              logoUrl: org.logo_url || '',
              description: org.business_profile?.description || '',
              contactEmail: org.business_profile?.contactEmail || '',
              contactPhone: org.business_profile?.contactPhone || '',
              website: org.business_profile?.website || '',
              address: org.business_profile?.address || '',
              createdAt: org.created_at || '',
            });
          }
        }

        setUserProfileForm({
          fullName: user.fullName || '',
          phone: user.phone || '',
        });
      } catch (err) {
        console.error('Failed to load settings data', err);
      } finally {
        setLoading(false);
      }
    }

    if (!authLoading) {
      loadData();
    }
  }, [organization, user, authLoading]);

  const handleCopyOrgId = () => {
    if (organization?.id) {
      navigator.clipboard.writeText(organization.id);
      setCopiedOrgId(true);
      toast.success('Workspace ID copied to clipboard');
      setTimeout(() => setCopiedOrgId(false), 2000);
    }
  };

  const handleSaveOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingOrg(true);
      const res = await fetch('/api/organization', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: orgForm.name,
          legalName: orgForm.legalName,
          displayName: orgForm.displayName,
          logoUrl: orgForm.logoUrl,
          industry: orgForm.industry,
          businessProfile: {
            description: orgForm.description,
            contactEmail: orgForm.contactEmail,
            contactPhone: orgForm.contactPhone,
            website: orgForm.website,
            address: orgForm.address,
          },
        }),
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = resText ? JSON.parse(resText) : {};
      } catch {
        data = { error: resText || 'Server returned an empty response' };
      }

      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to update organization profile');
      }

      toast.success('Workspace saved');
      await refreshAuth();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating workspace';
      toast.error(msg);
    } finally {
      setSavingOrg(false);
    }
  };

  const handleSaveUserProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingUser(true);
      const res = await fetch('/api/auth/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: userProfileForm.fullName,
          phone: userProfileForm.phone,
        }),
      });

      const resText = await res.text();
      let data: any = {};
      try {
        data = resText ? JSON.parse(resText) : {};
      } catch {
        data = { error: resText || 'Server returned an empty response' };
      }

      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to update profile');
      }

      toast.success('Profile saved');
      try {
        await refreshAuth();
      } catch (authErr) {
        console.warn('Post-save refreshAuth warning:', authErr);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating profile';
      toast.error(msg);
    } finally {
      setSavingUser(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('The new passwords do not match. Type the same password in both fields.');
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for the new password.');
      return;
    }

    try {
      setChangingPassword(true);
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to change password');
      }

      setPasswordSuccess('Password updated. Use the new password next time you sign in.');
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      toast.success('Password updated');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error changing password';
      setPasswordError(msg);
      toast.error(msg);
    } finally {
      setChangingPassword(false);
    }
  };

  const handleExecuteReset = async () => {
    if (confirmationPhrase.trim() !== 'RESET MY ORGANIZATION DATA') {
      setResetError('Phrase must match "RESET MY ORGANIZATION DATA" exactly.');
      return;
    }
    try {
      setResetting(true);
      setResetError(null);
      const res = await fetch('/api/settings/reset-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmationPhrase: confirmationPhrase.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset application data');
      }
      setResetSummary(data.summary);
      setResetModalOpen(false);
      setConfirmationPhrase('');
      toast.success('Workspace data reset');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error executing reset';
      setResetError(msg);
      toast.error(msg);
    } finally {
      setResetting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
        <FormSkeleton fields={5} />
      </div>
    );
  }

  const canManageOrg = membership
    ? rolePolicy.hasPermission(membership.role, PERMISSIONS.ORG_MANAGE_PROFILE, membership.permissions)
    : false;

  const isAdminOrOwner =
    membership?.role === 'ORGANIZATION_OWNER' || membership?.role === 'ORGANIZATION_ADMIN';

  const tabItems: TabItem[] = [
    { id: 'profile', label: 'Profile', icon: <User className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'organization', label: 'Workspace', icon: <Building2 className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'security', label: 'Security', icon: <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'preferences', label: 'Notifications', icon: <Bell className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'integrations', label: 'Integrations', icon: <Webhook className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'compliance', label: 'Compliance', icon: <Scale className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'reset', label: 'Danger zone', icon: <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" /> },
  ];

  const industryLabel =
    orgForm.industry === 'REAL_ESTATE'
      ? 'Real Estate & Construction'
      : orgForm.industry === 'HEALTHCARE'
        ? 'Healthcare & Clinical Services'
        : orgForm.industry === 'FINANCE'
          ? 'Financial Services & Banking'
          : orgForm.industry === 'EDUCATION'
            ? 'Education & EdTech'
            : orgForm.industry === 'ECOMMERCE'
              ? 'Retail & E-Commerce'
              : orgForm.industry === 'HOSPITALITY'
                ? 'Hospitality & Travel'
                : orgForm.industry || 'Enterprise Sector';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Your profile, the workspace, security, notifications, integrations and compliance."
        actions={
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-[#FFFDF8] border border-[#E6DFD1] text-xs">
            <span className="text-[#6E6556]">Workspace ID</span>
            <span className="font-mono text-[#17150F] truncate max-w-[130px]">
              {organization?.id}
            </span>
            <button
              type="button"
              onClick={handleCopyOrgId}
              className="p-1 rounded-md hover:bg-[#F5F1E8] text-[#6E6556] hover:text-[#17150F] transition-colors"
              title="Copy workspace ID"
              aria-label="Copy workspace ID"
            >
              {copiedOrgId ? (
                <Check className="w-3.5 h-3.5 text-[#138A4B]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        }
      />

      <Tabs
        items={tabItems}
        value={activeTab}
        onChange={handleTabChange}
        ariaLabel="Settings sections"
      />

      {/* TAB 1: PERSONAL PROFILE */}
      {activeTab === 'profile' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
                Your profile
              </CardTitle>
              <CardDescription>How you appear to teammates in this workspace.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveUserProfile} className="space-y-4 max-w-xl">
              <FormField label="Full name" required>
                <Input
                  type="text"
                  value={userProfileForm.fullName}
                  onChange={(e) =>
                    setUserProfileForm((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  required
                />
              </FormField>

              <FormField
                label="Email"
                hint="Your sign-in email. Contact support to change it."
              >
                <Input type="email" value={user?.email || ''} disabled />
              </FormField>

              <FormField label="Mobile number">
                <Input
                  type="tel"
                  value={userProfileForm.phone}
                  onChange={(e) =>
                    setUserProfileForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="+91 98765 43210"
                />
              </FormField>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={savingUser}
                  leftIcon={!savingUser ? <Save className="w-4 h-4" /> : undefined}
                >
                  {savingUser ? 'Saving...' : 'Save profile'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: ORGANIZATION / WORKSPACE */}
      {activeTab === 'organization' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
                Workspace
              </CardTitle>
              <CardDescription>Your company name, industry and the contact details used on invoices and support.</CardDescription>
            </div>
            {!canManageOrg && <Badge variant="neutral">View only, owners and admins can edit</Badge>}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveOrganization} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Company name" required>
                  <Input
                    type="text"
                    value={orgForm.name}
                    onChange={(e) => setOrgForm((prev) => ({ ...prev, name: e.target.value }))}
                    disabled={!canManageOrg}
                    required
                  />
                </FormField>

                <FormField label="Registered legal name">
                  <Input
                    type="text"
                    value={orgForm.legalName}
                    onChange={(e) =>
                      setOrgForm((prev) => ({ ...prev, legalName: e.target.value }))
                    }
                    disabled={!canManageOrg}
                  />
                </FormField>

                <FormField
                  label={
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="w-3 h-3 text-[#6E6556]" aria-hidden="true" />
                      <span>Industry</span>
                    </span>
                  }
                  hint="Set during onboarding. Contact support to change it, since compliance rules depend on it."
                >
                  <Input type="text" readOnly disabled value={industryLabel} />
                </FormField>

                <FormField label="Contact email">
                  <Input
                    type="email"
                    value={orgForm.contactEmail}
                    onChange={(e) =>
                      setOrgForm((prev) => ({ ...prev, contactEmail: e.target.value }))
                    }
                    disabled={!canManageOrg}
                  />
                </FormField>

                <FormField label="Contact phone">
                  <Input
                    type="tel"
                    value={orgForm.contactPhone}
                    onChange={(e) =>
                      setOrgForm((prev) => ({ ...prev, contactPhone: e.target.value }))
                    }
                    disabled={!canManageOrg}
                  />
                </FormField>

                <FormField label="Website">
                  <Input
                    type="url"
                    value={orgForm.website}
                    onChange={(e) =>
                      setOrgForm((prev) => ({ ...prev, website: e.target.value }))
                    }
                    disabled={!canManageOrg}
                    placeholder="https://yourcompany.in"
                  />
                </FormField>
              </div>

              {canManageOrg && (
                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href="/dashboard/settings/compliance"
                    className="text-xs font-medium text-[#E65C00] hover:text-[#C24D00] inline-flex items-center gap-1.5"
                  >
                    <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Compliance settings</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={savingOrg}
                    leftIcon={!savingOrg ? <Save className="w-4 h-4" /> : undefined}
                  >
                    {savingOrg ? 'Saving...' : 'Save workspace'}
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* NOTIFICATIONS */}
      {activeTab === 'preferences' && (
        <Card>
          <CardHeader className="flex-col sm:flex-row">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
                Notifications
              </CardTitle>
              <CardDescription>
                Choose which events reach you in the app and by email: calls, campaigns, leads, billing and more.
              </CardDescription>
            </div>
            <Link href="/dashboard/settings/notifications">
              <Button variant="primary" size="sm" rightIcon={<ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />}>
                Open notification settings
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-[#6E6556] leading-relaxed max-w-xl">
              Preferences are saved per person, so your choices do not change what your teammates receive.
            </p>
          </CardContent>
        </Card>
      )}

      {/* INTEGRATIONS */}
      {activeTab === 'integrations' && (
        <Card>
          <CardHeader className="flex-col sm:flex-row">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Webhook className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
                Integrations
              </CardTitle>
              <CardDescription>Connect IndiaCalling to your CRM and check the voice platform status.</CardDescription>
            </div>
            <Link href="/dashboard/settings/integrations">
              <Button variant="primary" size="sm" rightIcon={<ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />}>
                Manage integrations
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div>
                <dt className="font-medium text-[#17150F]">CRM webhook</dt>
                <dd className="mt-1 text-[#6E6556] leading-relaxed">
                  Signed events for completed calls, lead updates and appointments, sent to your HTTPS endpoint with
                  retries and a delivery log.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-[#17150F]">Voice calling platform</dt>
                <dd className="mt-1 text-[#6E6556] leading-relaxed">
                  Managed by IndiaCalling for every workspace. You can see its connection status; only platform
                  administrators can change its key.
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}

      {/* COMPLIANCE */}
      {activeTab === 'compliance' && (
        <Card>
          <CardHeader className="flex-col sm:flex-row">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
                Compliance
              </CardTitle>
              <CardDescription>
                Calling hours, do-not-call list, consent records and data deletion requests.
              </CardDescription>
            </div>
            <Link href="/dashboard/settings/compliance">
              <Button variant="primary" size="sm" rightIcon={<ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />}>
                Open compliance
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-[#6E6556] leading-relaxed max-w-2xl">
              Calls outside 9:00 am to 9:00 pm IST are refused, and campaigns skip numbers on your do-not-call list.
              The compliance page shows exactly what is checked and when.
            </p>
          </CardContent>
        </Card>
      )}

      {/* TAB 5: SECURITY & SIGN OUT */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
                  Change password
                </CardTitle>
                <CardDescription>Use at least 8 characters. A unique password you do not use elsewhere is safest.</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {passwordError && (
                <div role="alert" className="p-3 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-sm flex items-center gap-2 max-w-md">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{passwordError}</span>
                </div>
              )}
              {passwordSuccess && (
                <div role="status" className="p-3 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0] text-[#0F7240] text-sm flex items-center gap-2 max-w-md">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                <FormField label="Current password" required>
                  <Input
                    type="password"
                    autoComplete="current-password"
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                    }
                    required
                  />
                </FormField>

                <FormField label="New password" required hint="At least 8 characters.">
                  <Input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                    }
                    required
                  />
                </FormField>

                <FormField label="Confirm new password" required>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                    }
                    required
                  />
                </FormField>

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={changingPassword}
                    leftIcon={!changingPassword ? <Lock className="w-4 h-4" /> : undefined}
                  >
                    {changingPassword ? 'Updating...' : 'Update password'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card padding="md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#17150F] flex items-center gap-2">
                  <LogOut className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />
                  Sign out
                </h3>
                <p className="text-xs text-[#6E6556] mt-0.5">Ends your session in this browser.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={logout}
                leftIcon={<LogOut className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Sign out
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 6: RESET APPLICATION DATA (DANGER ZONE) */}
      {activeTab === 'reset' && (
        <Card className="border-[#F3C9C2]">
          <CardHeader className="border-[#F3C9C2]">
            <div>
              <CardTitle className="text-[#A61F1F] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                Reset workspace data
              </CardTitle>
              <CardDescription>
                Permanently delete operational records and start fresh. Logins, settings and billing records are kept.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] space-y-2">
                <h4 className="font-semibold text-[#A61F1F] flex items-center gap-1.5 text-xs">
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Deleted
                </h4>
                <ul className="space-y-1 text-xs text-[#6E2A22] list-disc list-inside">
                  <li>Campaigns &amp; Campaign queues</li>
                  <li>Leads &amp; Customer contact records</li>
                  <li>Call records, Transcripts &amp; Audio recordings</li>
                  <li>Lead notes &amp; Lead activity logs</li>
                  <li>Qualification classifications (HOT / WARM / COLD)</li>
                  <li>Appointments &amp; Scheduled meetings</li>
                  <li>AI Manager conversation histories</li>
                  <li>Knowledge Base operational documents &amp; chunks</li>
                  <li>Operational event notifications</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0] space-y-2">
                <h4 className="font-semibold text-[#0F7240] flex items-center gap-1.5 text-xs">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Kept
                </h4>
                <ul className="space-y-1 text-xs text-[#0F5A33] list-disc list-inside">
                  <li>User accounts, emails &amp; password hashes</li>
                  <li>Organization identity &amp; business profile</li>
                  <li>Workspace roles, memberships &amp; permissions</li>
                  <li>Integration and webhook settings</li>
                  <li>Paid invoices &amp; legally required billing records</li>
                  <li>Credit wallet balance ledger records</li>
                  <li>Database structure, schema &amp; system tables</li>
                  <li>Audit log entries recording accountability</li>
                </ul>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FFF7E6] border border-[#F2D9A6] text-xs text-[#8F5300] leading-relaxed">
              This permanently deletes operational data for <strong>{organization?.name}</strong> and cannot be
              undone. You will be asked to type a confirmation phrase.
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-[#6E6556]">
                {isAdminOrOwner ? 'Owners and admins can do this.' : 'Only owners and admins can reset workspace data.'}
              </span>
              <Button
                type="button"
                variant="danger"
                disabled={!isAdminOrOwner}
                onClick={() => {
                  setResetModalOpen(true);
                  setConfirmationPhrase('');
                  setResetError(null);
                }}
                leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
              >
                Reset workspace data
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Confirmation Dialog Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        size="md"
        title={
          <span className="inline-flex items-center gap-2 text-[#A61F1F]">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            Reset workspace data?
          </span>
        }
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#17150F] leading-relaxed">
            You are about to permanently delete all operational records for workspace{' '}
            <strong>{organization?.name}</strong>.
          </p>

          <div className="p-3.5 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] text-xs text-[#A61F1F] space-y-1">
            <div>All campaigns, leads, calls, transcripts, and appointments will be removed.</div>
            <div>
              Your user login, password, organization settings, and voice gateway credentials will
              remain safe.
            </div>
          </div>

          <FormField
            label={
              <span>
                Type{' '}
                <span className="font-mono text-[#C62828] font-bold">
                  RESET MY ORGANIZATION DATA
                </span>{' '}
                below to confirm
              </span>
            }
          >
            <Input
              type="text"
              value={confirmationPhrase}
              onChange={(e) => setConfirmationPhrase(e.target.value)}
              placeholder="RESET MY ORGANIZATION DATA"
              className="font-mono"
            />
          </FormField>

          {resetError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDF1EF] border border-[#F3C9C2] text-[#A61F1F] text-xs">
              {resetError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E6DFD1]">
            <Button variant="outline" size="sm" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={resetting}
              disabled={confirmationPhrase.trim() !== 'RESET MY ORGANIZATION DATA' || resetting}
              onClick={handleExecuteReset}
              leftIcon={!resetting ? <Trash2 className="w-3.5 h-3.5" /> : undefined}
            >
              Delete permanently
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reset Summary Modal */}
      <Modal
        open={Boolean(resetSummary)}
        onClose={() => setResetSummary(null)}
        size="md"
        title={
          <span className="inline-flex items-center gap-2 text-[#138A4B]">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            Workspace data reset
          </span>
        }
      >
        {resetSummary && (
          <div className="space-y-4 text-xs">
            <p className="text-[#17150F]">
              Operational records for <strong>{resetSummary.organizationName}</strong> were deleted.
            </p>

            <div className="p-3.5 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] space-y-2">
              <div className="font-semibold text-[#17150F] flex items-center justify-between text-xs">
                <span>Records deleted</span>
                <span className="tabular-nums text-[#A61F1F] font-semibold">
                  {resetSummary.deleted.totalOperationalRecords} records
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#6E6556]">
                <div>
                  Campaigns:{' '}
                  <span className="tabular-nums text-[#17150F]">{resetSummary.deleted.campaigns}</span>
                </div>
                <div>
                  Leads &amp; Contacts:{' '}
                  <span className="tabular-nums text-[#17150F]">{resetSummary.deleted.leads}</span>
                </div>
                <div>
                  Call Records:{' '}
                  <span className="tabular-nums text-[#17150F]">
                    {resetSummary.deleted.callRecords}
                  </span>
                </div>
                <div>
                  Appointments:{' '}
                  <span className="tabular-nums text-[#17150F]">
                    {resetSummary.deleted.appointments}
                  </span>
                </div>
                <div>
                  Lead Notes:{' '}
                  <span className="tabular-nums text-[#17150F]">{resetSummary.deleted.leadNotes}</span>
                </div>
                <div>
                  AI Conversations:{' '}
                  <span className="tabular-nums text-[#17150F]">
                    {resetSummary.deleted.aiConversations}
                  </span>
                </div>
                <div>
                  Knowledge Docs:{' '}
                  <span className="tabular-nums text-[#17150F]">
                    {resetSummary.deleted.knowledgeDocuments}
                  </span>
                </div>
                <div>
                  Notifications:{' '}
                  <span className="tabular-nums text-[#17150F]">
                    {resetSummary.deleted.notifications}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#EEF7EF] border border-[#C7E8D0] space-y-2">
              <div className="font-semibold text-[#0F7240] text-xs">
                Kept
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#0F5A33]">
                <div>
                  Active Users:{' '}
                  <span className="tabular-nums font-semibold">{resetSummary.preserved.users}</span>
                </div>
                <div>
                  Team Members:{' '}
                  <span className="tabular-nums font-semibold">
                    {resetSummary.preserved.organizationMembers}
                  </span>
                </div>
                <div>
                  Configured Agents:{' '}
                  <span className="tabular-nums font-semibold">{resetSummary.preserved.agents}</span>
                </div>
                <div>
                  Paid Invoices:{' '}
                  <span className="tabular-nums font-semibold">{resetSummary.preserved.invoices}</span>
                </div>
                <div>
                  Ledger Balances:{' '}
                  <span className="tabular-nums font-semibold">
                    {resetSummary.preserved.creditTransactions}
                  </span>
                </div>
                <div>
                  Webhook Settings:{' '}
                  <span className="tabular-nums font-semibold">
                    {resetSummary.preserved.webhookConfigs}
                  </span>
                </div>
              </div>
              <div className="text-[11px] text-[#0F7240] pt-1 font-medium">
                {resetSummary.preserved.providerSettings}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E6DFD1]">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setResetSummary(null);
                  window.location.reload();
                }}
              >
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
          <FormSkeleton fields={5} />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
