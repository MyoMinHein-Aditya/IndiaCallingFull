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
import { SilkWaveBackground } from '@/components/layout/SilkWaveBackground';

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
        setErrorMsg('Failed to verify Super Admin authorization.');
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
      <div className="flex h-screen w-full items-center justify-center bg-[#FAF6F0] text-slate-900">
        <SilkWaveBackground />
        <div className="flex flex-col items-center gap-4 relative z-10">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#FF6A00] border-t-transparent" />
          <p className="text-sm text-slate-500 font-medium tracking-wide">
            Verifying Super Admin Authorization...
          </p>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-[#FAF6F0] p-6 text-slate-900 relative">
        <SilkWaveBackground />
        <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl relative z-10">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500 border border-rose-200">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Super Admin Access Required</h2>
          <p className="text-sm text-slate-500 mb-6">
            {errorMsg || 'This section is strictly restricted to authorized platform Super Administrators.'}
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/login"
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#FF6A00] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#E85D00] transition shadow-sm"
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
    <div className="min-h-screen bg-[#FAF6F0] text-slate-900 flex flex-col selection:bg-[#FF6A00]/20 selection:text-slate-900 relative overflow-x-hidden">
      {/* Warm Ambient Silk Wave Ribbon Background Matching Theme */}
      <SilkWaveBackground />

      {/* Top Header: Responsive flex layout with Logo, Badges, Status, and Controls */}
      <header className="h-16 px-4 sm:px-6 bg-white/70 backdrop-blur-xl border-b border-[#EFEAE2]/80 flex items-center justify-between shrink-0 z-30 w-full">
        {/* Left: IndiaCallingLogo, SUPER ADMIN badge, PRO badge */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0 min-w-0">
          <Link href="/super-admin" className="flex items-center shrink-0 transition-transform active:scale-95">
            <IndiaCallingLogo size="md" showBadge={false} />
          </Link>

          <span className="px-3 py-1 rounded-full bg-orange-50 text-[#FF6A00] border border-orange-200 text-xs font-bold uppercase tracking-wider whitespace-nowrap shadow-2xs">
            SUPER ADMIN
          </span>

          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold uppercase tracking-wider whitespace-nowrap shadow-2xs">
            PRO
          </span>

          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 font-medium pl-3 border-l border-slate-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Platform Governance Engine</span>
          </div>
        </div>

        {/* Right: Zero-PII Shield badge, User avatar, Sign out button */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1 text-xs text-slate-700 border border-slate-200 shadow-2xs">
            <Shield className="h-3.5 w-3.5 text-emerald-600" />
            <span className="text-[11px] font-semibold text-slate-800">Zero-PII Active</span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-800 shadow-2xs">
            <div className="w-6 h-6 rounded-full bg-[#FF6A00] text-white flex items-center justify-center text-[10px] font-bold">
              SA
            </div>
            <span className="font-semibold hidden md:inline max-w-[140px] truncate">
              {user?.fullName || 'Super Administrator'}
            </span>
          </div>

          <button
            onClick={handleLogout}
            title="Sign Out of Super Admin"
            className="w-8 h-8 rounded-full bg-slate-50 hover:bg-rose-50 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-rose-600 transition-colors shadow-2xs"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Container: Compact Sidebar on Left, Content Canvas on Right */}
      <div className="flex-1 flex min-w-0 relative z-10 px-4 sm:px-6 py-5 gap-5">
        {/* Desktop Compact Icon Sidebar Fixed Vertically Centered (z-50) */}
        <div className="hidden md:flex shrink-0 w-14">
          <div className="fixed top-1/2 -translate-y-1/2 left-4 sm:left-6 z-50">
            <SuperAdminCompactSidebar
              pathname={pathname}
              navItems={navItems}
              user={user}
              onLogout={handleLogout}
            />
          </div>
        </div>

        {/* Dynamic Super Admin Page Content */}
        <main className="flex-1 min-w-0 overflow-y-auto relative z-10">
          {children}
        </main>
      </div>
    </div>
  );
}

function SuperAdminCompactSidebar({
  pathname,
  navItems,
  user,
  onLogout,
}: {
  pathname: string;
  navItems: Array<{
    name: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    exact: boolean;
    description: string;
  }>;
  user: { fullName: string; email: string } | null;
  onLogout: () => void;
}) {
  const [hoveredNavHref, setHoveredNavHref] = React.useState<string | null>(null);
  const closeTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnterNav = (href: string) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setHoveredNavHref(href);
  };

  const handleMouseLeaveNav = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredNavHref(null);
    }, 180);
  };

  const handleMouseEnterSubmenu = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const handleMouseLeaveSubmenu = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredNavHref(null);
    }, 180);
  };

  const activeHoveredItem = navItems.find((item) => item.href === hoveredNavHref);

  return (
    <div className="relative select-none z-50 my-auto py-2">
      {/* Vertical Pill Capsule */}
      <aside className="w-14 bg-white/95 backdrop-blur-2xl border border-slate-200/90 rounded-3xl py-4 px-2 flex flex-col items-center justify-between shadow-lg shadow-slate-200/60">
        <div className="flex flex-col items-center gap-2.5 w-full">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const isHovered = hoveredNavHref === item.href;

            return (
              <div
                key={item.href}
                className="relative flex items-center justify-center w-full"
                onMouseEnter={() => handleMouseEnterNav(item.href)}
                onMouseLeave={handleMouseLeaveNav}
              >
                <Link
                  href={item.href}
                  className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all duration-200 relative group ${
                    active
                      ? 'bg-orange-50 border border-orange-200 text-[#FF6A00] scale-105 shadow-xs font-bold'
                      : isHovered
                      ? 'bg-slate-100 text-slate-900 scale-105'
                      : 'text-slate-400 hover:text-slate-800 hover:bg-slate-50'
                  }`}
                  title={item.name}
                >
                  <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" />

                  {active && (
                    <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-1 h-3 rounded-r-full bg-[#FF6A00]" />
                  )}
                </Link>
              </div>
            );
          })}
        </div>

        {/* Bottom Sign Out */}
        <div className="pt-3 border-t border-slate-100 mt-2 w-full flex justify-center">
          <button
            onClick={onLogout}
            title="Sign out of Super Admin"
            className="w-8 h-8 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Floating Hover Submenu / Tooltip Card (z-[100] overlays all content) */}
      {activeHoveredItem && (
        <div
          className="absolute left-16 top-1/2 -translate-y-1/2 w-56 bg-white border border-slate-200/90 rounded-3xl p-3.5 shadow-2xl z-[100] text-slate-900 animate-in fade-in slide-in-from-left-2 duration-150"
          onMouseEnter={handleMouseEnterSubmenu}
          onMouseLeave={handleMouseLeaveSubmenu}
        >
          <Link
            href={activeHoveredItem.href}
            onClick={() => setHoveredNavHref(null)}
            className="block group"
          >
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100 mb-2">
              <div className="w-7 h-7 rounded-xl bg-orange-50 text-[#FF6A00] border border-orange-200/60 flex items-center justify-center shrink-0">
                <activeHoveredItem.icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 group-hover:text-[#FF6A00] transition-colors truncate">
                  {activeHoveredItem.name}
                </div>
                <div className="text-[10px] text-slate-500 font-medium truncate">
                  Super Admin Module
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed font-normal">
              {activeHoveredItem.description}
            </p>
          </Link>
        </div>
      )}
    </div>
  );
}
