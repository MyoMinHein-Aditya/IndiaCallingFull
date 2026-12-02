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
      icon: <Megaphone className="w-4 h-4 text-[#E65C00]" />,
      inAppKey: 'inAppCampaigns' as const,
      emailKey: 'emailCampaigns' as const,
    },
    {
      id: 'calls',
      title: 'Calls & Qualified Leads',
      description:
        'Get notified when calls complete with interested or qualified prospects (HOT/WARM leads).',
      icon: <PhoneCall className="w-4 h-4 text-[#138A4B]" />,
      inAppKey: 'inAppCalls' as const,
      emailKey: 'emailCalls' as const,
    },
    {
      id: 'appointments',
      title: 'Appointments & Calendar Bookings',
      description:
        'Instant alerts for confirmed customer appointments, rescheduling updates, and cancellations.',
      icon: <CalendarCheck className="w-4 h-4 text-[#2F5E8C]" />,
      inAppKey: 'inAppAppointments' as const,
      emailKey: 'emailAppointments' as const,
    },
    {
      id: 'billing',
      title: 'Billing, Invoices & Balance Alerts',
      description:
        'Monthly invoice generation, payment receipts, due date notices, and low credit balance warnings.',
      icon: <CreditCard className="w-4 h-4 text-[#17150F]" />,
      inAppKey: 'inAppBilling' as const,
      emailKey: 'emailBilling' as const,
    },
    {
      id: 'integrations',
      title: 'CRM Webhooks & Integration Failures',
      description:
        'Critical alerts when outgoing CRM webhooks fail, time out, or exhaust automatic retries.',
      icon: <Network className="w-4 h-4 text-[#B26A00]" />,
      inAppKey: 'inAppIntegrations' as const,
      emailKey: 'emailIntegrations' as const,
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 pb-12">
      <PageHeader
        title="Notifications"
        subtitle="Choose which events reach you in the app and by email."
        breadcrumbs={[
          { label: 'Settings', href: '/dashboard/settings' },
          { label: 'Notifications' },
        ]}
      />

      {/* Email Provider Transparency Alert */}
      <Card padding="md" className="flex items-start gap-3">
        <Mail className="w-4 h-4 text-[#6E6556] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex-1 min-w-0 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#17150F]">Email delivery</span>
            {providerStatus.emailProviderConfigured ? (
              <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
                Sending via {providerStatus.activeProvider}
              </Badge>
            ) : (
              <Badge variant="warning" icon={<AlertCircle className="w-3 h-3" />}>
                Email is not set up
              </Badge>
            )}
          </div>
          <p className="text-[#6E6556] mt-1 leading-relaxed">
            {providerStatus.emailProviderConfigured
              ? `Email notifications you turn on are sent to ${user.email}.`
              : 'No email service is configured on this server, so no emails are sent even if you turn them on. In-app notifications always work.'}
          </p>
        </div>
      </Card>

      {/* Preferences Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <Card className="overflow-hidden">
          <CardHeader className="bg-[#FAF7F0]">
            <div>
              <CardTitle>Events</CardTitle>
              <CardDescription>Turn each channel on or off per type of event.</CardDescription>
            </div>
            <div className="flex items-center gap-6 text-xs font-semibold text-[#6E6556] shrink-0">
              <div className="flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5" />
                <span>In app</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </div>
            </div>
          </CardHeader>

          <div className="divide-y divide-[#E6DFD1]">
            {notificationCategories.map((cat) => (
              <div
                key={cat.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF7F0] transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] flex items-center justify-center shrink-0" aria-hidden="true">
                    {cat.icon}
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-[#17150F]">{cat.title}</h4>
                    <p className="text-xs text-[#6E6556] mt-0.5 max-w-xl leading-relaxed">
                      {cat.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-8 self-end sm:self-center mr-1 shrink-0">
                  <label
                    className="relative inline-flex items-center cursor-pointer"
                    title="In app"
                  >
                    <span className="sr-only">{cat.title}: in app</span>
                    <input
                      type="checkbox"
                      checked={preferences[cat.inAppKey]}
                      onChange={() => handleToggle(cat.inAppKey)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-[#D6CCB9] peer-focus-visible:ring-2 peer-focus-visible:ring-[#E65C00] peer-focus-visible:ring-offset-2 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#FFFDF8] after:border-[#E6DFD1] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#E65C00]" />
                  </label>

                  <label
                    className="relative inline-flex items-center cursor-pointer"
                    title="Email"
                  >
                    <span className="sr-only">{cat.title}: email</span>
                    <input
                      type="checkbox"
                      checked={preferences[cat.emailKey]}
                      onChange={() => handleToggle(cat.emailKey)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-[#D6CCB9] peer-focus-visible:ring-2 peer-focus-visible:ring-[#E65C00] peer-focus-visible:ring-offset-2 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#FFFDF8] after:border-[#E6DFD1] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#E65C00]" />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#6E6556]">
            These apply only to you in{' '}
            <strong className="text-[#17150F]">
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
            {saving ? 'Saving...' : 'Save preferences'}
          </Button>
        </div>
      </form>
    </div>
  );
}
