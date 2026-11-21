'use client';

import React, { useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { FloatingAIAssistant } from './FloatingAIAssistant';
import { RotateCw, AlertTriangle, ShieldAlert, Sparkles, IndianRupee, X, CheckCircle2 } from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';
import { useToast } from '@/components/ui/Toast';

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

  const impersonation = (user as any)?.impersonation || (membership as any)?.impersonation;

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
      <div className="flex h-screen w-screen items-center justify-center bg-[#F7F5F0]">
        <div className="flex flex-col items-center gap-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-xs font-semibold text-[#78716C] tracking-wide uppercase">
            Loading India Calling...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !organization) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#F7F5F0]">
        <div className="p-8 bg-white border border-[#E7E0D5] rounded-3xl max-w-sm text-center shadow-sm">
          <h3 className="text-sm font-bold text-[#292524]">Authentication Required</h3>
          <p className="text-xs text-[#78716C] mt-1 mb-4">
            Please log in to your India Calling workspace to continue.
          </p>
          <a
            href="/login"
            className="inline-block px-4 py-2 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white transition-colors"
          >
            Go to Login
          </a>
        </div>
      </div>
    );
  }

  const role: UserRole = (membership?.role as UserRole) || 'VIEWER';
  const permissions = membership?.permissions || [];

  return (
    <div className="flex h-screen bg-[#F7F5F0] overflow-hidden">
      {/* Desktop Persistent Sidebar */}
      <div className="hidden md:flex h-full">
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
            className="fixed inset-0 bg-stone-900/30 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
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

      {/* Main Workspace Canvas */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Super Admin Controlled Impersonation Sticky Banner */}
        {impersonation?.isImpersonating && (
          <div className="bg-[#111827] text-white px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-md z-40 border-b border-orange-500/30">
            <div className="flex items-center gap-2.5 text-xs font-semibold">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                Acting as <strong className="text-white font-bold">{impersonation.targetOrganizationName || organization.name}</strong> — Super Admin Access
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] uppercase font-bold tracking-wider">
                Chargeable Service Mode
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowChargeModal(true)}
                className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold px-3 py-1.5 rounded-lg transition-all shadow-xs flex items-center gap-1.5"
                title="Charge support/operation fee to this client's billing ledger"
              >
                <IndianRupee className="w-3.5 h-3.5" />
                <span>Bill Support Fee</span>
              </button>

              <button
                type="button"
                onClick={handleExitImpersonation}
                disabled={exitingImpersonation}
                className="bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold px-4 py-1.5 rounded-lg transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50"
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

        <Header
          organization={organization}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Platform Service Suspension / Pause Notice Banner */}
        {organization.callingSuspended && (
          <div className="bg-amber-500/10 border-b border-amber-500/25 px-6 py-2.5 flex items-center justify-between text-amber-900">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0" />
              <p className="text-xs font-medium">
                <span className="font-bold">Telephony & Campaign Dispatch Suspended:</span>{' '}
                {organization.suspensionReason || 'Outbound calling is paused by platform administration. Existing contacts and analytics remain accessible.'}
              </p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 px-2 py-0.5 rounded text-amber-800 border border-amber-500/30">
              Calling Paused
            </span>
          </div>
        )}

        {/* Dynamic Nested Page Content */}
        <main className="flex-1 overflow-y-auto min-w-0 bg-[#F7F5F0]">
          {children}
        </main>
      </div>

      <FloatingAIAssistant />

      {/* Charge Managed Support Fee Modal */}
      {showChargeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#E7E0D5] p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-[#E7E0D5]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  <IndianRupee className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#292524]">Bill Managed Support Fee</h3>
                  <p className="text-[11px] text-[#78716C]">
                    For {impersonation?.targetOrganizationName || organization.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowChargeModal(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleApplyCharge} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#292524] mb-1.5">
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
                      className={`p-2 rounded-xl border text-center transition-all ${
                        chargeAmount === pkg.amount
                          ? 'border-[#FF6A00] bg-orange-50/50 text-[#FF6A00] font-bold shadow-xs'
                          : 'border-[#E7E0D5] bg-[#F7F5F0] text-[#78716C] hover:bg-white text-xs'
                      }`}
                    >
                      <div className="font-bold text-xs">₹{pkg.amount}</div>
                      <div className="text-[10px] opacity-80">{pkg.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#292524] mb-1">
                  Custom Amount (INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-stone-500 font-bold text-xs">₹</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={chargeAmount}
                    onChange={(e) => setChargeAmount(parseFloat(e.target.value) || 0)}
                    className="w-full pl-7 pr-3 py-2 text-xs font-semibold border border-[#E7E0D5] rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#FF6A00]"
                    placeholder="1500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#292524] mb-1">
                  Service Description & Invoice Line Item
                </label>
                <textarea
                  rows={3}
                  value={chargeDescription}
                  onChange={(e) => setChargeDescription(e.target.value)}
                  className="w-full p-3 text-xs border border-[#E7E0D5] rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#FF6A00]"
                  placeholder="Describe the operations or support provided..."
                  required
                />
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                  Ledger Impact Notice
                </div>
                <p className="text-[10px] text-amber-800">
                  This fee will be billed directly to <strong>{impersonation?.targetOrganizationName || organization.name}</strong>&apos;s unbilled telephony ledger and will automatically appear on their next monthly tax invoice.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChargeModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#78716C] hover:text-[#292524] rounded-xl hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={charging || chargeAmount <= 0}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#FF6A00] hover:bg-[#E85D00] rounded-xl transition-all shadow-xs disabled:opacity-50 flex items-center gap-1.5"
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
