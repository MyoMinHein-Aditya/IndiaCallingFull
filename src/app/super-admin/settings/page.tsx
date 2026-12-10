'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  Building2,
  Clock,
  Save,
  RefreshCw,
  AlertTriangle,
  X,
  Gauge,
  Wrench,
} from 'lucide-react';
import {
  PageHeader,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  Modal,
  FormField,
  Input,
  Textarea,
  Select,
  FormSkeleton,
} from '@/components/ui';
import { VoicePlatformKeyCard } from '@/components/super-admin/VoicePlatformKeyCard';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

interface PlatformSettingsData {
  max_organizations_capacity: number;
  current_organizations_count: number;
  default_telephony_rate_per_min: number;
  calling_window: {
    start: string;
    end: string;
    timezone: string;
  };
  auto_suspension_overdue_days: number;
  platform_mode: string;
}

export default function SuperAdminSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [maxCapacity, setMaxCapacity] = useState<number>(100);
  const [defaultRate, setDefaultRate] = useState<number>(CUSTOMER_RATE_PER_MIN);
  const [windowStart, setWindowStart] = useState<string>('09:00');
  const [windowEnd, setWindowEnd] = useState<string>('21:00');
  const [autoSuspensionDays, setAutoSuspensionDays] = useState<number>(7);
  const [platformMode, setPlatformMode] = useState<string>('PRODUCTION');

  const [maintenanceEnabled, setMaintenanceEnabled] = useState<boolean>(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState<string>(
    "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly."
  );
  const [maintenanceEstimatedEnd, setMaintenanceEstimatedEnd] = useState<string>('');
  const [showConfirmToggle, setShowConfirmToggle] = useState<boolean>(false);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/super-admin/settings');
      if (!res.ok) throw new Error('Failed to load platform settings');
      const data = await res.json();
      setSettings(data);
      setMaxCapacity(data.max_organizations_capacity || 100);
      setDefaultRate(data.default_telephony_rate_per_min || CUSTOMER_RATE_PER_MIN);
      if (data.calling_window) {
        setWindowStart(data.calling_window.start || '09:00');
        setWindowEnd(data.calling_window.end || '21:00');
      }
      setAutoSuspensionDays(data.auto_suspension_overdue_days || 7);
      setPlatformMode(data.platform_mode || 'PRODUCTION');

      if (data.maintenance_mode) {
        setMaintenanceEnabled(Boolean(data.maintenance_mode.enabled));
        if (data.maintenance_mode.message) setMaintenanceMessage(data.maintenance_mode.message);
        if (
          data.maintenance_mode.estimatedEndTime ||
          data.maintenance_mode.estimated_end_time
        ) {
          setMaintenanceEstimatedEnd(
            data.maintenance_mode.estimatedEndTime || data.maintenance_mode.estimated_end_time
          );
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error loading settings';
      setNotification({ type: 'error', message: msg });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      setNotification(null);

      const payload = {
        max_organizations_capacity: Number(maxCapacity),
        default_telephony_rate_per_min: Number(defaultRate),
        calling_window: {
          start: windowStart,
          end: windowEnd,
          timezone: 'Asia/Kolkata',
        },
        auto_suspension_overdue_days: Number(autoSuspensionDays),
        platform_mode: platformMode,
        maintenance_mode: {
          enabled: maintenanceEnabled,
          message: maintenanceMessage,
          estimated_end_time: maintenanceEstimatedEnd.trim() || null,
        },
      };

      const res = await fetch('/api/super-admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Failed to update platform settings');
      }

      const updated = await res.json();
      setSettings(updated);
      setNotification({
        type: 'success',
        message: 'Platform settings and capacity updated successfully!',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save settings';
      setNotification({ type: 'error', message: msg });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <FormSkeleton fields={6} />
      </div>
    );
  }

  const currentCount = settings?.current_organizations_count || 0;
  const capacityPct = Math.min(100, Math.round((currentCount / Math.max(1, maxCapacity)) * 100));

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="Platform settings"
        subtitle="Workspace capacity, default calling rate, calling window, maintenance mode and the voice platform key."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadSettings}
            leftIcon={<RefreshCw className="h-3.5 w-3.5 text-[#E65C00]" />}
          >
            Reload
          </Button>
        }
      />

      {notification && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center justify-between ${
            notification.type === 'success'
              ? 'bg-[#EEF7EF] border-[#C7E8D0] text-[#0F7240]'
              : 'bg-[#FDF1EF] border-[#F3C9C2] text-[#A61F1F]'
          }`}
        >
          <span>{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-current opacity-70 hover:opacity-100"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Platform Capacity Gauge */}
      <Card padding="lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF4E8] text-[#E65C00] border border-[#FCD9B6] flex items-center justify-center shrink-0">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#17150F]">
                Platform Organization Capacity Gauge
              </h3>
              <p className="text-xs text-[#6E6556]">
                Total active &amp; provisioned customer organizations on India Calling
              </p>
            </div>
          </div>
          <span className="font-mono text-sm font-bold text-[#E65C00]">
            {currentCount} / {maxCapacity} ({capacityPct}%)
          </span>
        </div>

        <div className="w-full bg-[#F5F1E8] border border-[#E6DFD1] rounded-full h-3 overflow-hidden">
          <div
            style={{ width: `${capacityPct}%` }}
            className={`h-full rounded-full transition-all duration-500 ${
              capacityPct > 85
                ? 'bg-[#C62828]'
                : capacityPct > 60
                  ? 'bg-[#B26A00]'
                  : 'bg-[#E65C00]'
            }`}
          />
        </div>
        <p className="text-xs text-[#6E6556] mt-2.5">
          When this threshold is reached, automated onboarding is guarded to protect platform
          telephony SLA until capacity is scaled.
        </p>
      </Card>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Building2 className="h-4 w-4 text-[#E65C00]" />
              Tenant Capacity &amp; Provisioning
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <FormField
              label="Maximum Organizations Capacity"
              hint="Configurable platform owner limit (default: 100 organizations)"
            >
              <Input
                type="number"
                min={1}
                max={1000}
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(parseInt(e.target.value, 10) || 1)}
              />
            </FormField>

            <FormField
              label="Default Telephony Rate (₹ / Minute)"
              hint="Base rate applied to newly created tenant organizations"
            >
              <Input
                type="number"
                step="0.01"
                min={1}
                value={defaultRate}
                onChange={(e) => setDefaultRate(parseFloat(e.target.value) || 3.5)}
                className="font-mono"
              />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-[#138A4B]" />
              Telecom Compliance &amp; Calling Window (IST)
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <FormField
              label="Calling Window Start Time"
              hint="Daily dispatch opening (Indian Telecom compliant: 09:00 IST)"
            >
              <Input
                type="time"
                value={windowStart}
                onChange={(e) => setWindowStart(e.target.value)}
              />
            </FormField>

            <FormField
              label="Calling Window End Time"
              hint="Daily dispatch cutoff (Indian Telecom compliant: 21:00 IST)"
            >
              <Input
                type="time"
                value={windowEnd}
                onChange={(e) => setWindowEnd(e.target.value)}
              />
            </FormField>

            <FormField
              label="Overdue Invoice Auto-Suspension Grace (Days)"
              hint="Grace days allowed past invoice due date before automatic suspension"
            >
              <Input
                type="number"
                min={1}
                max={60}
                value={autoSuspensionDays}
                onChange={(e) => setAutoSuspensionDays(parseInt(e.target.value, 10) || 7)}
              />
            </FormField>

            <FormField label="Platform Operating Mode" hint="Global platform runtime state">
              <Select
                value={platformMode}
                onChange={(e) => setPlatformMode(e.target.value)}
                options={[
                  { value: 'PRODUCTION', label: 'PRODUCTION (Live Telephony & Billing)' },
                  { value: 'STAGING', label: 'STAGING / MAINTENANCE' },
                ]}
              />
            </FormField>
          </CardContent>
        </Card>

        {/* Global Maintenance Mode Card */}
        <Card>
          <CardHeader className="flex-col sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <Wrench className="h-4 w-4 text-[#E65C00] mt-1 shrink-0" />
              <div>
                <CardTitle className="text-sm">
                  Global Maintenance Mode (Organization Portal Guard)
                </CardTitle>
                <CardDescription>
                  When enabled, all organization portal routes &amp; client APIs display the
                  dedicated maintenance screen. Super Admin bypass remains active.
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <Badge variant={maintenanceEnabled ? 'error' : 'success'} dot>
                {maintenanceEnabled ? 'MAINTENANCE ON' : 'PORTAL NORMAL'}
              </Badge>
              <Button
                type="button"
                variant={maintenanceEnabled ? 'secondary' : 'danger'}
                size="sm"
                onClick={() => setShowConfirmToggle(true)}
              >
                {maintenanceEnabled ? 'Turn OFF Maintenance' : 'Turn ON Maintenance'}
              </Button>
            </div>
          </CardHeader>

          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <FormField
              label="Maintenance Display Notice"
              hint="Displayed prominently on the client maintenance landing view"
            >
              <Textarea
                rows={3}
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                placeholder="Message shown to organization users..."
              />
            </FormField>

            <FormField
              label="Optional Estimated Restoration Time (IST)"
              hint="Leave empty if completion window is indefinite. No fake timer is shown."
            >
              <Input
                type="datetime-local"
                value={maintenanceEstimatedEnd}
                onChange={(e) => setMaintenanceEstimatedEnd(e.target.value)}
              />
            </FormField>
          </CardContent>
        </Card>

        <Modal
          open={showConfirmToggle}
          onClose={() => setShowConfirmToggle(false)}
          size="sm"
          title={
            <span className="inline-flex items-center gap-2 text-[#B26A00]">
              <AlertTriangle className="w-5 h-5" />
              {maintenanceEnabled
                ? 'Disable Global Maintenance Mode?'
                : 'Enable Global Maintenance Mode?'}
            </span>
          }
        >
          <div className="space-y-4 text-xs">
            <p className="text-[#6E6556] leading-relaxed">
              {maintenanceEnabled
                ? 'This will immediately restore normal client access across all customer workspaces and organization APIs.'
                : 'This will temporarily restrict client portal access and display the maintenance page to all non-Super Admin organizations. Super Admin access remains unrestricted.'}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E6DFD1]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowConfirmToggle(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={maintenanceEnabled ? 'primary' : 'danger'}
                size="sm"
                onClick={() => {
                  setMaintenanceEnabled(!maintenanceEnabled);
                  setShowConfirmToggle(false);
                }}
              >
                {maintenanceEnabled ? 'Turn maintenance off' : 'Turn maintenance on'}
              </Button>
            </div>
          </div>
        </Modal>

        <div className="flex justify-end pt-1">
          <Button
            type="submit"
            variant="primary"
            loading={saving}
            leftIcon={!saving ? <Save className="h-4 w-4" /> : undefined}
          >
            {saving ? 'Saving...' : 'Save platform settings'}
          </Button>
        </div>
      </form>

      <VoicePlatformKeyCard />
    </div>
  );
}
