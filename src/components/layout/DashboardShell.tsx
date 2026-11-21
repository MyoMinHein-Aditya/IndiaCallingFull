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
    checkMaintenanceStatus(false);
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
      <div className="flex h-screen w-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-xs font-semibold text-slate-500 tracking-wider uppercase">
            Loading India Calling...
          </p>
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
          <a
            href="/login"
            className="inline-block px-4 py-2 text-xs font-semibold rounded-full bg-[#FF6A00] hover:bg-[#E85D00] text-white transition-colors shadow-sm"
          >
            Go to Login
          </a>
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
      {/* Warm Ambient Silk Wave Ribbon Background Matching Theme */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        {/* Soft Multi-Radial Ambient Glow Backdrop */}
        <div 
          className="absolute inset-0 w-full h-full"
          style={{
            background: 'radial-gradient(circle at 85% 15%, rgba(255, 175, 120, 0.28) 0%, rgba(255, 230, 215, 0.18) 35%, transparent 65%), radial-gradient(circle at 10% 80%, rgba(255, 190, 140, 0.22) 0%, rgba(254, 245, 238, 0.12) 40%, transparent 70%), radial-gradient(circle at 50% 30%, rgba(255, 248, 242, 0.9) 0%, transparent 60%), linear-gradient(135deg, #FFFDFB 0%, #FAF6F0 45%, #F5EFE6 100%)'
          }}
        />

        {/* Dynamic 3D Layered Flowing Silk Wave Ribbons & Dot Matrix */}
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1600 1000"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
        >
          <defs>
            {/* Silk Ribbon 1 Gradient Fill */}
            <linearGradient id="silkRibbonFill1" x1="0.1" y1="0" x2="0.9" y2="0.8">
              <stop offset="0%" stopColor="#FF7A1A" stopOpacity="0.22" />
              <stop offset="35%" stopColor="#FFAC70" stopOpacity="0.14" />
              <stop offset="70%" stopColor="#FFD8C0" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#FAF6F0" stopOpacity="0.01" />
            </linearGradient>

            {/* Silk Ribbon 2 Gradient Fill */}
            <linearGradient id="silkRibbonFill2" x1="0.8" y1="0.2" x2="0.2" y2="0.9">
              <stop offset="0%" stopColor="#FFA666" stopOpacity="0.18" />
              <stop offset="45%" stopColor="#FFCEAD" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#FAF6F0" stopOpacity="0" />
            </linearGradient>

            {/* Primary Sharp Contour Wave Stroke */}
            <linearGradient id="waveStrokePrimary" x1="0" y1="0" x2="1" y2="0.6">
              <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.6" />
              <stop offset="40%" stopColor="#FF9447" stopOpacity="0.75" />
              <stop offset="75%" stopColor="#FFC299" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#FFE5D4" stopOpacity="0.1" />
            </linearGradient>

            {/* Secondary Soft Contour Wave Stroke */}
            <linearGradient id="waveStrokeSecondary" x1="0.2" y1="0" x2="0.9" y2="0.8">
              <stop offset="0%" stopColor="#FFA86B" stopOpacity="0.55" />
              <stop offset="50%" stopColor="#FFC7A3" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FFF0E6" stopOpacity="0.05" />
            </linearGradient>

            {/* Fine Harmonic Shimmer Stroke */}
            <linearGradient id="waveStrokeFine" x1="0" y1="0.3" x2="1" y2="0.7">
              <stop offset="0%" stopColor="#FF8533" stopOpacity="0.3" />
              <stop offset="50%" stopColor="#FFA86B" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#FFD6BA" stopOpacity="0.1" />
            </linearGradient>

            {/* Upper Right Warm Sunset Radial Flare */}
            <radialGradient id="topSunsetGlow" cx="88%" cy="12%" r="45%">
              <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.18" />
              <stop offset="40%" stopColor="#FFA45E" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#FAF6F0" stopOpacity="0" />
            </radialGradient>

            {/* Dot Matrix Pattern matching screenshot */}
            <pattern id="silkDotGrid" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.25" fill="#DDB08E" fillOpacity="0.5" />
            </pattern>
          </defs>

          {/* Top-Right Ambient Glow Flare */}
          <rect width="100%" height="100%" fill="url(#topSunsetGlow)" />

          {/* Upper Center Dot Matrix Grid Pattern (visible in screenshot header area) */}
          <rect x="42%" y="10" width="220" height="85" fill="url(#silkDotGrid)" />

          {/* 1. BROAD SILK RIBBON 1 — Sweeping diagonal drape across upper-right */}
          <path
            d="M -120 220 
               C 350 140, 720 320, 1140 130 
               C 1340 40, 1520 90, 1720 180 
               L 1720 380 
               C 1480 280, 1320 200, 1100 290 
               C 680 460, 320 290, -120 400 
               Z"
            fill="url(#silkRibbonFill1)"
          />

          {/* 2. BROAD SILK RIBBON 2 — Flowing lower curve ribbon */}
          <path
            d="M -80 620 
               C 320 490, 780 720, 1260 480 
               C 1460 380, 1600 450, 1720 490 
               L 1720 620 
               C 1550 560, 1420 500, 1220 590 
               C 760 800, 340 630, -80 760 
               Z"
            fill="url(#silkRibbonFill2)"
          />

          {/* 3. PRIMARY HARMONIC CONTOUR WAVE LINES (Layered 3D Silk Curves) */}
          <path
            d="M -150 240 C 320 150, 680 340, 1120 145 C 1320 55, 1500 100, 1750 190"
            stroke="url(#waveStrokePrimary)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M -130 270 C 350 180, 710 365, 1140 175 C 1340 85, 1510 125, 1750 220"
            stroke="url(#waveStrokeSecondary)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M -100 300 C 380 210, 740 390, 1160 205 C 1360 115, 1530 150, 1750 250"
            stroke="url(#waveStrokeFine)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M -80 330 C 400 240, 770 415, 1180 235 C 1380 145, 1540 175, 1750 280"
            stroke="url(#waveStrokeSecondary)"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeDasharray="6 3"
            opacity="0.6"
          />

          {/* 4. MID-PAGE UNDULATING ACCENT CURVES */}
          <path
            d="M -120 520 C 340 380, 780 640, 1220 370 C 1420 250, 1580 320, 1750 380"
            stroke="url(#waveStrokePrimary)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M -100 550 C 360 410, 800 665, 1240 400 C 1440 280, 1600 345, 1750 410"
            stroke="url(#waveStrokeSecondary)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M -80 580 C 380 440, 820 690, 1260 430 C 1450 310, 1610 370, 1750 440"
            stroke="url(#waveStrokeFine)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* 5. LOWER DEPTH FLOWING CURVES */}
          <path
            d="M -100 820 C 420 680, 880 920, 1340 680 C 1500 590, 1630 680, 1750 720"
            stroke="url(#waveStrokePrimary)"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.75"
          />
          <path
            d="M -80 850 C 440 710, 900 945, 1360 710 C 1520 620, 1640 705, 1750 750"
            stroke="url(#waveStrokeSecondary)"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.6"
          />
        </svg>
      </div>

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

      {/* Main Container: Floating Sidebar on Left, Dynamic Content on Right */}
      <div className="flex-1 flex min-w-0 px-4 sm:px-6 pb-6 gap-5">
        {/* Desktop Floating Pill Sidebar - z-40 ensures floating submenu overlays page content */}
        <div className="hidden md:flex flex-col shrink-0 sticky top-20 self-start z-40">
          <Sidebar
            user={user}
            organization={organization}
            role={role}
            permissions={permissions}
          />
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
                    { amount: 500, label: 'Quick Support' },
                    { amount: 1500, label: 'Standard Setup' },
                    { amount: 3000, label: 'Full Overhaul' },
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
