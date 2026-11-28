'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { FloatingAIAssistant } from './FloatingAIAssistant';
import { RotateCw, AlertTriangle, IndianRupee, X, Sparkles, Wrench, Clock } from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';
import { useToast } from '@/components/ui/Toast';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { DashboardSkeleton } from '@/components/ui/Skeleton';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, organization, membership, loading } = useAuth();
  const { toast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exitingImpersonation, setExitingImpersonation] = useState(false);

  // Chargeable Support Modal State
  const [showChargeModal, setShowChargeModal] = useState(false);
  const [chargeAmount, setChargeAmount] = useState(1500);
  const [chargeDescription, setChargeDescription] = useState('Managed Workspace & Voice Agent Configuration Support');
  const [charging, setCharging] = useState(false);

  // Global Maintenance Mode State
  const [maintenance, setMaintenance] = useState<{
    enabled: boolean;
    message: string;
    estimatedEndTime: string | null;
  } | null>(null);
  const [checkingMaintenance, setCheckingMaintenance] = useState(false);

  const impersonation = (user as any)?.impersonation || (membership as any)?.impersonation;
  const isSuperAdmin = (user as any)?.isSuperAdmin === true || (user as any)?.role === 'SUPER_ADMIN' || impersonation?.isImpersonating === true;

  const checkMaintenanceStatus = async (isManualClick = false) => {
    try {
      setCheckingMaintenance(true);
      const res = await fetch('/api/maintenance/status', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setMaintenance(data);
        if (isManualClick) {
          if (!data.enabled) {
            toast.success('Platform operational. Welcome back!');
          } else {
            toast.info('Scheduled maintenance is currently ongoing. Please try again shortly.');
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setCheckingMaintenance(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = (window as any).requestIdleCallback(() => checkMaintenanceStatus(false), { timeout: 3000 });
      return () => (window as any).cancelIdleCallback(idleId);
    } else {
      const timer = setTimeout(() => checkMaintenanceStatus(false), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleExitImpersonation = async () => {
    try {
      setExitingImpersonation(true);
      const res = await fetch('/api/super-admin/impersonate/exit', { method: 'POST' });
      const data = await res.json();
      window.location.href = data.redirectUrl || '/super-admin/organizations';
    } catch {
      window.location.href = '/super-admin/organizations';
    }
  };

  const handleApplyCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chargeAmount || chargeAmount <= 0) return;
    try {
      setCharging(true);
      const res = await fetch('/api/super-admin/impersonate/charge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInr: chargeAmount,
          description: chargeDescription,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to bill support fee');

      toast.success(data.message || `₹${chargeAmount} charged to ${impersonation?.targetOrganizationName || organization?.name} ledger`);
      setShowChargeModal(false);
    } catch (err: any) {
      toast.error(err.message || 'Error billing support fee');
    } finally {
      setCharging(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDFCFB] flex flex-col">
        {/* Skeleton Top Header */}
        <div className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-[#EFEAE2]/80 bg-white/70 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-orange-100 flex items-center justify-center">
              <span className="w-3.5 h-3.5 rounded-full bg-[#FF6A00]" />
            </div>
            <div className="h-5 w-32 bg-slate-200/80 rounded-lg animate-pulse" />
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-24 bg-slate-100 rounded-full animate-pulse hidden sm:block" />
            <div className="h-8 w-8 rounded-full bg-slate-100 animate-pulse" />
            <div className="h-8 w-8 rounded-full bg-slate-100 animate-pulse" />
          </div>
        </div>

        {/* Skeleton Dashboard Body */}
        <div className="flex-1 w-full">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (!user || !organization) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#F8FAFC]">
        <div className="p-8 bg-white border border-slate-200/90 rounded-3xl max-w-sm text-center shadow-xl text-slate-900">
          <h3 className="text-sm font-bold text-slate-900">Authentication Required</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Please log in to your India Calling workspace to continue.
          </p>
          <button
            onClick={async () => {
              try {
                await fetch('/api/auth/logout', { method: 'POST' });
              } catch {
                // ignore
              }
              document.cookie = 'ic_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
              window.location.href = '/login?logout=1';
            }}
            className="inline-block px-5 py-2.5 text-xs font-bold rounded-full bg-[#FF6A00] hover:bg-[#E85D00] text-white transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const role: UserRole = (membership?.role as UserRole) || 'VIEWER';
  const permissions = membership?.permissions || [];

  if (maintenance?.enabled && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col items-center justify-center p-4 selection:bg-[#FF6A00]/20 selection:text-slate-900 relative">
        <div className="w-full max-w-lg bg-white border border-slate-200/90 rounded-3xl p-8 sm:p-10 shadow-xl shadow-slate-200/50 text-center space-y-6 relative z-10 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex justify-center mb-2">
            <IndiaCallingLogo size="md" showBadge={false} />
          </div>

          <div className="mx-auto w-16 h-16 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-[#FF6A00] shadow-sm">
            <Wrench className="w-8 h-8" />
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              We&apos;re Under Maintenance
            </h1>
            <div className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto whitespace-pre-line font-medium">
              {maintenance.message || "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly."}
            </div>
          </div>

          {maintenance.estimatedEndTime && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-semibold shadow-xs">
              <Clock className="w-4 h-4 text-[#FF6A00]" />
              <span>
                Estimated Restoration: {new Date(maintenance.estimatedEndTime).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => checkMaintenanceStatus(true)}
              disabled={checkingMaintenance}
              className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#FF6A00] hover:bg-[#E85D00] text-white font-bold text-xs shadow-md shadow-orange-500/25 transition-all flex items-center justify-center gap-2 mx-auto active:scale-95 disabled:opacity-60"
            >
              <RotateCw className={`w-3.5 h-3.5 ${checkingMaintenance ? 'animate-spin' : ''}`} />
              <span>{checkingMaintenance ? 'Checking Status...' : 'Refresh / Check Again'}</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400 font-medium">
            India Calling Platform Telephony & Infrastructure Operations
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-slate-900 relative overflow-x-hidden flex flex-col selection:bg-[#FF6A00]/20 selection:text-slate-900">
      {/* Super Admin Controlled Impersonation Sticky Banner */}
      {impersonation?.isImpersonating && (
        <div className="bg-[#0F172A] text-white px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-md z-40 border-b border-orange-500/30">
          <div className="flex items-center gap-2.5 text-xs font-semibold">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>
              Acting as <strong className="text-white font-bold">{impersonation.targetOrganizationName || organization.name}</strong> — Super Admin Access
            </span>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] uppercase font-bold tracking-wider">
              Support Mode
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowChargeModal(true)}
              className="bg-white/10 hover:bg-white/15 text-amber-300 border border-amber-500/30 text-xs font-bold px-3 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5"
              title="Charge support fee to this client's billing ledger"
            >
              <IndianRupee className="w-3.5 h-3.5" />
              <span>Bill Support Fee</span>
            </button>

            <button
              type="button"
              onClick={handleExitImpersonation}
              disabled={exitingImpersonation}
              className="bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold px-4 py-1.5 rounded-xl transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {exitingImpersonation ? (
                <>
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  Returning...
                </>
              ) : (
                'Return to Super Admin'
              )}
            </button>
          </div>
        </div>
      )}

      {/* Top Header */}
      <div className="relative z-30">
        <Header
          organization={organization}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
      </div>

      {/* Platform Service Suspension / Pause Notice Banner */}
      {organization.callingSuspended && (
        <div className="bg-amber-50 border-y border-amber-200 px-6 py-2.5 flex items-center justify-between text-amber-900 relative z-20">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <p className="text-xs font-medium">
              <span className="font-bold">Telephony Paused:</span>{' '}
              {organization.suspensionReason || 'Outbound calling is paused by platform administration.'}
            </p>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 px-2.5 py-0.5 rounded-full text-amber-800 border border-amber-300">
            Calling Paused
          </span>
        </div>
      )}

      {/* Main Container: Fixed Sidebar on Left, Dynamic Content on Right */}
      <div className="flex-1 flex min-w-0 px-4 sm:px-6 pb-6 gap-5">
        {/* Desktop Floating Pill Sidebar - Viewport Vertically Centered (Fixed) */}
        <div className="hidden md:flex shrink-0 w-[72px]">
          <div className="fixed top-1/2 -translate-y-1/2 left-4 sm:left-6 z-30">
            <Sidebar
              user={user}
              organization={organization}
              role={role}
              permissions={permissions}
            />
          </div>
        </div>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 p-4">
              <Sidebar
                user={user}
                organization={organization}
                role={role}
                permissions={permissions}
                onCloseMobile={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Dynamic Nested Page Content Canvas */}
        <main className="flex-1 min-w-0 overflow-y-auto">
          {children}
        </main>
      </div>

      <FloatingAIAssistant />

      {/* Charge Managed Support Fee Modal */}
      {showChargeModal && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 p-6 space-y-5 text-slate-900 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-orange-50 text-[#FF6A00] border border-orange-200 flex items-center justify-center font-bold">
                  <IndianRupee className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Bill Managed Support Fee</h3>
                  <p className="text-[11px] text-slate-500">
                    For {impersonation?.targetOrganizationName || organization.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowChargeModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApplyCharge} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Pre-set Service Packages
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { amount: 500, label: 'Quick Setup Support' },
                    { amount: 1500, label: 'Standard Support' },
                    { amount: 3000, label: 'Special Support' },
                  ].map((pkg) => (
                    <button
                      key={pkg.amount}
                      type="button"
                      onClick={() => setChargeAmount(pkg.amount)}
                      className={`p-2.5 rounded-2xl border text-center transition-all ${
                        chargeAmount === pkg.amount
                          ? 'border-[#FF6A00] bg-orange-50 text-[#FF6A00] font-bold shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 text-xs'
                      }`}
                    >
                      <div className="font-bold text-xs">₹{pkg.amount}</div>
                      <div className="text-[10px] text-slate-500">{pkg.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Custom Amount (INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(parseFloat(e.target.value) || 0)}
                    className="w-full pl-7 pr-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#FF6A00]"
                    placeholder="1500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Service Description &amp; Invoice Line Item
                </label>
                <textarea
                  rows={3}
                  value={chargeDescription}
                  onChange={(e) => setChargeDescription(e.target.value)}
                  className="w-full p-3 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#FF6A00]"
                  placeholder="Describe the operations or support provided..."
                  required
                />
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-amber-700">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF6A00]" />
                  Ledger Impact Notice
                </div>
                <p className="text-[10px] text-slate-500">
                  This fee will be billed directly to <strong>{impersonation?.targetOrganizationName || organization.name}</strong>&apos;s unbilled telephony ledger and will automatically appear on their next tax invoice.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChargeModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={charging || chargeAmount <= 0}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#FF6A00] hover:bg-[#E85D00] rounded-xl transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  {charging ? (
                    <>
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      Charging Ledger...
                    </>
                  ) : (
                    <>
                      <IndianRupee className="w-3.5 h-3.5" />
                      Apply Charge (₹{chargeAmount})
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardShell;
