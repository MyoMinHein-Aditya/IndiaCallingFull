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
  RotateCw,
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
import { PERMISSIONS, hasPermission } from '@/lib/auth/rbac';

type SettingsTab =
  | 'profile'
  | 'organization'
  | 'preferences'
  | 'integrations'
  | 'security'
  | 'reset';

const VALID_TABS: readonly SettingsTab[] = [
  'profile',
  'organization',
  'preferences',
  'integrations',
  'security',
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

      toast.success('Workspace profile updated successfully');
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

      toast.success('Personal profile updated successfully');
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
      setPasswordError('New password and confirm password do not match');
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters long');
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

      setPasswordSuccess('Password changed successfully');
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      toast.success('Password changed successfully');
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
      toast.success('Organization application operational data reset successfully');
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
    ? hasPermission(membership.role, PERMISSIONS.ORG_MANAGE_PROFILE, membership.permissions)
    : false;

  const isAdminOrOwner =
    membership?.role === 'ORGANIZATION_OWNER' || membership?.role === 'ORGANIZATION_ADMIN';

  const tabItems: TabItem[] = [
    { id: 'profile', label: 'Profile', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'organization', label: 'Workspace', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'preferences', label: 'Notifications', icon: <Bell className="w-3.5 h-3.5" /> },
    { id: 'integrations', label: 'Integrations', icon: <Webhook className="w-3.5 h-3.5" /> },
    { id: 'security', label: 'Security', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'reset', label: 'Data Reset', icon: <AlertTriangle className="w-3.5 h-3.5" /> },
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
        subtitle="Manage your personal profile, workspace identity, notification preferences, integrations, and security."
        actions={
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E4E4E7] text-xs shadow-[0_1px_2px_rgba(24,24,27,0.03)]">
            <span className="text-[#71717A]">Workspace ID:</span>
            <span className="font-mono text-[#18181B] font-semibold truncate max-w-[130px]">
              {organization?.id}
            </span>
            <button
              type="button"
              onClick={handleCopyOrgId}
              className="p-1 rounded-md hover:bg-[#F4F4F5] text-[#71717A] hover:text-[#18181B] transition-colors"
              title="Copy ID"
              aria-label="Copy Workspace ID"
            >
              {copiedOrgId ? (
                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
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
        ariaLabel="Settings Sections"
      />

      {/* TAB 1: PERSONAL PROFILE */}
      {activeTab === 'profile' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#EA580C]" />
                Personal Profile
              </CardTitle>
              <CardDescription>
                Update your individual display name, authenticated email, and direct mobile number.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveUserProfile} className="space-y-4 max-w-xl">
              <FormField label="Full Name" required>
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
                label="Email Address (Account Identifier)"
                hint="Primary email address cannot be changed directly for security compliance."
              >
                <Input type="email" value={user?.email || ''} disabled />
              </FormField>

              <FormField label="Mobile Number">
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
                  Save Profile Changes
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
                <Building2 className="w-4 h-4 text-[#EA580C]" />
                Organization &amp; Legal Identity
              </CardTitle>
              <CardDescription>
                Company branding, sector classification, and official business contact information.
              </CardDescription>
            </div>
            {!canManageOrg && <Badge variant="warning">Read-Only (Requires Org Admin)</Badge>}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveOrganization} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Company Name" required>
                  <Input
                    type="text"
                    value={orgForm.name}
                    onChange={(e) => setOrgForm((prev) => ({ ...prev, name: e.target.value }))}
                    disabled={!canManageOrg}
                    required
                  />
                </FormField>

                <FormField label="Legal Registered Entity Name">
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
                      <Lock className="w-3 h-3 text-[#71717A]" />
                      <span>Business Category / Industry</span>
                    </span>
                  }
                  hint="Business category is locked after onboarding to prevent compliance domain mismatch."
                >
                  <Input type="text" readOnly disabled value={industryLabel} />
                </FormField>

                <FormField label="Support Contact Email">
                  <Input
                    type="email"
                    value={orgForm.contactEmail}
                    onChange={(e) =>
                      setOrgForm((prev) => ({ ...prev, contactEmail: e.target.value }))
                    }
                    disabled={!canManageOrg}
                  />
                </FormField>

                <FormField label="Support Contact Phone">
                  <Input
                    type="tel"
                    value={orgForm.contactPhone}
                    onChange={(e) =>
                      setOrgForm((prev) => ({ ...prev, contactPhone: e.target.value }))
                    }
                    disabled={!canManageOrg}
                  />
                </FormField>

                <FormField label="Corporate Website URL">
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
                    className="text-xs font-medium text-[#EA580C] hover:text-[#C2410C] inline-flex items-center gap-1.5"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>Configure TRAI DLT &amp; DPDP Compliance</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={savingOrg}
                    leftIcon={!savingOrg ? <Save className="w-4 h-4" /> : undefined}
                  >
                    Save Organization Profile
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: PREFERENCES & NOTIFICATIONS */}
      {activeTab === 'preferences' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#EA580C]" />
                Account Preferences &amp; Notification Alerts
              </CardTitle>
              <CardDescription>
                Control alert delivery preferences for call completions, low balances, and campaign
                milestones.
              </CardDescription>
            </div>
            <Link href="/dashboard/settings/notifications">
              <Button variant="outline" size="sm" rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}>
                Full Matrix
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-4 max-w-xl">
            <div className="flex items-center justify-between p-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5]">
              <div>
                <div className="text-xs font-semibold text-[#18181B]">
                  Low Credit Balance Warning
                </div>
                <div className="text-xs text-[#71717A] mt-0.5">
                  Receive email notifications when balance falls below ₹500
                </div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#EA580C] rounded" />
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5]">
              <div>
                <div className="text-xs font-semibold text-[#18181B]">
                  Campaign Completion Summary
                </div>
                <div className="text-xs text-[#71717A] mt-0.5">
                  Receive executive summary report upon campaign completion
                </div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#EA580C] rounded" />
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5]">
              <div>
                <div className="text-xs font-semibold text-[#18181B]">
                  High-Value Lead Qualified Alert
                </div>
                <div className="text-xs text-[#71717A] mt-0.5">
                  Instant notification when an agent marks a lead as Interested
                </div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#EA580C] rounded" />
            </div>

            <div className="pt-2">
              <Button
                type="button"
                variant="primary"
                onClick={() => toast.success('Notification preferences updated')}
                leftIcon={<Save className="w-4 h-4" />}
              >
                Save Preferences
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: INTEGRATIONS */}
      {activeTab === 'integrations' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Webhook className="w-4 h-4 text-[#EA580C]" />
                Available Integrations
              </CardTitle>
              <CardDescription>
                Connect India Calling with external telecommunications, CRM systems, and AI execution
                pipelines.
              </CardDescription>
            </div>
            <Link href="/dashboard/settings/integrations">
              <Button variant="primary" size="sm" rightIcon={<ArrowUpRight className="w-3.5 h-3.5" />}>
                Configure Webhooks &amp; Gateways
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#18181B]">
                  Voice AI Telephony Gateway
                </span>
                <Badge variant="success" dot>
                  CONNECTED
                </Badge>
              </div>
              <p className="text-xs text-[#71717A] leading-relaxed">
                Powers real-time speech-to-text, LLM orchestration, and low-latency voice synthesis
                for your agents. Credentials remain masked and encrypted at rest.
              </p>
            </div>

            <div className="p-4 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#18181B]">
                  CRM &amp; Webhook Delivery
                </span>
                <Badge variant="orange">CONFIGURABLE</Badge>
              </div>
              <p className="text-xs text-[#71717A] leading-relaxed">
                Deliver HMAC-signed live call transcripts, recordings, and lead extractions directly
                to your CRM endpoints with retry logs.
              </p>
            </div>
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
                  <Key className="w-4 h-4 text-[#EA580C]" />
                  Change Password
                </CardTitle>
                <CardDescription>
                  Ensure your account uses a strong, unique password with at least 8 characters.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {passwordError && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}
              {passwordSuccess && (
                <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                <FormField label="Current Password" required>
                  <Input
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                    }
                    required
                  />
                </FormField>

                <FormField label="New Password" required>
                  <Input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))
                    }
                    required
                  />
                </FormField>

                <FormField label="Confirm New Password" required>
                  <Input
                    type="password"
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
                    Update Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card padding="md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#18181B] flex items-center gap-2">
                  <LogOut className="w-4 h-4 text-[#DC2626]" />
                  Active Session &amp; Sign Out
                </h3>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Terminate your authenticated session on this browser device.
                </p>
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={logout}
                leftIcon={<LogOut className="w-3.5 h-3.5" />}
              >
                Log Out of Workspace
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 6: RESET APPLICATION DATA (DANGER ZONE) */}
      {activeTab === 'reset' && (
        <Card className="border-[#FECACA]">
          <CardHeader className="border-[#FECACA]/60">
            <div>
              <CardTitle className="text-[#DC2626] flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Reset Application Data
              </CardTitle>
              <CardDescription>
                Clean operational records and start with a fresh workspace without affecting account
                logins or organization configuration.
              </CardDescription>
            </div>
            <Badge variant="error">Danger Zone</Badge>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-2">
                <h4 className="font-semibold text-[#B91C1C] flex items-center gap-1.5 text-xs">
                  <Trash2 className="w-3.5 h-3.5" />
                  Operational Data That Will Be Reset
                </h4>
                <ul className="space-y-1 text-xs text-[#7F1D1D] list-disc list-inside">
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

              <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-2">
                <h4 className="font-semibold text-[#15803D] flex items-center gap-1.5 text-xs">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Critical Data That Will Be Preserved
                </h4>
                <ul className="space-y-1 text-xs text-[#166534] list-disc list-inside">
                  <li>User accounts, emails &amp; password hashes</li>
                  <li>Organization identity &amp; business profile</li>
                  <li>Workspace roles, memberships &amp; permissions</li>
                  <li>Voice Gateway &amp; Groq integration credentials &amp; API keys</li>
                  <li>Paid invoices &amp; legally required billing records</li>
                  <li>Credit wallet balance ledger records</li>
                  <li>Database structure, schema &amp; system tables</li>
                  <li>Audit log entries recording accountability</li>
                </ul>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] leading-relaxed">
              <strong>Notice:</strong> This action permanently deletes operational data for
              workspace <strong>{organization?.name}</strong>. It cannot be undone. To prevent
              accidental execution, you will be required to type a confirmation phrase.
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-[#71717A]">
                Action restricted to Organization Owners &amp; Administrators.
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
                leftIcon={<Trash2 className="w-4 h-4" />}
              >
                Reset Application Data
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
          <span className="inline-flex items-center gap-2 text-[#DC2626]">
            <AlertTriangle className="w-5 h-5" />
            Confirm Application Data Reset
          </span>
        }
      >
        <div className="space-y-4 text-xs">
          <p className="text-[#18181B] leading-relaxed">
            You are about to permanently delete all operational records for workspace{' '}
            <strong>{organization?.name}</strong>.
          </p>

          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-1">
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
                <span className="font-mono text-[#DC2626] font-bold">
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
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs">
              {resetError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E4E7]">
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
              Permanently Reset Data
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
          <span className="inline-flex items-center gap-2 text-[#16A34A]">
            <CheckCircle2 className="w-5 h-5" />
            Workspace Data Reset Complete
          </span>
        }
      >
        {resetSummary && (
          <div className="space-y-4 text-xs">
            <p className="text-[#18181B]">
              Operational test records for <strong>{resetSummary.organizationName}</strong> have
              been successfully purged.
            </p>

            <div className="p-3.5 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] space-y-2">
              <div className="font-semibold text-[#18181B] flex items-center justify-between text-xs">
                <span>Operational Records Removed</span>
                <span className="font-mono text-[#DC2626] font-bold">
                  {resetSummary.deleted.totalOperationalRecords} records
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#71717A]">
                <div>
                  Campaigns:{' '}
                  <span className="font-mono text-[#18181B]">{resetSummary.deleted.campaigns}</span>
                </div>
                <div>
                  Leads &amp; Contacts:{' '}
                  <span className="font-mono text-[#18181B]">{resetSummary.deleted.leads}</span>
                </div>
                <div>
                  Call Records:{' '}
                  <span className="font-mono text-[#18181B]">
                    {resetSummary.deleted.callRecords}
                  </span>
                </div>
                <div>
                  Appointments:{' '}
                  <span className="font-mono text-[#18181B]">
                    {resetSummary.deleted.appointments}
                  </span>
                </div>
                <div>
                  Lead Notes:{' '}
                  <span className="font-mono text-[#18181B]">{resetSummary.deleted.leadNotes}</span>
                </div>
                <div>
                  AI Conversations:{' '}
                  <span className="font-mono text-[#18181B]">
                    {resetSummary.deleted.aiConversations}
                  </span>
                </div>
                <div>
                  Knowledge Docs:{' '}
                  <span className="font-mono text-[#18181B]">
                    {resetSummary.deleted.knowledgeDocuments}
                  </span>
                </div>
                <div>
                  Notifications:{' '}
                  <span className="font-mono text-[#18181B]">
                    {resetSummary.deleted.notifications}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-2">
              <div className="font-semibold text-[#15803D] text-xs">
                Critical Configuration &amp; Credentials Preserved
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#166534]">
                <div>
                  Active Users:{' '}
                  <span className="font-mono font-semibold">{resetSummary.preserved.users}</span>
                </div>
                <div>
                  Team Members:{' '}
                  <span className="font-mono font-semibold">
                    {resetSummary.preserved.organizationMembers}
                  </span>
                </div>
                <div>
                  Configured Agents:{' '}
                  <span className="font-mono font-semibold">{resetSummary.preserved.agents}</span>
                </div>
                <div>
                  Paid Invoices:{' '}
                  <span className="font-mono font-semibold">{resetSummary.preserved.invoices}</span>
                </div>
                <div>
                  Ledger Balances:{' '}
                  <span className="font-mono font-semibold">
                    {resetSummary.preserved.creditTransactions}
                  </span>
                </div>
                <div>
                  Webhook Settings:{' '}
                  <span className="font-mono font-semibold">
                    {resetSummary.preserved.webhookConfigs}
                  </span>
                </div>
              </div>
              <div className="text-[11px] text-[#15803D] pt-1 font-medium">
                {resetSummary.preserved.providerSettings}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E4E4E7]">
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
