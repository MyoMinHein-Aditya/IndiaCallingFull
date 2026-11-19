'use client';

import React, { useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { FloatingAIAssistant } from './FloatingAIAssistant';
import { RotateCw, AlertTriangle, ShieldAlert } from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, organization, membership, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

        {organization.isActive === false && (
          <div className="bg-rose-500/10 border-b border-rose-500/25 px-6 py-2.5 flex items-center justify-between text-rose-900">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-4 w-4 text-rose-600 flex-shrink-0" />
              <p className="text-xs font-medium">
                <span className="font-bold">Organization Deactivated:</span>{' '}
                This organization has been deactivated by platform administration. Telephony operations are offline.
              </p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-rose-500/20 px-2 py-0.5 rounded text-rose-800 border border-rose-500/30">
              Offline
            </span>
          </div>
        )}

        <main className="flex-1 overflow-y-auto bg-[#F7F5F0]">
          {children}
        </main>
      </div>

      {/* Persistent Floating AI Assistant */}
      <FloatingAIAssistant />
    </div>
  );
}