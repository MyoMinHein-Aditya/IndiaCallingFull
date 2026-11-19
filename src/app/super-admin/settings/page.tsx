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
  Gauge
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
  const [defaultRate, setDefaultRate] = useState<number>(3.50);
  const [windowStart, setWindowStart] = useState<string>('09:00');
  const [windowEnd, setWindowEnd] = useState<string>('21:00');
  const [autoSuspensionDays, setAutoSuspensionDays] = useState<number>(7);
  const [platformMode, setPlatformMode] = useState<string>('PRODUCTION');

  async function loadSettings() {
    try {
      setLoading(true);
      const res = await fetch('/api/super-admin/settings');
      if (!res.ok) throw new Error('Failed to load platform settings');
      const data = await res.json();
      setSettings(data);
      setMaxCapacity(data.max_organizations_capacity || 100);
      setDefaultRate(data.default_telephony_rate_per_min || 3.50);
      if (data.calling_window) {
        setWindowStart(data.calling_window.start || '09:00');
        setWindowEnd(data.calling_window.end || '21:00');
      }
      setAutoSuspensionDays(data.auto_suspension_overdue_days || 7);
      setPlatformMode(data.platform_mode || 'PRODUCTION');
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
          <p className="text-xs text-[#78716C]">Loading Platform Settings...</p>
        </div>
      </div>
    );
  }

  const currentCount = settings?.current_organizations_count || 0;
  const capacityPct = Math.min(100, Math.round((currentCount / Math.max(1, maxCapacity)) * 100));

  return (
    <div className="space-y-6 max-w-5xl mx-auto text-[#292524]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E7E0D5] pb-5">
        <div>
          <h2 className="text-xl font-bold text-[#292524] tracking-tight flex items-center gap-2">
            Platform Configuration & Capacity
            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              System Wide
            </span>
          </h2>
          <p className="text-xs text-[#78716C] mt-1">
            Configure global tenant capacity limits, default telephony billing rates, and compliance parameters.
          </p>
        </div>
        <button
          onClick={loadSettings}
          className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#F7F5F0] px-3.5 py-2 text-xs font-semibold text-[#292524] border border-[#E7E0D5] shadow-xs transition-colors self-start sm:self-auto"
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
          <button onClick={() => setNotification(null)} className="text-stone-400 hover:text-stone-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Platform Capacity Gauge */}
      <div className="rounded-2xl border border-[#E7E0D5] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#FFF1E6] text-[#FF6A00] border border-[#FFD8BF]">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#292524]">Platform Organization Capacity Gauge</h3>
              <p className="text-xs text-[#78716C]">Total active & provisioned customer organizations on India Calling</p>
            </div>
          </div>
          <span className="font-mono text-sm font-bold text-[#FF6A00]">
            {currentCount} / {maxCapacity} ({capacityPct}%)
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-[#F7F5F0] border border-[#E7E0D5] rounded-full h-3 overflow-hidden">
          <div
            style={{ width: `${capacityPct}%` }}
            className={`h-full rounded-full transition-all duration-500 ${
              capacityPct > 85 ? 'bg-rose-500' : capacityPct > 60 ? 'bg-amber-500' : 'bg-[#FF6A00]'
            }`}
          />
        </div>
        <p className="text-[11px] text-[#78716C] mt-2">
          When this threshold is reached, automated onboarding is guarded to protect platform telephony SLA until capacity is scaled.
        </p>
      </div>

      {/* Settings Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-6 space-y-6 shadow-sm">
          <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2 border-b border-[#E7E0D5] pb-3">
            <Building2 className="h-4 w-4 text-[#FF6A00]" />
            Tenant Capacity & Provisioning
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block text-[#292524] font-semibold mb-1.5">
                Maximum Organizations Capacity
              </label>
              <input
                type="number"
                min={1}
                max={1000}
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(parseInt(e.target.value, 10) || 1)}
                className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2.5 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
              />
              <p className="text-[11px] text-[#78716C] mt-1">Configurable platform owner limit (default: 100 organizations)</p>
            </div>

            <div>
              <label className="block text-[#292524] font-semibold mb-1.5">
                Default Telephony Rate (₹ / Minute)
              </label>
              <input
                type="number"
                step="0.01"
                min={1}
                value={defaultRate}
                onChange={(e) => setDefaultRate(parseFloat(e.target.value) || 3.50)}
                className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2.5 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
              />
              <p className="text-[11px] text-[#78716C] mt-1">Base rate applied to newly created tenant organizations</p>
            </div>
          </div>
        </div>

        {/* Telecom Compliance & Operating Mode */}
        <div className="rounded-2xl border border-[#E7E0D5] bg-white p-6 space-y-6 shadow-sm">
          <h3 className="text-sm font-bold text-[#292524] flex items-center gap-2 border-b border-[#E7E0D5] pb-3">
            <Clock className="h-4 w-4 text-emerald-600" />
            Telecom Compliance & Calling Window (IST)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block text-[#292524] font-semibold mb-1.5">
                Calling Window Start Time
              </label>
              <input
                type="time"
                value={windowStart}
                onChange={(e) => setWindowStart(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2.5 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
              />
              <p className="text-[11px] text-[#78716C] mt-1">Daily dispatch opening (Indian Telecom compliant: 09:00 IST)</p>
            </div>

            <div>
              <label className="block text-[#292524] font-semibold mb-1.5">
                Calling Window End Time
              </label>
              <input
                type="time"
                value={windowEnd}
                onChange={(e) => setWindowEnd(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2.5 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
              />
              <p className="text-[11px] text-[#78716C] mt-1">Daily dispatch cutoff (Indian Telecom compliant: 21:00 IST)</p>
            </div>

            <div>
              <label className="block text-[#292524] font-semibold mb-1.5">
                Overdue Invoice Auto-Suspension Grace (Days)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={autoSuspensionDays}
                onChange={(e) => setAutoSuspensionDays(parseInt(e.target.value, 10) || 7)}
                className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2.5 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
              />
              <p className="text-[11px] text-[#78716C] mt-1">Grace days allowed past invoice due date before automatic suspension</p>
            </div>

            <div>
              <label className="block text-[#292524] font-semibold mb-1.5">
                Platform Operating Mode
              </label>
              <select
                value={platformMode}
                onChange={(e) => setPlatformMode(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D5] bg-white px-3.5 py-2.5 text-[#292524] focus:border-[#FF6A00] focus:outline-none"
              >
                <option value="PRODUCTION">PRODUCTION (Live Telephony & Billing)</option>
                <option value="STAGING">STAGING / MAINTENANCE</option>
              </select>
              <p className="text-[11px] text-[#78716C] mt-1">Global platform runtime state</p>
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-[#FF6A00]/20 transition-all disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving Changes...' : 'Save Platform Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
