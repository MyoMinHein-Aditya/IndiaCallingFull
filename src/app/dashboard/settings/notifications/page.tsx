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
} from 'lucide-react';
import {
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  Badge,
  Button,
  SectionSkeleton,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/components/auth/AuthProvider';

export default function NotificationPreferencesPage() {
  const { user, organization, membership, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating preferences';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user || !organization || !membership || loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
        <SectionSkeleton />
        <SectionSkeleton />
      </div>
    );
  }

  const notificationCategories = [
    {
      id: 'campaigns',
      title: 'Campaign Status & Lifecycle',
      description:
        'Receive notifications when AI calling campaigns start, complete, pause, or finish dispatching leads.',
      icon: <Megaphone className="w-4 h-4 text-[#EA580C]" />,
      inAppKey: 'inAppCampaigns' as const,
      emailKey: 'emailCampaigns' as const,
    },
    {
      id: 'calls',
      title: 'Calls & Qualified Leads',
      description:
        'Get notified when calls complete with interested or qualified prospects (HOT/WARM leads).',
      icon: <PhoneCall className="w-4 h-4 text-[#16A34A]" />,
      inAppKey: 'inAppCalls' as const,
      emailKey: 'emailCalls' as const,
    },
    {
      id: 'appointments',
      title: 'Appointments & Calendar Bookings',
      description:
        'Instant alerts for confirmed customer appointments, rescheduling updates, and cancellations.',
      icon: <CalendarCheck className="w-4 h-4 text-[#2563EB]" />,
      inAppKey: 'inAppAppointments' as const,
      emailKey: 'emailAppointments' as const,
    },
    {
      id: 'billing',
      title: 'Billing, Invoices & Balance Alerts',
      description:
        'Monthly invoice generation, payment receipts, due date notices, and low credit balance warnings.',
      icon: <CreditCard className="w-4 h-4 text-[#18181B]" />,
      inAppKey: 'inAppBilling' as const,
      emailKey: 'emailBilling' as const,
    },
    {
      id: 'integrations',
      title: 'CRM Webhooks & Integration Failures',
      description:
        'Critical alerts when outgoing CRM webhooks fail, time out, or exhaust automatic retries.',
      icon: <Network className="w-4 h-4 text-[#D97706]" />,
      inAppKey: 'inAppIntegrations' as const,
      emailKey: 'emailIntegrations' as const,
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 pb-12">
      <PageHeader
        title="Notification Preferences"
        subtitle="Customize how and when you receive in-app alerts and email notifications across platform events."
        breadcrumbs={[
          { label: 'Settings', href: '/dashboard/settings' },
          { label: 'Notification Preferences' },
        ]}
        badge={
          <Badge variant="orange" icon={<Bell className="w-3 h-3" />}>
            Alert Routing
          </Badge>
        }
      />

      {/* Email Provider Transparency Alert */}
      <Card padding="md" className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-[#EA580C] flex items-center justify-center shrink-0">
          <Mail className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#18181B]">Email Notification Status</span>
            {providerStatus.emailProviderConfigured ? (
              <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
                Provider Active ({providerStatus.activeProvider})
              </Badge>
            ) : (
              <Badge variant="warning" icon={<AlertCircle className="w-3 h-3" />}>
                No Outbound Email Provider Configured
              </Badge>
            )}
          </div>
          <p className="text-[#71717A] mt-1 leading-relaxed">
            {providerStatus.emailProviderConfigured
              ? `Outbound email dispatch is active via ${providerStatus.activeProvider}. Enabled email notifications will be delivered to your account email (${user.email}).`
              : 'In accordance with platform compliance, emails are only dispatched when an outbound email service (Resend / SendGrid / SMTP) is configured on this instance. In-app notification center alerts are always active.'}
          </p>
        </div>
      </Card>

      {/* Preferences Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <Card className="overflow-hidden">
          <CardHeader className="bg-[#FAFAFA]">
            <div>
              <CardTitle className="text-sm">Event Categories &amp; Channels</CardTitle>
              <CardDescription>Toggle delivery channels per event category.</CardDescription>
            </div>
            <div className="flex items-center gap-6 text-xs font-semibold text-[#71717A] shrink-0">
              <div className="flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5" />
                <span>In-App</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </div>
            </div>
          </CardHeader>

          <div className="divide-y divide-[#E4E4E7]">
            {notificationCategories.map((cat) => (
              <div
                key={cat.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center shrink-0">
                    {cat.icon}
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-[#18181B]">{cat.title}</h4>
                    <p className="text-xs text-[#71717A] mt-0.5 max-w-xl leading-relaxed">
                      {cat.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-8 self-end sm:self-center mr-1 shrink-0">
                  <label
                    className="relative inline-flex items-center cursor-pointer"
                    title="In-App Notification"
                  >
                    <input
                      type="checkbox"
                      checked={preferences[cat.inAppKey]}
                      onChange={() => handleToggle(cat.inAppKey)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-[#D4D4D8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#E4E4E7] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#EA580C]" />
                  </label>

                  <label
                    className="relative inline-flex items-center cursor-pointer"
                    title="Email Notification"
                  >
                    <input
                      type="checkbox"
                      checked={preferences[cat.emailKey]}
                      onChange={() => handleToggle(cat.emailKey)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-[#D4D4D8] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#E4E4E7] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#EA580C]" />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#71717A]">
            Preferences are scoped to your user account inside{' '}
            <strong className="text-[#18181B]">
              {organization.displayName || organization.name}
            </strong>
            .
          </span>
          <Button
            type="submit"
            variant="primary"
            loading={saving}
            leftIcon={!saving ? <Save className="w-4 h-4" /> : undefined}
          >
            {saving ? 'Saving Changes...' : 'Save Preferences'}
          </Button>
        </div>
      </form>
    </div>
  );
}
