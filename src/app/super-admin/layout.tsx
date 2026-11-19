'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  ShieldAlert,
  Shield,
  Activity,
  LogOut,
  AlertTriangle,
  TrendingUp,
  IndianRupee,
  Sliders,
  Settings,
} from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [user, setUser] = useState<{ fullName: string; email: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me');
        if (!res.ok) {
          router.replace('/login');
          return;
        }
        const data = await res.json();
        const isSuper = Boolean(data.user?.isSuperAdmin) || data.membership?.role === 'SUPER_ADMIN';

        if (!isSuper) {
          router.replace('/dashboard');
          return;
        } else {
          setUser(data.user);
          setAuthorized(true);
        }
      } catch (err: any) {
        setErrorMsg('Failed to verify Super Admin authentication.');
      } finally {
        setLoading(false);
      }
    }

    checkAuth();
  }, [router]);

  const navItems = [
    {
      name: 'Platform Overview',
      href: '/super-admin',
      icon: LayoutDashboard,
      exact: true,
      description: 'Macro telemetry & org pricing',
    },
    {
      name: 'Organizations',
      href: '/super-admin/organizations',
      icon: Building2,
      exact: false,
      description: 'Tenants & Managed Prompt Support',
    },
    {
      name: 'Activity Monitoring',
      href: '/super-admin/activity',
      icon: Activity,
      exact: false,
      description: 'Real-time call dispatches',
    },
    {
      name: 'Usage Analytics',
      href: '/super-admin/analytics',
      icon: TrendingUp,
      exact: false,
      description: 'Telephony consumption trends',
    },
    {
      name: 'Billing & Invoices',
      href: '/super-admin/billing',
      icon: IndianRupee,
      exact: false,
      description: 'Multi-tenant ledger & receivables',
    },
    {
      name: 'Service Control',
      href: '/super-admin/service-control',
      icon: Sliders,
      exact: false,
      description: 'Kill-switches & emergency controls',
    },
    {
      name: 'Audit Logs',
      href: '/super-admin/audit',
      icon: ShieldAlert,
      exact: false,
      description: 'Zero-PII compliance trails',
    },
    {
      name: 'Platform Settings',
      href: '/super-admin/settings',
      icon: Settings,
      exact: false,
      description: 'Global telephony rates & defaults',
    },
  ];

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#FAF7F2] text-[#292524]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-sm text-[#78716C] font-medium tracking-wide">
            Verifying Super Admin Authorization...
          </p>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-[#FAF7F2] p-6 text-[#292524]">
        <div className="max-w-md w-full rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500 border border-red-200">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-[#292524] mb-2">Super Admin Access Required</h2>
          <p className="text-sm text-[#78716C] mb-6">
            {errorMsg || 'This section is strictly restricted to authorized platform Super Administrators.'}
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/login"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6A00] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E55F00] transition shadow-md shadow-[#FF6A00]/20"
            >
              Sign in as Super Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    document.cookie = 'ic_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    window.location.href = '/login';
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#FAF7F2] text-[#292524]">
      {/* Sidebar - Matching User Portal Theme Exactly */}
      <aside className="w-64 flex-shrink-0 flex flex-col border-r border-[#E7E0D5] bg-white select-none shadow-[2px_0_12px_rgba(41,37,36,0.02)] transition-all duration-200">
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-[#E7E0D5] px-4">
          <Link href="/super-admin" className="flex items-center gap-2">
            <IndiaCallingLogo size="md" showBadge={false} />
          </Link>
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-[#FFF1E6] text-[#FF6A00] border border-[#FFD8BF] text-[9px] font-bold uppercase tracking-wider">
              Super Admin
            </span>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold text-emerald-700 border border-emerald-200">
              PROD
            </span>
          </div>
        </div>

        {/* Governance Center Badge (Harmonized with Workspace Card) */}
        <div className="mx-3 mt-3 p-3 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#FF6A00] uppercase">
              <Shield className="w-3.5 h-3.5" />
              <span>SUPER ADMIN CONSOLE</span>
            </div>
            <span className="text-[9px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-white text-stone-600 border border-[#E7E0D5]">
              GOVERNANCE
            </span>
          </div>
          <div
            className="mt-1 font-semibold text-xs text-[#292524] truncate"
            title={user?.fullName || 'India Calling Super Admin'}
          >
            {user?.fullName || 'India Calling Super Admin'}
          </div>
          <div className="text-[10px] text-[#78716C] truncate mt-0.5">
            Access: <span className="font-medium text-[#292524]">MULTI-TENANT ROOT</span>
          </div>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 space-y-1 p-3 overflow-y-auto text-sm font-medium">
          <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-[#78716C] uppercase">
            Platform Management
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-150 active:scale-[0.98] ${
                  active
                    ? 'bg-[#FFF1E6] text-[#FF6A00] font-semibold border border-[#FFD8BF] shadow-xs'
                    : 'hover:bg-[#F7F5F0] text-[#57534E] hover:text-[#292524]'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    active ? 'bg-[#FF6A00] text-white shadow-xs' : 'bg-[#F3F0E9] text-[#78716C]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold truncate leading-tight">{item.name}</div>
                  <div className="text-[10px] text-[#78716C] truncate leading-tight mt-0.5">
                    {item.description}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-[#E7E0D5] bg-[#F7F5F0]/60">
          <div className="flex items-center justify-between p-2 rounded-xl bg-white border border-[#E7E0D5] shadow-xs">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-[#FF6A00] text-white flex items-center justify-center text-xs font-bold shrink-0">
                SA
              </div>
              <div className="overflow-hidden min-w-0">
                <div className="text-xs font-semibold text-[#292524] truncate">
                  {user?.fullName || 'Super Administrator'}
                </div>
                <div className="text-[10px] text-[#78716C] truncate">
                  {user?.email || 'superadmin@indiacalling.ai'}
                </div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="flex h-16 items-center justify-between border-b border-[#E7E0D5] bg-white/90 px-6 backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h1 className="text-sm font-semibold text-[#292524] tracking-tight">
              Platform Control Center
            </h1>
            <span className="text-[11px] text-[#78716C] hidden sm:inline">
              Multi-Tenant Governance Engine
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F7F5F0] px-3 py-1 text-xs text-[#57534E] border border-[#E7E0D5]">
              <Shield className="h-3.5 w-3.5 text-emerald-600" />
              <span className="text-[11px] font-medium text-[#292524]">Zero-PII Active</span>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 overflow-y-auto p-6 bg-[#FAF7F2]">
          {children}
        </main>
      </div>
    </div>
  );
}
