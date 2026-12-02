'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { FloatingAIAssistant } from './FloatingAIAssistant';
import { RotateCw, AlertTriangle, IndianRupee, Sparkles, Wrench, Clock } from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';
import { useToast } from '@/components/ui/Toast';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, organization, membership, loading } = useAuth();
  const { toast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exitingImpersonation, setExitingImpersonation] = useState(false);

  // Chargeable Support Modal State
  const [showChargeModal, setShowChargeModal] = useState(false);
  const [chargeAmount, setChargeAmount] = useState(1500);
  const [chargeDescription, setChargeDescription] = useState(
    'Managed Workspace & Voice Agent Configuration Support'
  );
  const [charging, setCharging] = useState(false);

  // Global Maintenance Mode State
  const [maintenance, setMaintenance] = useState<{
    enabled: boolean;
    message: string;
    estimatedEndTime: string | null;
  } | null>(null);
  const [checkingMaintenance, setCheckingMaintenance] = useState(false);

  const impersonation = (user as any)?.impersonation || (membership as any)?.impersonation;
  const isSuperAdmin =
    (user as any)?.isSuperAdmin === true ||
    (user as any)?.role === 'SUPER_ADMIN' ||
    impersonation?.isImpersonating === true;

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
      const idleId = (window as any).requestIdleCallback(() => checkMaintenanceStatus(false), {
        timeout: 3000,
      });
      return () => (window as any).cancelIdleCallback(idleId);
    } else {
      const timer = setTimeout(() => checkMaintenanceStatus(false), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  // Accessible Escape-key dismiss for mobile drawer
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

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

      toast.success(
        data.message ||
          `₹${chargeAmount} charged to ${impersonation?.targetOrganizationName || organization?.name} ledger`
      );
      setShowChargeModal(false);
    } catch (err: any) {
      toast.error(err.message || 'Error billing support fee');
    } finally {
      setCharging(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F1E8] flex">
        {/* Desktop Graphite Sidebar Skeleton */}
        <div className="hidden md:flex w-[264px] bg-[#F1ECE1] border-r border-[#E6DFD1] p-4 flex-col justify-between shrink-0">
          <div className="space-y-6">
            <div className="h-8 w-36 bg-[#E6DFD1] rounded-lg animate-pulse" />
            <div className="space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-9 w-full bg-[#E6DFD1] rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
          <div className="h-12 w-full bg-[#E6DFD1] rounded-xl animate-pulse" />
        </div>

        {/* Right Column Skeleton */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-[#E6DFD1] bg-[#FFFDF8]">
            <div className="h-7 w-44 bg-[#F5F1E8] rounded-lg animate-pulse" />
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-24 bg-[#F5F1E8] rounded-[10px] animate-pulse hidden sm:block" />
              <div className="h-8 w-8 rounded-[10px] bg-[#F5F1E8] animate-pulse" />
              <div className="h-8 w-8 rounded-[10px] bg-[#F5F1E8] animate-pulse" />
            </div>
          </div>
          <div className="flex-1 p-4 sm:p-6 lg:p-8">
            <DashboardSkeleton />
          </div>
        </div>
      </div>
    );
  }

  if (!user || !organization) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#F5F1E8] p-4">
        <div className="p-8 bg-[#FFFDF8] border border-[#E6DFD1] rounded-2xl max-w-sm w-full text-center shadow-sm text-[#17150F]">
          <div className="flex justify-center mb-4">
            <IndiaCallingLogo size="md" showBadge={false} />
          </div>
          <h3 className="text-base font-semibold text-[#17150F]">Authentication Required</h3>
          <p className="text-xs text-[#6E6556] mt-1.5 mb-5 leading-relaxed">
            Please log in to your India Calling workspace to continue.
          </p>
          <Button
            type="button"
            variant="primary"
            fullWidth
            onClick={async () => {
              try {
                await fetch('/api/auth/logout', { method: 'POST' });
              } catch {
                // ignore
              }
              document.cookie = 'ic_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
              window.location.href = '/login?logout=1';
            }}
          >
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  const role: UserRole = (membership?.role as UserRole) || 'VIEWER';
  const permissions = membership?.permissions || [];

  if (maintenance?.enabled && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#F5F1E8] text-[#17150F] flex flex-col items-center justify-center p-4 selection:bg-[#E65C00]/20 selection:text-[#17150F]">
        <div className="w-full max-w-lg bg-[#FFFDF8] border border-[#E6DFD1] rounded-2xl p-8 sm:p-10 shadow-sm text-center space-y-6">
          <div className="flex justify-center">
            <IndiaCallingLogo size="md" showBadge={false} />
          </div>

          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FFF4E8] border border-[#FCD9B6] flex items-center justify-center text-[#E65C00]">
            <Wrench className="w-7 h-7" />
          </div>

          <div className="space-y-2.5">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#17150F]">
              We&apos;re Under Maintenance
            </h1>
            <div className="text-sm text-[#6E6556] leading-relaxed max-w-md mx-auto whitespace-pre-line">
              {maintenance.message ||
                "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly."}
            </div>
          </div>

          {maintenance.estimatedEndTime && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] text-xs text-[#17150F] font-medium">
              <Clock className="w-4 h-4 text-[#E65C00]" />
              <span>
                Estimated Restoration:{' '}
                {new Date(maintenance.estimatedEndTime).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                })}{' '}
                IST
              </span>
            </div>
          )}

          <div className="pt-1">
            <Button
              type="button"
              variant="primary"
              onClick={() => checkMaintenanceStatus(true)}
              loading={checkingMaintenance}
              leftIcon={!checkingMaintenance ? <RotateCw className="w-4 h-4" /> : undefined}
            >
              {checkingMaintenance ? 'Checking Status...' : 'Refresh / Check Again'}
            </Button>
          </div>

          <p className="text-xs text-[#6E6556]">
            India Calling Platform Telephony &amp; Infrastructure Operations
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F1E8] text-[#17150F] flex selection:bg-[#E65C00]/15 selection:text-[#17150F]">
      {/* Desktop Permanent Graphite Sidebar */}
      <div className="hidden md:block shrink-0 sticky top-0 h-screen z-40">
        <Sidebar
          user={user}
          organization={organization}
          role={role}
          permissions={permissions}
        />
      </div>

      {/* Mobile Accessible Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#17150F]/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">
            <Sidebar
              user={user}
              organization={organization}
              role={role}
              permissions={permissions}
              isMobile
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main Content Column (Right of Sidebar) */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Super Admin Controlled Impersonation Banner */}
        {impersonation?.isImpersonating && (
          <div className="bg-[#17150F] text-white px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#26231E] z-40">
            <div className="flex items-center gap-2.5 text-xs font-medium">
              <span className="inline-block w-2 h-2 rounded-full bg-[#138A4B] animate-pulse" />
              <span>
                Acting as{' '}
                <strong className="text-white font-semibold">
                  {impersonation.targetOrganizationName || organization.name}
                </strong>{' '}
                — Super Admin Access
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-[#26231E] text-[#FCD9B6] border border-[#E65C00]/40 text-[10px] uppercase font-semibold tracking-wider">
                Support Mode
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowChargeModal(true)}
                className="bg-[#26231E] text-[#FCD9B6] border-[#E65C00]/40 hover:bg-[#3E3830] hover:text-white"
                leftIcon={<IndianRupee className="w-3.5 h-3.5" />}
                title="Charge support fee to this client's billing ledger"
              >
                Bill Support Fee
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleExitImpersonation}
                loading={exitingImpersonation}
              >
                {exitingImpersonation ? 'Returning...' : 'Return to Super Admin'}
              </Button>
            </div>
          </div>
        )}

        {/* Sticky White Top Header */}
        <Header
          organization={organization}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Platform Service Suspension / Pause Notice Banner */}
        {organization.callingSuspended && (
          <div className="bg-[#FFFBEB] border-b border-[#FDE68A] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[#B45309]">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0" />
              <p className="text-xs font-medium">
                <span className="font-semibold text-[#17150F]">Telephony Paused:</span>{' '}
                {organization.suspensionReason ||
                  'Outbound calling is paused by platform administration.'}
              </p>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider bg-[#FFFDF8] px-2.5 py-0.5 rounded-lg text-[#B45309] border border-[#FDE68A]">
              Calling Paused
            </span>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0">
          <div key={pathname} className="animate-ic-page-enter">
            {children}
          </div>
        </main>
      </div>

      <FloatingAIAssistant />

      {/* Charge Managed Support Fee Modal */}
      <Modal
        open={showChargeModal}
        onClose={() => setShowChargeModal(false)}
        size="md"
        title={
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FFF4E8] text-[#E65C00] border border-[#FCD9B6] flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
            <span>Bill Managed Support Fee</span>
          </div>
        }
        description={`For ${impersonation?.targetOrganizationName || organization.name}`}
      >
        <form onSubmit={handleApplyCharge} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#17150F] mb-2">
              Pre-set Service Packages
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { amount: 500, label: 'Quick Setup' },
                { amount: 1500, label: 'Standard Support' },
                { amount: 3000, label: 'Special Support' },
              ].map((pkg) => (
                <button
                  key={pkg.amount}
                  type="button"
                  onClick={() => setChargeAmount(pkg.amount)}
                  className={`p-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                    chargeAmount === pkg.amount
                      ? 'border-[#E65C00] bg-[#FFF4E8] text-[#C24D00] font-semibold'
                      : 'border-[#E6DFD1] bg-[#F5F1E8] text-[#17150F] hover:bg-[#E6DFD1]/60'
                  }`}
                >
                  <div className="font-semibold text-xs">₹{pkg.amount}</div>
                  <div className="text-[11px] text-[#6E6556] mt-0.5">{pkg.label}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="charge-amount-input"
              className="block text-xs font-semibold text-[#17150F] mb-1.5"
            >
              Custom Amount (INR)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-[#6E6556] font-semibold text-xs">
                ₹
              </span>
              <input
                id="charge-amount-input"
                type="number"
                min="1"
                step="1"
                value={chargeAmount}
                onChange={(e) => setChargeAmount(parseFloat(e.target.value) || 0)}
                className="w-full pl-7 pr-3 py-2 text-xs font-medium border border-[#E6DFD1] rounded-[10px] bg-[#FFFDF8] text-[#17150F] placeholder-[#A3998A] focus:outline-none focus:ring-2 focus:ring-[#E65C00]"
                placeholder="1500"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="charge-desc-input"
              className="block text-xs font-semibold text-[#17150F] mb-1.5"
            >
              Service Description &amp; Invoice Line Item
            </label>
            <textarea
              id="charge-desc-input"
              rows={3}
              value={chargeDescription}
              onChange={(e) => setChargeDescription(e.target.value)}
              className="w-full p-3 text-xs border border-[#E6DFD1] rounded-[10px] bg-[#FFFDF8] text-[#17150F] placeholder-[#A3998A] focus:outline-none focus:ring-2 focus:ring-[#E65C00]"
              placeholder="Describe the operations or support provided..."
              required
            />
          </div>

          <div className="p-3 bg-[#FFF4E8] rounded-xl border border-[#FCD9B6] text-xs space-y-1">
            <div className="font-semibold flex items-center gap-1.5 text-[#C24D00]">
              <Sparkles className="w-3.5 h-3.5 text-[#E65C00]" />
              <span>Ledger Impact Notice</span>
            </div>
            <p className="text-[11px] text-[#6E6556] leading-relaxed">
              This fee will be billed directly to{' '}
              <strong className="text-[#17150F]">
                {impersonation?.targetOrganizationName || organization.name}
              </strong>
              &apos;s unbilled telephony ledger and will automatically appear on their next tax
              invoice.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowChargeModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={charging}
              disabled={chargeAmount <= 0}
              leftIcon={!charging ? <IndianRupee className="w-3.5 h-3.5" /> : undefined}
            >
              {charging ? 'Charging Ledger...' : `Apply Charge (₹${chargeAmount})`}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default DashboardShell;
