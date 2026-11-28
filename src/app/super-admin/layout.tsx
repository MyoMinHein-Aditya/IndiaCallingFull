'use client';

import React, { useEffect, useState, useRef } from 'react';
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
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { IndiaCallingLogo, Badge, Button, PageSkeleton, TableSkeleton } from '@/components/ui';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact: boolean;
  description: string;
}

const NAV_ITEMS: NavItem[] = [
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me');
        if (!res.ok) {
          router.replace('/login');
          return;
        }
        const data = await res.json();
        const isSuper =
          Boolean(data.user?.isSuperAdmin) || data.membership?.role === 'SUPER_ADMIN';

        if (!isSuper) {
          router.replace('/dashboard');
          return;
        }
        setUser(data.user);
        setAuthorized(true);
      } catch {
        setErrorMsg('Failed to verify Super Admin authorization.');
      } finally {
        setLoading(false);
      }
    }

    checkAuth();
  }, [router]);

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    document.cookie = 'ic_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    window.location.href = '/login';
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#F4F4F5] p-6">
        <PageSkeleton titleWidth="w-64" subtitleWidth="w-96">
          <TableSkeleton rows={8} cols={6} />
        </PageSkeleton>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-[#F4F4F5] p-6 text-[#18181B]">
        <div className="max-w-md w-full rounded-2xl border border-[#E4E4E7] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-[#18181B] mb-1.5">
            Super Admin Access Required
          </h2>
          <p className="text-xs text-[#71717A] mb-6 leading-relaxed">
            {errorMsg ||
              'This section is strictly restricted to authorized platform Super Administrators.'}
          </p>
          <Link href="/login">
            <Button variant="primary" fullWidth>
              Sign in as Super Admin
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F4F5] text-[#18181B] flex flex-col selection:bg-[#EA580C]/15 selection:text-[#18181B]">
      {/* Top Header */}
      <header className="h-16 px-4 sm:px-6 bg-white border-b border-[#E4E4E7] flex items-center justify-between shrink-0 sticky top-0 z-30 w-full">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden p-2 rounded-xl text-[#18181B] hover:bg-[#F4F4F5] transition-colors"
            aria-label="Open Super Admin navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <Link href="/super-admin" className="flex items-center shrink-0">
            <IndiaCallingLogo size="md" showBadge={false} />
          </Link>

          <Badge variant="orange" className="hidden xs:inline-flex">
            SUPER ADMIN
          </Badge>

          <div className="hidden lg:flex items-center gap-2 text-xs text-[#71717A] font-medium pl-3 border-l border-[#E4E4E7]">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
            <span>Platform Governance Engine</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Badge
            variant="success"
            icon={<Shield className="h-3 w-3" />}
            className="hidden sm:inline-flex"
          >
            Zero-PII Active
          </Badge>

          <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-xs text-[#18181B]">
            <div className="w-6 h-6 rounded-lg bg-[#18181B] text-white flex items-center justify-center text-[10px] font-semibold">
              SA
            </div>
            <span className="font-medium hidden md:inline max-w-[140px] truncate">
              {user?.fullName || 'Super Administrator'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out of Super Admin"
            aria-label="Sign Out of Super Admin"
            className="w-8 h-8 rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#E4E4E7] flex items-center justify-center text-[#71717A] hover:text-[#DC2626] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Container: Graphite Sidebar Rail + Workspace Canvas */}
      <div className="flex-1 flex min-w-0">
        {/* Desktop Graphite Sidebar Rail */}
        <aside className="hidden md:flex shrink-0 w-[72px] bg-[#18181B] border-r border-[#27272A] flex-col items-center justify-between py-4 px-2.5 sticky top-16 h-[calc(100vh-4rem)] z-20">
          <SuperAdminGraphiteRail pathname={pathname} onLogout={handleLogout} />
        </aside>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className="fixed inset-0 bg-[#18181B]/60 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-[#18181B] text-white h-full flex flex-col justify-between p-4 shadow-2xl z-10">
              <div className="space-y-4 overflow-y-auto">
                <div className="flex items-center justify-between pb-3 border-b border-[#27272A]">
                  <IndiaCallingLogo size="sm" variant="dark" showBadge badgeText="ADMIN" />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-[#27272A]"
                    aria-label="Close navigation"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <nav className="space-y-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = item.exact
                      ? pathname === item.href
                      : pathname.startsWith(item.href);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#27272A] text-white border-l-2 border-[#EA580C]'
                            : 'text-[#A1A1AA] hover:text-white hover:bg-[#27272A]/60'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#EA580C]' : 'text-[#A1A1AA]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="truncate">{item.name}</div>
                          <div className="text-[10px] text-[#71717A] truncate">
                            {item.description}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-3 border-t border-[#27272A]">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#A1A1AA] hover:text-[#FCA5A5] hover:bg-[#27272A] transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Super Admin Page Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

function SuperAdminGraphiteRail({
  pathname,
  onLogout,
}: {
  pathname: string;
  onLogout: () => void;
}) {
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = (href: string) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setHoveredHref(href);
  };

  const handleMouseLeave = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredHref(null);
    }, 160);
  };

  const activeHoveredItem = NAV_ITEMS.find((item) => item.href === hoveredHref);

  return (
    <>
      <nav className="flex flex-col items-center gap-2 w-full">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const isHovered = hoveredHref === item.href;

          return (
            <div
              key={item.href}
              className="relative flex items-center justify-center w-full"
              onMouseEnter={() => handleMouseEnter(item.href)}
              onMouseLeave={handleMouseLeave}
            >
              <Link
                href={item.href}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors relative ${
                  active
                    ? 'bg-[#27272A] text-[#EA580C]'
                    : isHovered
                      ? 'bg-[#27272A] text-white'
                      : 'text-[#A1A1AA] hover:text-white hover:bg-[#27272A]/70'
                }`}
                title={item.name}
                aria-label={item.name}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {active && (
                  <span className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#EA580C]" />
                )}
              </Link>

              {activeHoveredItem && activeHoveredItem.href === item.href && (
                <div
                  className="absolute left-full ml-3 w-56 bg-[#18181B] border border-[#27272A] rounded-2xl p-3.5 shadow-2xl z-50 text-white"
                  onMouseEnter={() => handleMouseEnter(item.href)}
                  onMouseLeave={handleMouseLeave}
                >
                  <Link
                    href={activeHoveredItem.href}
                    onClick={() => setHoveredHref(null)}
                    className="block group"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#27272A] mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-[#27272A] text-[#EA580C] flex items-center justify-center shrink-0">
                          <activeHoveredItem.icon className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-semibold text-white group-hover:text-[#EA580C] transition-colors truncate">
                          {activeHoveredItem.name}
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                    </div>
                    <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                      {activeHoveredItem.description}
                    </p>
                  </Link>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="pt-3 border-t border-[#27272A] w-full flex justify-center">
        <button
          type="button"
          onClick={onLogout}
          title="Sign out of Super Admin"
          aria-label="Sign out of Super Admin"
          className="w-10 h-10 rounded-xl text-[#A1A1AA] hover:text-[#FCA5A5] hover:bg-[#27272A] flex items-center justify-center transition-colors"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </>
  );
}
