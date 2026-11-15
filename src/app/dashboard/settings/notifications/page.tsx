'use client';

import React, { useState, useEffect } from 'react';
import {
  Bell,
  Mail,
  Megaphone,
  PhoneCall,
  CalendarCheck,
  CreditCard,
  Network,
  Save,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Sparkles,
  Info,
} from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/components/auth/AuthProvider';

export default function NotificationPreferencesPage() {
  const { user, organization, membership, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [dateRange, setDateRange] = useState<'today' | '7d' | '30d' | 'all'>('30d');

  const [providerStatus, setProviderStatus] = useState<{
    emailProviderConfigured: boolean;
    activeProvider: string;
  }>({ emailProviderConfigured: false, activeProvider: 'None' });

  const [preferences, setPreferences] = useState({
    inAppCampaigns: true,
    inAppCalls: true,
    inAppAppointments: true,
    inAppBilling: true,
    inAppIntegrations: true,
    emailCampaigns: false,
    emailCalls: false,
    emailAppointments: true,
    emailBilling: true,
    emailIntegrations: true,
  });

  useEffect(() => {
    async function loadPreferences() {
      if (!organization || !user) return;
      try {
        const res = await fetch('/api/settings/notifications');
        if (res.ok) {
          const data = await res.json();
          if (data.preferences) {
            setPreferences({
              inAppCampaigns: data.preferences.inAppCampaigns,
              inAppCalls: data.preferences.inAppCalls,
              inAppAppointments: data.preferences.inAppAppointments,
              inAppBilling: data.preferences.inAppBilling,
              inAppIntegrations: data.preferences.inAppIntegrations,
              emailCampaigns: data.preferences.emailCampaigns,
              emailCalls: data.preferences.emailCalls,
              emailAppointments: data.preferences.emailAppointments,
              emailBilling: data.preferences.emailBilling,
              emailIntegrations: data.preferences.emailIntegrations,
            });
          }
          if (data.providerStatus) {
            setProviderStatus(data.providerStatus);
          }
        }
      } catch (err) {
        console.error('Failed to load notification preferences:', err);
      } finally {
        setLoading(false);
      }
    }

    loadPreferences();
  }, [organization, user]);

  const handleToggle = (key: keyof typeof preferences) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/settings/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preferences),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save notification preferences');
      }

      toast.success('Notification preferences updated successfully');
    } catch (err: any) {
      toast.error(err.message || 'Error updating preferences');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user || !organization || !membership || loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const notificationCategories = [
    {
      id: 'campaigns',
      title: 'Campaign Status & Lifecycle',
      description: 'Receive notifications when AI calling campaigns start, complete, pause, or finish dispatching leads.',
      icon: <Megaphone className="w-4 h-4 text-purple-600" />,
      inAppKey: 'inAppCampaigns' as const,
      emailKey: 'emailCampaigns' as const,
    },
    {
      id: 'calls',
      title: 'Calls & Qualified Leads',
      description: 'Get notified when calls complete with interested or qualified prospects (HOT/WARM leads).',
      icon: <PhoneCall className="w-4 h-4 text-emerald-600" />,
      inAppKey: 'inAppCalls' as const,
      emailKey: 'emailCalls' as const,
    },
    {
      id: 'appointments',
      title: 'Appointments & Calendar Bookings',
      description: 'Instant alerts for confirmed customer appointments, rescheduling updates, and cancellations.',
      icon: <CalendarCheck className="w-4 h-4 text-teal-600" />,
      inAppKey: 'inAppAppointments' as const,
      emailKey: 'emailAppointments' as const,
    },
    {
      id: 'billing',
      title: 'Billing, Invoices & Balance Alerts',
      description: 'Monthly invoice generation, payment receipts, due date notices, and low credit balance warnings.',
      icon: <CreditCard className="w-4 h-4 text-blue-600" />,
      inAppKey: 'inAppBilling' as const,
      emailKey: 'emailBilling' as const,
    },
    {
      id: 'integrations',
      title: 'CRM Webhooks & Integration Failures',
      description: 'Critical alerts when outgoing CRM webhooks fail, time out, or exhaust automatic retries.',
      icon: <Network className="w-4 h-4 text-amber-600" />,
      inAppKey: 'inAppIntegrations' as const,
      emailKey: 'emailIntegrations' as const,
    },
  ];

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
          {/* Header Title */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#FF6A00]" />
                <h2 className="text-xl font-bold text-stone-900 tracking-tight">
                  Notification Preferences
                </h2>
              </div>
              <p className="text-xs text-stone-500 mt-1">
                Customize how and when you receive in-app alerts and email notifications across platform events.
              </p>
            </div>
          </div>

          {/* Email Provider Transparency Alert */}
          <div className="p-4 rounded-2xl bg-white border border-[#EBE6DC] shadow-sm flex items-start gap-3">
            <div className="p-2 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] text-stone-700 shrink-0">
              <Mail className="w-4 h-4 text-[#FF6A00]" />
            </div>
            <div className="flex-1 min-w-0 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-stone-900">Email Notification Status:</span>
                {providerStatus.emailProviderConfigured ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E8F8EE] text-[#008A3E] border border-[#B3E8C4]">
                    <CheckCircle2 className="w-3 h-3" />
                    Provider Active ({providerStatus.activeProvider})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFF9EB] text-[#B45309] border border-[#FDE68A]">
                    <AlertCircle className="w-3 h-3" />
                    No Outbound Email Provider Configured
                  </span>
                )}
              </div>
              <p className="text-stone-500 mt-1 leading-relaxed">
                {providerStatus.emailProviderConfigured
                  ? `Outbound email dispatch is active via ${providerStatus.activeProvider}. Enabled email notifications will be delivered to your account email (${user.email}).`
                  : `In accordance with platform compliance, emails are only dispatched when an outbound email service (Resend / SendGrid / SMTP) is configured on this instance. In-app notification center alerts are always active.`}
              </p>
            </div>
          </div>

          {/* Preferences Form */}
          <form onSubmit={handleSave} className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#EBE6DC] shadow-sm overflow-hidden">
              <div className="p-4 border-b border-[#EBE6DC] bg-[#FAF7F2]/60 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">Event Categories & Channels</h3>
                  <p className="text-xs text-stone-500 mt-0.5">Toggle delivery channels per event category.</p>
                </div>
                <div className="flex items-center gap-6 text-xs font-semibold text-stone-600 mr-4">
                  <div className="flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-stone-400" />
                    <span>In-App</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-stone-400" />
                    <span>Email</span>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[#F5EFE6]">
                {notificationCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF7F2]/40 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] shrink-0 mt-0.5">
                        {cat.icon}
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold text-stone-900">{cat.title}</h4>
                        <p className="text-[11px] text-stone-500 mt-0.5 max-w-xl leading-relaxed">
                          {cat.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-8 self-end sm:self-center mr-2">
                      {/* In-App Toggle */}
                      <label className="relative inline-flex items-center cursor-pointer" title="In-App Notification">
                        <input
                          type="checkbox"
                          checked={preferences[cat.inAppKey]}
                          onChange={() => handleToggle(cat.inAppKey)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF6A00]"></div>
                      </label>

                      {/* Email Toggle */}
                      <label className="relative inline-flex items-center cursor-pointer" title="Email Notification">
                        <input
                          type="checkbox"
                          checked={preferences[cat.emailKey]}
                          onChange={() => handleToggle(cat.emailKey)}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF6A00]"></div>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-stone-400">
                Preferences are scoped to your user account inside {organization.displayName || organization.name}.
              </span>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-stone-900 text-white font-medium text-xs hover:bg-stone-800 transition-all duration-150 active:scale-95 flex items-center gap-2 shadow-sm disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Saving Changes...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Preferences</span>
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
