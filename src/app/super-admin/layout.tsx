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
  Menu,
  X,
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
    name: 'Overview',
    href: '/super-admin',
    icon: LayoutDashboard,
    exact: true,
    description: 'Platform totals and organization pricing',
  },
  {
    name: 'Organizations',
    href: '/super-admin/organizations',
    icon: Building2,
    exact: false,
    description: 'Workspaces, owners and support plans',
  },
  {
    name: 'Activity',
    href: '/super-admin/activity',
    icon: Activity,
    exact: false,
    description: 'Calls placed across workspaces',
  },
  {
    name: 'Usage analytics',
    href: '/super-admin/analytics',
    icon: TrendingUp,
    exact: false,
    description: 'Minutes and spend over time',
  },
  {
    name: 'Billing and invoices',
    href: '/super-admin/billing',
    icon: IndianRupee,
    exact: false,
    description: 'Invoices, payments and balances',
  },
  {
    name: 'Service control',
    href: '/super-admin/service-control',
    icon: Sliders,
    exact: false,
    description: 'Pause calling and services',
  },
  {
    name: 'Audit log',
    href: '/super-admin/audit',
    icon: ShieldAlert,
    exact: false,
    description: 'Who did what, and when',
  },
  {
    name: 'Platform settings',
    href: '/super-admin/settings',
    icon: Settings,
    exact: false,
    description: 'Rates, defaults and the voice platform key',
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
        setErrorMsg('We could not confirm your platform admin access. Refresh the page or sign in again.');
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
      <div className="min-h-screen w-full bg-[#F5F1E8] p-6">
        <PageSkeleton titleWidth="w-64" subtitleWidth="w-96">
          <TableSkeleton rows={8} cols={6} />
        </PageSkeleton>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-[#F5F1E8] p-6 text-[#17150F]">
        <div className="max-w-md w-full rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FDF1EF] text-[#C62828] border border-[#F3C9C2]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl text-[#17150F] mb-1.5">Platform admin access needed</h1>
          <p className="text-xs text-[#6E6556] mb-6 leading-relaxed">
            {errorMsg ||
              'This console is only for IndiaCalling platform administrators.'}
          </p>
          <Link href="/login">
            <Button variant="primary" fullWidth>
              Sign in
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F1E8] text-[#17150F] flex selection:bg-[#E65C00]/15 selection:text-[#17150F]">
      <a
        href="#super-admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-3 focus:py-2 focus:rounded-[10px] focus:bg-[#FFFDF8] focus:border focus:border-[#E6DFD1] text-sm"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <div className="hidden md:block sticky top-0 h-screen shrink-0">
        <SuperAdminSidebar pathname={pathname} user={user} onLogout={handleLogout} />
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true" aria-label="Platform admin navigation">
          <div
            className="fixed inset-0 bg-[#17150F]/30 motion-safe:animate-in motion-safe:fade-in duration-200"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-[0_20px_50px_-12px_rgba(23,21,15,0.22)]">
            <SuperAdminSidebar
              pathname={pathname}
              user={user}
              onLogout={handleLogout}
              onNavigate={() => setMobileMenuOpen(false)}
              onClose={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile top bar */}
        <header className="md:hidden h-14 px-4 bg-[#F5F1E8]/95 border-b border-[#E6DFD1] flex items-center justify-between sticky top-0 z-30">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 rounded-[10px] text-[#17150F] hover:bg-[#EDE6D8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <Link href="/super-admin" aria-label="Platform admin overview" className="rounded-lg">
            <IndiaCallingLogo size="sm" showBadge={false} />
          </Link>
          <Badge variant="orange">Platform admin</Badge>
        </header>

        <main id="super-admin-main" className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function SuperAdminSidebar({
  pathname,
  user,
  onLogout,
  onNavigate,
  onClose,
}: {
  pathname: string;
  user: { fullName: string; email: string } | null;
  onLogout: () => void;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  const initials =
    (user?.fullName || 'Platform admin')
      .split(/\s+/)
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'PA';

  return (
    <aside
      aria-label="Platform admin navigation"
      className="h-full w-72 md:w-[248px] bg-[#F1ECE1] text-[#17150F] flex flex-col border-r border-[#E6DFD1] select-none"
    >
      <div className="h-16 px-4 flex items-center justify-between shrink-0">
        <Link href="/super-admin" onClick={onNavigate} aria-label="Platform admin overview" className="rounded-lg min-w-0">
          <IndiaCallingLogo size="sm" showBadge={false} />
        </Link>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6E6556] hover:text-[#17150F] hover:bg-[#E6DFD1]/70 transition-colors"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mx-3 mb-2 px-3 py-2.5 rounded-xl bg-[#FFFDF8]/70 border border-[#E6DFD1]">
        <div className="text-[11px] text-[#A3998A]">Console</div>
        <div className="text-[13px] font-medium text-[#17150F] flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-[#E65C00]" aria-hidden="true" />
          Platform admin
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              title={item.description}
              className={`relative group flex items-center gap-3 px-3 py-[7px] rounded-[10px] transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] ${
                active
                  ? 'bg-[#FFFDF8] text-[#17150F] shadow-[0_1px_2px_rgba(23,21,15,0.06),0_0_0_1px_rgba(230,223,209,0.9)]'
                  : 'text-[#544C40] hover:text-[#17150F] hover:bg-[#E6DFD1]/55'
              }`}
            >
              <Icon
                className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                  active ? 'text-[#E65C00]' : 'text-[#A3998A] group-hover:text-[#544C40]'
                }`}
              />
              <span className="text-[13px] truncate leading-snug">{item.name}</span>
              {active && <span aria-hidden="true" className="ml-auto w-1.5 h-1.5 rounded-full bg-[#FF6A00]" />}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E6DFD1] shrink-0">
        <div className="flex items-center gap-2.5 p-1.5">
          <div
            className="w-9 h-9 rounded-full bg-[#17150F] text-[#FFFDF8] flex items-center justify-center text-xs font-semibold shrink-0"
            aria-hidden="true"
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-[#17150F] truncate">{user?.fullName || 'Platform admin'}</div>
            <div className="text-[11px] text-[#6E6556] truncate">{user?.email || 'Super admin'}</div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 rounded-lg text-[#6E6556] hover:text-[#C62828] hover:bg-[#E6DFD1]/70 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
