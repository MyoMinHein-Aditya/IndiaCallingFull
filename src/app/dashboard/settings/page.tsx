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
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/components/auth/AuthProvider';

export default function SettingsPage() {
  const { user, organization, membership, loading: authLoading, refreshAuth } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');

  const [formData, setFormData] = useState({
    name: '',
    legalName: '',
    industry: '',
    displayName: '',
    description: '',
    contactEmail: '',
    contactPhone: '',
    website: '',
    address: '',
  });

  useEffect(() => {
    async function loadData() {
      if (!organization) return;
      try {
        const orgRes = await fetch('/api/organization');
        if (orgRes.ok) {
          const orgData = await orgRes.json();
          const org = orgData.organization;
          setFormData({
            name: org.name || '',
            legalName: org.legal_name || org.name || '',
            industry: org.industry || '',
            displayName: org.display_name || org.name || '',
            description: org.description || '',
            contactEmail: org.contact_email || '',
            contactPhone: org.contact_phone || '',
            website: org.website || '',
            address: org.address || '',
          });
        }
      } catch (err: any) {
        console.error('Settings load error:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [organization]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const res = await fetch('/api/organization', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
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
      setSaving(false);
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

        <main className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-brand" />
              Organization & Business Profile
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Manage your business identity, contact information, and tenant legal identity.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Identity & Legal Card */}
            <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-white border-b border-zinc-800/80 pb-3 flex items-center justify-between">
                <span>Business Identity & Categorization</span>
                <span className="text-[11px] font-normal text-zinc-500">Tenant ID: {organization.id}</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Immutable Industry */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center justify-between">
                    <span>Business Industry / Category</span>
                    <span className="text-[10px] text-amber-400 flex items-center gap-1 font-semibold uppercase tracking-wider">
                      <Lock className="w-3 h-3" /> Immutable
                    </span>
                  </label>
                  <input
                    type="text"
                    disabled
                    value={formData.industry}
                    className="w-full bg-zinc-900/60 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-400 cursor-not-allowed"
                  />
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Established upon tenant creation to safeguard compliance and model tuning.
                  </p>
                </div>

                {/* Display Name */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Public Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.displayName}
                    onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand"
                  />
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Shown to users, operators, and customer-facing agent introductions.
                  </p>
                </div>

                {/* Legal Name */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center justify-between">
                    <span>Registered Legal Entity Name</span>
                    {!isOwner && (
                      <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                        <Lock className="w-3 h-3" /> Owner Permission Required
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={formData.legalName}
                    onChange={(e) => setFormData({ ...formData, legalName: e.target.value })}
                    className={`w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand ${
                      !isOwner ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Formal legal name for invoices, tax compliance, and telecom carrier registrations.
                  </p>
                </div>

                {/* Description */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Organization Business Description
                  </label>
                  <textarea
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Briefly describe your company's core services, offerings, and customer audience..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand"
                  />
                </div>
              </div>
            </div>

            {/* Contact Information Card */}
            <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-semibold text-white border-b border-zinc-800/80 pb-3">
                Official Contact & Location Details
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Contact Email</span>
                  </label>
                  <input
                    type="email"
                    value={formData.contactEmail}
                    onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                    placeholder="contact@company.com"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Contact Phone</span>
                  </label>
                  <input
                    type="tel"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    placeholder="+91 22 1234 5678"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Website URL</span>
                  </label>
                  <input
                    type="url"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://company.com"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Registered Address</span>
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Tower B, Nariman Point, Mumbai, MH"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand"
                  />
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-lg bg-brand hover:bg-brand-hover text-black font-semibold text-sm transition-all shadow-lg shadow-brand/20 flex items-center gap-2 disabled:opacity-50"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Organization Settings</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
