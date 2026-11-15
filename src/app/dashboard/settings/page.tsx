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
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/components/auth/AuthProvider';
import { PERMISSIONS, hasPermission } from '@/lib/auth/rbac';

export default function SettingsPage() {
  const { user, organization, membership, loading: authLoading, refreshAuth, logout } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [savingOrg, setSavingOrg] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [copiedOrgId, setCopiedOrgId] = useState(false);
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');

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
          const orgData = await orgRes.json();
          const org = orgData.organization;
          setOrgForm({
            name: org.name || '',
            legalName: org.legal_name || org.name || '',
            industry: org.industry || '',
            displayName: org.display_name || org.name || '',
            logoUrl: org.logo_url || '',
            description: org.description || '',
            contactEmail: org.contact_email || '',
            contactPhone: org.contact_phone || '',
            website: org.website || '',
            address: org.address || '',
            createdAt: org.created_at || '',
          });
        }

        setUserProfileForm({
          fullName: user.fullName || '',
          phone: user.phone || '',
        });
      } catch (err: any) {
        console.error('Settings load error:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [organization, user]);

  const handleOrgSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOrg(true);

    try {
      const res = await fetch('/api/organization', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: orgForm.displayName,
          logoUrl: orgForm.logoUrl,
          legalName: orgForm.legalName,
          description: orgForm.description,
          contactEmail: orgForm.contactEmail,
          contactPhone: orgForm.contactPhone,
          website: orgForm.website,
          address: orgForm.address,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to update organization');
      }

      toast.success('Organization profile saved successfully');
      await refreshAuth();
    } catch (err: any) {
      toast.error(err.message || 'Error updating organization');
    } finally {
      setSavingOrg(false);
    }
  };

  const handleUserProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);

    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userProfileForm),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to update personal profile');
      }

      toast.success('Personal profile updated successfully');
      await refreshAuth();
    } catch (err: any) {
      toast.error(err.message || 'Error updating personal profile');
    } finally {
      setSavingUser(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }

    setChangingPassword(true);

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(passwordForm),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to change password');
      }

      setPasswordSuccess('Password changed successfully. Your account is secured.');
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

  const copyOrgId = () => {
    if (!organization?.id) return;
    navigator.clipboard.writeText(organization.id);
    setCopiedOrgId(true);
    setTimeout(() => setCopiedOrgId(false), 2000);
  };

  if (authLoading || !user || !organization || !membership || loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isOwner = membership.role === 'ORGANIZATION_OWNER';
  const canManageOrg = hasPermission(
    membership.role,
    PERMISSIONS.ORG_MANAGE_PROFILE,
    membership.permissions
  );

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

        <main className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6 pb-12">
          {/* Header Title & Status Overview */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-stone-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#FF6A00]" />
                Workspace & Profile Settings
              </h2>
              <p className="text-xs text-stone-500 mt-1">
                Manage organization identity, personal contact details, security credentials, and account status.
              </p>
            </div>

            {/* Account Status Badges */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Active & Operational
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-stone-100 text-stone-700 border border-zinc-700">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FF6A00]" />
                {membership.role.replace('ORGANIZATION_', '')}
              </span>
            </div>
          </div>

          {/* Account & Organization Metadata Summary Card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-xl p-4">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-stone-500">
                Organization Tenant ID
              </div>
              <div className="flex items-center justify-between mt-1.5">
                <span className="font-mono text-xs text-stone-900 truncate max-w-[190px]" title={organization.id}>
                  {organization.id}
                </span>
                <button
                  type="button"
                  onClick={copyOrgId}
                  className="p-1 rounded hover:bg-stone-100 text-stone-500 hover:text-stone-900 transition-colors"
                  title="Copy Tenant ID"
                >
                  {copiedOrgId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="text-[10px] text-stone-400 mt-1">
                Unique identifier for API integrations & carrier filings
              </div>
            </div>

            <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-xl p-4">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-stone-500">
                Workspace Established
              </div>
              <div className="flex items-center gap-2 mt-1.5 text-xs text-stone-900 font-medium">
                <Calendar className="w-3.5 h-3.5 text-[#FF6A00]" />
                <span>
                  {orgForm.createdAt ? new Date(orgForm.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  }) : 'Active Workspace'}
                </span>
              </div>
              <div className="text-[10px] text-stone-400 mt-1">
                Account creation timestamp and compliance audit anchor
              </div>
            </div>

            <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-xl p-4">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-stone-500">
                Telephony Billing Rate
              </div>
              <div className="flex items-center gap-1.5 mt-1.5 text-xs text-emerald-400 font-bold">
                <span>₹{(organization.telephonyRatePerMin || 3.50).toFixed(2)}</span>
                <span className="text-stone-400 font-normal">/ billable minute</span>
              </div>
              <div className="text-[10px] text-stone-400 mt-1">
                True Postpaid usage model with whole-minute settlement
              </div>
            </div>
          </div>

          {/* SECTION 1: ORGANIZATION & BUSINESS PROFILE */}
          <form onSubmit={handleOrgSubmit} className="space-y-6">
            <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-xl p-6 space-y-4">
              <div className="border-b border-[#EBE6DC] pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">Business Identity & Categorization</h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Customer-facing brand profile and legal entity parameters.
                  </p>
                </div>
                {!canManageOrg && (
                  <span className="text-xs text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-md border border-amber-500/20 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Read-Only Role
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Immutable Industry */}
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5 flex items-center justify-between">
                    <span>Business Industry / Category</span>
                    <span className="text-[10px] text-amber-400 flex items-center gap-1 font-semibold uppercase tracking-wider">
                      <Lock className="w-3 h-3" /> Immutable
                    </span>
                  </label>
                  <input
                    type="text"
                    disabled
                    value={orgForm.industry}
                    className="w-full bg-[#FAF7F2]/60 border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-500 cursor-not-allowed"
                  />
                  <p className="text-[11px] text-stone-400 mt-1">
                    Established upon tenant creation to safeguard compliance and model tuning.
                  </p>
                </div>

                {/* Display Name */}
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Public Display Name
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canManageOrg}
                    value={orgForm.displayName}
                    onChange={(e) => setOrgForm({ ...orgForm, displayName: e.target.value })}
                    className={`w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand ${
                      !canManageOrg ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                  <p className="text-[11px] text-stone-400 mt-1">
                    Shown to users, operators, and customer-facing agent introductions.
                  </p>
                </div>

                {/* Organization Logo URL */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1.5 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-stone-500" />
                    <span>Organization Logo URL</span>
                  </label>
                  <div className="flex items-center gap-3">
                    {orgForm.logoUrl ? (
                      <img
                        src={orgForm.logoUrl}
                        alt="Logo Preview"
                        className="w-10 h-10 rounded-lg object-cover border border-zinc-700 shrink-0 bg-[#FAF7F2]"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg border border-dashed border-zinc-700 bg-[#FAF7F2] flex items-center justify-center text-stone-400 text-[10px] font-semibold uppercase shrink-0">
                        Logo
                      </div>
                    )}
                    <input
                      type="url"
                      disabled={!canManageOrg}
                      placeholder="https://your-domain.com/assets/logo.png"
                      value={orgForm.logoUrl}
                      onChange={(e) => setOrgForm({ ...orgForm, logoUrl: e.target.value })}
                      className={`flex-1 bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand ${
                        !canManageOrg ? 'opacity-60 cursor-not-allowed' : ''
                      }`}
                    />
                  </div>
                  <p className="text-[11px] text-stone-400 mt-1">
                    Direct HTTPS URL to brand icon (PNG, SVG, JPG). Displayed in header and workspace sidebar.
                  </p>
                </div>

                {/* Legal Name */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1.5 flex items-center justify-between">
                    <span>Registered Legal Entity Name</span>
                    {!isOwner && (
                      <span className="text-[10px] text-stone-400 flex items-center gap-1">
                        <Lock className="w-3 h-3" /> Owner Permission Required
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={orgForm.legalName}
                    onChange={(e) => setOrgForm({ ...orgForm, legalName: e.target.value })}
                    className={`w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand ${
                      !isOwner ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                  <p className="text-[11px] text-stone-400 mt-1">
                    Formal legal entity name used on GST invoices, tax compliance, and telecom carrier registrations.
                  </p>
                </div>

                {/* Description */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Organization Business Description
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canManageOrg}
                    value={orgForm.description}
                    onChange={(e) => setOrgForm({ ...orgForm, description: e.target.value })}
                    placeholder="Briefly describe your company's core services, offerings, and customer audience..."
                    className={`w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand ${
                      !canManageOrg ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Official Contact & Location Card */}
            <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-stone-900 border-b border-[#EBE6DC] pb-3">
                Official Contact & Location Details
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-stone-500" />
                    <span>Contact Email</span>
                  </label>
                  <input
                    type="email"
                    disabled={!canManageOrg}
                    value={orgForm.contactEmail}
                    onChange={(e) => setOrgForm({ ...orgForm, contactEmail: e.target.value })}
                    placeholder="contact@company.com"
                    className={`w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand ${
                      !canManageOrg ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-stone-500" />
                    <span>Contact Phone</span>
                  </label>
                  <input
                    type="tel"
                    disabled={!canManageOrg}
                    value={orgForm.contactPhone}
                    onChange={(e) => setOrgForm({ ...orgForm, contactPhone: e.target.value })}
                    placeholder="+91 22 1234 5678"
                    className={`w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand ${
                      !canManageOrg ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-stone-500" />
                    <span>Website URL</span>
                  </label>
                  <input
                    type="url"
                    disabled={!canManageOrg}
                    value={orgForm.website}
                    onChange={(e) => setOrgForm({ ...orgForm, website: e.target.value })}
                    placeholder="https://company.com"
                    className={`w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand ${
                      !canManageOrg ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-stone-500" />
                    <span>Registered Address</span>
                  </label>
                  <input
                    type="text"
                    disabled={!canManageOrg}
                    value={orgForm.address}
                    onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })}
                    placeholder="Tower B, Nariman Point, Mumbai, MH"
                    className={`w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand ${
                      !canManageOrg ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                </div>
              </div>

              {canManageOrg && (
                <div className="flex justify-end pt-3 border-t border-[#EBE6DC]">
                  <button
                    type="submit"
                    disabled={savingOrg}
                    className="px-5 py-2.5 rounded-lg bg-[#FF6A00] hover:bg-[#FF6A00]-hover text-black font-semibold text-xs transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
                  >
                    {savingOrg ? (
                      <div className="w-3.5 h-3.5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>Save Organization Settings</span>
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* SECTION 2: PERSONAL USER PROFILE */}
          <form onSubmit={handleUserProfileSubmit} className="space-y-4">
            <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-xl p-6 space-y-4">
              <div className="border-b border-[#EBE6DC] pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                    <User className="w-4 h-4 text-[#FF6A00]" />
                    Personal User Profile
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Update your personal account name and contact number.
                  </p>
                </div>
                <span className="text-xs text-stone-500">User ID: {user.id.slice(0, 8)}...</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={userProfileForm.fullName}
                    onChange={(e) => setUserProfileForm({ ...userProfileForm, fullName: e.target.value })}
                    className="w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={userProfileForm.phone}
                    onChange={(e) => setUserProfileForm({ ...userProfileForm, phone: e.target.value })}
                    className="w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5 flex items-center justify-between">
                    <span>Email Address</span>
                    <span className="text-[10px] text-stone-400 flex items-center gap-1 font-semibold uppercase">
                      <Lock className="w-3 h-3" /> Auth Identity
                    </span>
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user.email}
                    className="w-full bg-[#FAF7F2]/60 border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-500 cursor-not-allowed"
                  />
                  <p className="text-[11px] text-stone-400 mt-1">
                    Primary login identity. Managed through organization security administrator.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Assigned Workspace Role
                  </label>
                  <div className="px-3 py-2 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] text-sm text-stone-700 flex items-center justify-between">
                    <span>{membership.role.replace('ORGANIZATION_', '')}</span>
                    <span className="text-[10px] bg-[#FF6A00]/10 text-[#FF6A00] px-2 py-0.5 rounded font-semibold border border-brand/20">
                      Active Seat
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-1">
                    Permissions configured under Team & Roles settings.
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-[#EBE6DC]">
                <button
                  type="submit"
                  disabled={savingUser}
                  className="px-5 py-2.5 rounded-lg bg-stone-100 hover:bg-zinc-700 text-stone-900 font-semibold text-xs transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {savingUser ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save Personal Details</span>
                </button>
              </div>
            </div>
          </form>

          {/* SECTION 3: SECURITY & PASSWORD CHANGE */}
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-xl p-6 space-y-4">
              <div className="border-b border-[#EBE6DC] pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#FF6A00]" />
                    Security & Account Authentication
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Change your password through the secure authentication provider.
                  </p>
                </div>
                <span className="text-xs text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Encrypted Session
                </span>
              </div>

              {passwordError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              {passwordSuccess && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    className="w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand"
                    placeholder="••••••••"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    className="w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand"
                    placeholder="At least 8 characters"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    className="w-full bg-[#FAF7F2] border border-[#EBE6DC] rounded-lg px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-brand"
                    placeholder="Re-enter new password"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#EBE6DC]">
                <span className="text-[11px] text-stone-400">
                  Changing your password will maintain your existing active session while invalidating previous passwords.
                </span>
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="px-5 py-2.5 rounded-lg bg-stone-100 hover:bg-zinc-700 text-stone-900 font-semibold text-xs transition-all shadow-md flex items-center gap-2 disabled:opacity-50 shrink-0"
                >
                  {changingPassword ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Key className="w-3.5 h-3.5" />
                  )}
                  <span>Change Password</span>
                </button>
              </div>
            </div>
          </form>

          {/* SECTION 4: SESSION & SIGN OUT */}
          <div className="bg-white shadow-sm border border-[#EBE6DC] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-stone-900 flex items-center gap-2">
                <LogOut className="w-4 h-4 text-rose-400" />
                Session & Sign Out
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Securely terminate your authenticated session across India Calling.
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 font-semibold text-xs transition-all flex items-center gap-2 self-start sm:self-auto"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log Out of Workspace</span>
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
