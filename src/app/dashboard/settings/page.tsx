'use client';

import React, { useState, useEffect } from 'react';
import {
  Building2,
  Lock,
  Mail,
  Phone,
  Globe,
  MapPin,
  Save,
  User,
  Key,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Copy,
  Check,
  LogOut,
  Image as ImageIcon,
  AlertCircle,
  Bell,
  Sliders,
  Webhook,
  RotateCw,
  AlertTriangle,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/components/auth/AuthProvider';
import { PERMISSIONS, hasPermission } from '@/lib/auth/rbac';

export default function SettingsPage() {
  const { user, organization, membership, loading: authLoading, refreshAuth, logout } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'profile' | 'organization' | 'preferences' | 'integrations' | 'security' | 'reset'>('profile');
  const [savingOrg, setSavingOrg] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [copiedOrgId, setCopiedOrgId] = useState(false);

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
    } catch (err: any) {
      toast.error(err.message || 'Error updating workspace');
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
    } catch (err: any) {
      toast.error(err.message || 'Error updating profile');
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
    } catch (err: any) {
      setPasswordError(err.message || 'Error changing password');
      toast.error(err.message || 'Error changing password');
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
      setConfirmationPhrase('');
      toast.success('Organization application operational data reset successfully');
    } catch (err: any) {
      setResetError(err.message || 'Error executing reset');
      toast.error(err.message || 'Error executing reset');
    } finally {
      setResetting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center space-y-3">
        <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
        <p className="text-xs text-[#71717A]">Loading account settings...</p>
      </div>
    );
  }

  const isOwner = membership?.role === 'ORGANIZATION_OWNER';
  const canManageOrg = membership ? hasPermission(
    membership.role,
    PERMISSIONS.ORG_MANAGE_PROFILE,
    membership.permissions
  ) : false;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#121214] flex items-center gap-2.5">
            <Sliders className="w-6 h-6 text-[#FF6A00]" />
            Settings
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Manage your personal profile, workspace details, notification channels, and security settings.
          </p>
        </div>

        {/* Workspace Quick ID */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-xs shadow-xs">
          <span className="text-[#71717A]">Workspace ID:</span>
          <span className="font-mono text-[#121214] font-semibold truncate max-w-[120px]">
            {organization?.id}
          </span>
          <button
            onClick={handleCopyOrgId}
            className="p-1 rounded-md hover:bg-[#F4F4F5] text-[#71717A] hover:text-[#121214]"
            title="Copy ID"
          >
            {copiedOrgId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2 overflow-x-auto scrollbar-none text-xs font-semibold">
        {[
          { id: 'profile', label: 'Personal Profile', icon: User },
          { id: 'organization', label: 'Organization Info', icon: Building2 },
          { id: 'preferences', label: 'Preferences & Notifications', icon: Bell },
          { id: 'integrations', label: 'Integrations', icon: Webhook },
          { id: 'security', label: 'Security & Sign Out', icon: ShieldCheck },
          { id: 'reset', label: 'Reset Application Data', icon: AlertTriangle },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#FF6A00] text-white shadow-xs'
                  : 'bg-white text-[#71717A] hover:text-[#121214] hover:bg-[#F4F5F7] border border-[#E5E7EB]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PERSONAL PROFILE */}
      {activeTab === 'profile' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-6">
          <div>
            <h3 className="text-sm font-bold text-[#121214] flex items-center gap-2">
              <User className="w-4 h-4 text-[#FF6A00]" />
              Personal Profile
            </h3>
            <p className="text-xs text-[#71717A] mt-0.5">
              Update your individual display name, authenticated email, and direct mobile number.
            </p>
          </div>

          <form onSubmit={handleSaveUserProfile} className="space-y-4 max-w-xl">
            <div>
              <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                value={userProfileForm.fullName}
                onChange={(e) => setUserProfileForm((prev) => ({ ...prev, fullName: e.target.value }))}
                required
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                Email Address (Account Identifier)
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-500 cursor-not-allowed"
              />
              <p className="text-[10px] text-[#71717A] mt-1">
                Primary email address cannot be changed directly for security compliance.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                Mobile Number
              </label>
              <input
                type="tel"
                value={userProfileForm.phone}
                onChange={(e) => setUserProfileForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00]"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingUser}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white shadow-xs flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {savingUser ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Profile Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: ORGANIZATION INFORMATION */}
      {activeTab === 'organization' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#121214] flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#FF6A00]" />
                Organization &amp; Legal Identity
              </h3>
              <p className="text-xs text-[#71717A] mt-0.5">
                Company branding, sector classification, and official business contact information.
              </p>
            </div>
            {!canManageOrg && (
              <span className="text-[10px] px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                Read-Only (Requires Org Admin)
              </span>
            )}
          </div>

          <form onSubmit={handleSaveOrganization} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Company Name
                </label>
                <input
                  type="text"
                  value={orgForm.name}
                  onChange={(e) => setOrgForm((prev) => ({ ...prev, name: e.target.value }))}
                  disabled={!canManageOrg}
                  required
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] disabled:bg-[#F4F5F7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Legal Registered Entity Name
                </label>
                <input
                  type="text"
                  value={orgForm.legalName}
                  onChange={(e) => setOrgForm((prev) => ({ ...prev, legalName: e.target.value }))}
                  disabled={!canManageOrg}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] disabled:bg-[#F4F5F7]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#121214] flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-neutral-400" />
                    <span>Business Category / Industry</span>
                  </label>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#F4F5F7] text-[#71717A] border border-[#E5E7EB] font-medium">
                    Fixed After Onboarding
                  </span>
                </div>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={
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
                      : orgForm.industry || 'Enterprise Sector'
                  }
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[#71717A] cursor-not-allowed select-none font-medium"
                />
                <p className="text-[10px] text-[#71717A] mt-1">
                  Business category is locked to prevent compliance domain mismatch and cannot be altered in settings.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Support Contact Email
                </label>
                <input
                  type="email"
                  value={orgForm.contactEmail}
                  onChange={(e) => setOrgForm((prev) => ({ ...prev, contactEmail: e.target.value }))}
                  disabled={!canManageOrg}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] disabled:bg-[#F4F5F7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Support Contact Phone
                </label>
                <input
                  type="tel"
                  value={orgForm.contactPhone}
                  onChange={(e) => setOrgForm((prev) => ({ ...prev, contactPhone: e.target.value }))}
                  disabled={!canManageOrg}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] disabled:bg-[#F4F5F7]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Corporate Website URL
                </label>
                <input
                  type="url"
                  value={orgForm.website}
                  onChange={(e) => setOrgForm((prev) => ({ ...prev, website: e.target.value }))}
                  disabled={!canManageOrg}
                  placeholder="https://yourcompany.in"
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00] disabled:bg-[#F4F5F7]"
                />
              </div>
            </div>

            {canManageOrg && (
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingOrg}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white shadow-xs flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  {savingOrg ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save Organization Profile</span>
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 3: PREFERENCES & NOTIFICATIONS */}
      {activeTab === 'preferences' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-6">
          <div>
            <h3 className="text-sm font-bold text-[#121214] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#FF6A00]" />
              Account Preferences &amp; Notification Alerts
            </h3>
            <p className="text-xs text-[#71717A] mt-0.5">
              Control alert delivery preferences for call completions, low balances, and campaign milestones.
            </p>
          </div>

          <div className="space-y-4 max-w-xl">
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-[#E5E7EB] bg-[#F4F5F7]">
              <div>
                <div className="text-xs font-semibold text-[#121214]">Low Credit Balance Warning</div>
                <div className="text-[11px] text-[#71717A]">Receive email notifications when balance falls below ₹500</div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#FF6A00] rounded" />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl border border-[#E5E7EB] bg-[#F4F5F7]">
              <div>
                <div className="text-xs font-semibold text-[#121214]">Campaign Completion Summary</div>
                <div className="text-[11px] text-[#71717A]">Receive executive summary report upon campaign completion</div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#FF6A00] rounded" />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl border border-[#E5E7EB] bg-[#F4F5F7]">
              <div>
                <div className="text-xs font-semibold text-[#121214]">High-Value Lead Qualified Alert</div>
                <div className="text-[11px] text-[#71717A]">Instant notification when an agent marks a lead as Interested</div>
              </div>
              <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#FF6A00] rounded" />
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => toast.success('Notification preferences updated')}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white shadow-xs"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: INTEGRATIONS */}
      {activeTab === 'integrations' && (
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-6">
          <div>
            <h3 className="text-sm font-bold text-[#121214] flex items-center gap-2">
              <Webhook className="w-4 h-4 text-[#FF6A00]" />
              Available Integrations
            </h3>
            <p className="text-xs text-[#71717A] mt-0.5">
              Connect India Calling with external telecommunications, CRM systems, and AI execution pipelines.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-[#E5E7EB] bg-[#F4F5F7] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#121214]">Voice AI Telephony Gateway</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                  CONNECTED
                </span>
              </div>
              <p className="text-xs text-[#71717A]">
                Powers real-time speech-to-text, LLM orchestration, and low-latency voice synthesis for your agents.
              </p>
            </div>

            <div className="p-4 rounded-2xl border border-[#E5E7EB] bg-[#F4F5F7] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#121214]">CRM &amp; Webhook Delivery</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold border border-amber-200">
                  CONFIGURABLE
                </span>
              </div>
              <p className="text-xs text-[#71717A]">
                Deliver live call transcripts, recordings, and lead extractions directly to your CRM endpoints.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SECURITY & SIGN OUT */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Password Change Card */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#121214] flex items-center gap-2">
                <Key className="w-4 h-4 text-[#FF6A00]" />
                Change Password
              </h3>
              <p className="text-xs text-[#71717A] mt-0.5">
                Ensure your account uses a strong, unique password with at least 8 characters.
              </p>
            </div>

            {passwordError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}
            {passwordSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                  required
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                  required
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                  required
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-[#FF6A00] focus:border-[#FF6A00]"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white shadow-xs flex items-center gap-2 transition-all disabled:opacity-50"
                >
                  {changingPassword ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>Update Password</span>
                </button>
              </div>
            </form>
          </div>

          {/* Session & Sign Out Card */}
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-[#121214] flex items-center gap-2">
                <LogOut className="w-4 h-4 text-rose-500" />
                Active Session &amp; Sign Out
              </h3>
              <p className="text-xs text-[#71717A] mt-0.5">
                Terminate your authenticated session on this browser device.
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs transition-colors flex items-center gap-2 shrink-0 self-start sm:self-auto"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log Out of Workspace</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: RESET APPLICATION DATA (DANGER ZONE) */}
      {activeTab === 'reset' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-rose-200 p-6 shadow-xs space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-rose-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  Reset Application Data
                </h3>
                <p className="text-xs text-[#71717A] mt-1">
                  Intended for development and testing workflows where you want to clean operational records and start with a fresh workspace without affecting account logins or organization configuration.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 uppercase tracking-wider shrink-0">
                Danger Zone
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Deleted Items Box */}
              <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-200 space-y-2">
                <h4 className="font-bold text-rose-800 flex items-center gap-1.5 text-xs">
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  Operational Data That Will Be Reset:
                </h4>
                <ul className="space-y-1 text-[11px] text-rose-950/80 list-disc list-inside">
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

              {/* Preserved Items Box */}
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2">
                <h4 className="font-bold text-emerald-800 flex items-center gap-1.5 text-xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Critical Data That Will Be Preserved:
                </h4>
                <ul className="space-y-1 text-[11px] text-emerald-950/80 list-disc list-inside">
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

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              <strong>Notice:</strong> This action permanently deletes operational data for workspace <strong>{organization?.name}</strong>. It cannot be undone. To prevent accidental execution, you will be required to type a confirmation phrase.
            </div>

            <div className="pt-2 flex items-center justify-between">
              <span className="text-[11px] text-neutral-500">
                Action restricted to Organization Owners &amp; Administrators.
              </span>
              <button
                type="button"
                onClick={() => {
                  setResetModalOpen(true);
                  setConfirmationPhrase('');
                  setResetError(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-xs transition-colors flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset Application Data</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog Modal */}
      {resetModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 className="text-sm font-bold">Confirm Application Data Reset</h3>
              </div>
              <button
                onClick={() => setResetModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-rose-100 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-[#121214] leading-relaxed">
                You are about to permanently delete all operational records for workspace <strong>{organization?.name}</strong>.
              </p>

              <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 text-[11px] text-rose-900 space-y-1">
                <div>• All campaigns, leads, calls, transcripts, and appointments will be removed.</div>
                <div>• Your user login, password, organization settings, and voice gateway credentials will remain safe.</div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#121214] mb-1.5">
                  Type <span className="font-mono text-rose-700 font-bold">RESET MY ORGANIZATION DATA</span> below to confirm:
                </label>
                <input
                  type="text"
                  value={confirmationPhrase}
                  onChange={(e) => setConfirmationPhrase(e.target.value)}
                  placeholder="RESET MY ORGANIZATION DATA"
                  className="w-full px-3.5 py-2 font-mono text-xs rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[#121214] focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              </div>

              {resetError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {resetError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteReset}
                  disabled={confirmationPhrase.trim() !== 'RESET MY ORGANIZATION DATA' || resetting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-2 shadow-xs disabled:opacity-50 transition-all"
                >
                  {resetting ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>Permanently Reset Data</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Summary Modal */}
      {resetSummary && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold">Workspace Data Reset Complete</h3>
              </div>
              <button
                onClick={() => setResetSummary(null)}
                className="p-1.5 rounded-xl hover:bg-emerald-100 text-neutral-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-[#121214]">
                Operational test records for <strong>{resetSummary.organizationName}</strong> have been successfully purged.
              </p>

              {/* Deleted Counts */}
              <div className="p-3.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                <div className="font-bold text-[#121214] flex items-center justify-between text-xs">
                  <span>Operational Records Removed</span>
                  <span className="font-mono text-rose-600 font-bold">{resetSummary.deleted.totalOperationalRecords} records</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-[#71717A]">
                  <div>Campaigns: <span className="font-mono text-[#121214]">{resetSummary.deleted.campaigns}</span></div>
                  <div>Leads &amp; Contacts: <span className="font-mono text-[#121214]">{resetSummary.deleted.leads}</span></div>
                  <div>Call Records: <span className="font-mono text-[#121214]">{resetSummary.deleted.callRecords}</span></div>
                  <div>Appointments: <span className="font-mono text-[#121214]">{resetSummary.deleted.appointments}</span></div>
                  <div>Lead Notes: <span className="font-mono text-[#121214]">{resetSummary.deleted.leadNotes}</span></div>
                  <div>AI Conversations: <span className="font-mono text-[#121214]">{resetSummary.deleted.aiConversations}</span></div>
                  <div>Knowledge Docs: <span className="font-mono text-[#121214]">{resetSummary.deleted.knowledgeDocuments}</span></div>
                  <div>Notifications: <span className="font-mono text-[#121214]">{resetSummary.deleted.notifications}</span></div>
                </div>
              </div>

              {/* Preserved Counts */}
              <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2">
                <div className="font-bold text-emerald-900 text-xs">
                  Critical Configuration &amp; Credentials Preserved
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-emerald-800">
                  <div>Active Users: <span className="font-mono font-semibold">{resetSummary.preserved.users}</span></div>
                  <div>Team Members: <span className="font-mono font-semibold">{resetSummary.preserved.organizationMembers}</span></div>
                  <div>Configured Agents: <span className="font-mono font-semibold">{resetSummary.preserved.agents}</span></div>
                  <div>Paid Invoices: <span className="font-mono font-semibold">{resetSummary.preserved.invoices}</span></div>
                  <div>Ledger Balances: <span className="font-mono font-semibold">{resetSummary.preserved.creditTransactions}</span></div>
                  <div>Webhook Settings: <span className="font-mono font-semibold">{resetSummary.preserved.webhookConfigs}</span></div>
                </div>
                <div className="text-[10px] text-emerald-700 pt-1 font-medium">
                  ✓ {resetSummary.preserved.providerSettings}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetSummary(null);
                    window.location.reload();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white font-semibold text-xs shadow-xs"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}