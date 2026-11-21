'use client';

import React, { useEffect, useState } from 'react';
import {
  Settings,
  Building2,
  Clock,
  IndianRupee,
  Save,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  X,
  Gauge,
  Wrench,
} from 'lucide-react';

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
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form states
  const [maxCapacity, setMaxCapacity] = useState<number>(100);
  const [defaultRate, setDefaultRate] = useState<number>(5.00);
  const [windowStart, setWindowStart] = useState<string>('09:00');
  const [windowEnd, setWindowEnd] = useState<string>('21:00');
  const [autoSuspensionDays, setAutoSuspensionDays] = useState<number>(7);
  const [platformMode, setPlatformMode] = useState<string>('PRODUCTION');

  // Maintenance mode states
  const [maintenanceEnabled, setMaintenanceEnabled] = useState<boolean>(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState<string>(
    "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly."
  );
  const [maintenanceEstimatedEnd, setMaintenanceEstimatedEnd] = useState<string>('');
  const [showConfirmToggle, setShowConfirmToggle] = useState<boolean>(false);

  async function loadSettings() {
    try {
      setLoading(true);
      const res = await fetch('/api/super-admin/settings');
      if (!res.ok) throw new Error('Failed to load platform settings');
      const data = await res.json();
      setSettings(data);
      setMaxCapacity(data.max_organizations_capacity || 100);
      setDefaultRate(data.default_telephony_rate_per_min || 5.00);
      if (data.calling_window) {
        setWindowStart(data.calling_window.start || '09:00');
        setWindowEnd(data.calling_window.end || '21:00');
      }
      setAutoSuspensionDays(data.auto_suspension_overdue_days || 7);
      setPlatformMode(data.platform_mode || 'PRODUCTION');

      if (data.maintenance_mode) {
        setMaintenanceEnabled(Boolean(data.maintenance_mode.enabled));
        if (data.maintenance_mode.message) setMaintenanceMessage(data.maintenance_mode.message);
        if (data.maintenance_mode.estimatedEndTime || data.maintenance_mode.estimated_end_time) {
          setMaintenanceEstimatedEnd(data.maintenance_mode.estimatedEndTime || data.maintenance_mode.estimated_end_time);
        }
      }
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Error loading settings' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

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
      setNotification({ type: 'success', message: 'Platform settings and capacity updated successfully!' });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-xs text-neutral-400">Loading Platform Settings...</p>
        </div>
      </div>
    );
  }

  const currentCount = settings?.current_organizations_count || 0;
  const capacityPct = Math.min(100, Math.round((currentCount / Math.max(1, maxCapacity)) * 100));

  return (
    <div className="space-y-6 max-w-5xl mx-auto text-slate-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Platform Configuration & Capacity
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              System Wide
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Configure global tenant capacity limits, default telephony billing rates, and compliance parameters.
          </p>
        </div>
        <button
          onClick={loadSettings}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-200 shadow-sm transition-colors self-start sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[#FF6A00]" />
          Reload Settings
        </button>
      </div>

      {notification && (
        <div className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
          notification.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Platform Capacity Gauge */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-orange-50 text-[#FF6A00] border border-orange-200">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Platform Organization Capacity Gauge</h3>
              <p className="text-xs text-slate-500">Total active & provisioned customer organizations on India Calling</p>
            </div>
          </div>
          <span className="font-mono text-sm font-bold text-[#FF6A00]">
            {currentCount} / {maxCapacity} ({capacityPct}%)
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-100 border border-slate-200 rounded-full h-3 overflow-hidden">
          <div
            style={{ width: `${capacityPct}%` }}
            className={`h-full rounded-full transition-all duration-500 ${
              capacityPct > 85 ? 'bg-rose-500' : capacityPct > 60 ? 'bg-amber-500' : 'bg-[#FF6A00]'
            }`}
          />
        </div>
        <p className="text-[11px] text-slate-500 mt-2">
          When this threshold is reached, automated onboarding is guarded to protect platform telephony SLA until capacity is scaled.
        </p>
      </div>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="h-4 w-4 text-[#FF6A00]" />
            Tenant Capacity & Provisioning
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Maximum Organizations Capacity
              </label>
              <input
                type="number"
                min={1}
                max={1000}
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(parseInt(e.target.value, 10) || 1)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">Configurable platform owner limit (default: 100 organizations)</p>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Default Telephony Rate (₹ / Minute)
              </label>
              <input
                type="number"
                step="0.01"
                min={1}
                value={defaultRate}
                onChange={(e) => setDefaultRate(parseFloat(e.target.value) || 3.50)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">Base rate applied to newly created tenant organizations</p>
            </div>
          </div>
        </div>

        {/* Telecom Compliance & Operating Mode */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
            <Clock className="h-4 w-4 text-emerald-600" />
            Telecom Compliance & Calling Window (IST)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Calling Window Start Time
              </label>
              <input
                type="time"
                value={windowStart}
                onChange={(e) => setWindowStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">Daily dispatch opening (Indian Telecom compliant: 09:00 IST)</p>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Calling Window End Time
              </label>
              <input
                type="time"
                value={windowEnd}
                onChange={(e) => setWindowEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">Daily dispatch cutoff (Indian Telecom compliant: 21:00 IST)</p>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Overdue Invoice Auto-Suspension Grace (Days)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={autoSuspensionDays}
                onChange={(e) => setAutoSuspensionDays(parseInt(e.target.value, 10) || 7)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">Grace days allowed past invoice due date before automatic suspension</p>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Platform Operating Mode
              </label>
              <select
                value={platformMode}
                onChange={(e) => setPlatformMode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
              >
                <option value="PRODUCTION">PRODUCTION (Live Telephony & Billing)</option>
                <option value="STAGING">STAGING / MAINTENANCE</option>
              </select>
              <p className="text-[11px] text-slate-400 mt-1">Global platform runtime state</p>
            </div>
          </div>
        </div>

        {/* Global Maintenance Mode Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[#FF6A00]" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Global Maintenance Mode (Organization Portal Guard)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  When enabled, all organization portal routes &amp; client APIs display the dedicated maintenance screen. Super Admin bypass remains active.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                maintenanceEnabled 
                  ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse' 
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}>
                {maintenanceEnabled ? 'MAINTENANCE ON' : 'PORTAL NORMAL (OFF)'}
              </span>
              <button
                type="button"
                onClick={() => setShowConfirmToggle(true)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs ${
                  maintenanceEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }`}
              >
                {maintenanceEnabled ? 'Turn OFF Maintenance' : 'Turn ON Maintenance'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Maintenance Display Notice
              </label>
              <textarea
                rows={3}
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                placeholder="Message shown to organization users..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">Displayed prominently on the client maintenance landing view</p>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1.5">
                Optional Estimated Restoration Time (IST)
              </label>
              <input
                type="datetime-local"
                value={maintenanceEstimatedEnd}
                onChange={(e) => setMaintenanceEstimatedEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 focus:border-[#FF6A00] focus:bg-white focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1">Leave empty if completion window is indefinite. No fake timer is shown.</p>
            </div>
          </div>
        </div>

        {/* Confirmation Modal before Toggling Maintenance Mode */}
        {showConfirmToggle && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-slate-900">
              <div className="flex items-center gap-3 text-amber-600">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="font-bold text-base text-slate-900">
                  {maintenanceEnabled ? 'Disable Global Maintenance Mode?' : 'Enable Global Maintenance Mode?'}
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {maintenanceEnabled
                  ? 'This will immediately restore normal client access across all customer workspaces and organization APIs.'
                  : 'This will temporarily restrict client portal access and display the maintenance page to all non-Super Admin organizations. Super Admin access remains unrestricted.'}
              </p>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowConfirmToggle(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMaintenanceEnabled(!maintenanceEnabled);
                    setShowConfirmToggle(false);
                  }}
                  className={`px-4 py-2 text-xs font-bold text-white rounded-xl shadow-sm ${
                    maintenanceEnabled ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {maintenanceEnabled ? 'Yes, Disable Maintenance' : 'Yes, Enable Maintenance'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Form Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-[#FF6A00]/25 transition-all disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving Changes...' : 'Save Platform Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
