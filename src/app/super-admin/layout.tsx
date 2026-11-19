'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  ShieldAlert,
  ArrowLeft,
  Shield,
  Activity,
  LogOut,
  AlertTriangle,
  TrendingUp,
  IndianRupee,
  Sliders,
  Settings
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
          setErrorMsg('Access Denied: You do not have Super Admin platform permissions.');
          setAuthorized(false);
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
    },
    {
      name: 'Organizations',
      href: '/super-admin/organizations',
      icon: Building2,
      exact: false,
    },
    {
      name: 'Activity Monitoring',
      href: '/super-admin/activity',
      icon: Activity,
      exact: false,
    },
    {
      name: 'Usage Analytics',
      href: '/super-admin/analytics',
      icon: TrendingUp,
      exact: false,
    },
    {
      name: 'Billing & Invoices',
      href: '/super-admin/billing',
      icon: IndianRupee,
      exact: false,
    },
    {
      name: 'Service Control',
      href: '/super-admin/service-control',
      icon: Sliders,
      exact: false,
    },
    {
      name: 'Audit Logs',
      href: '/super-admin/audit',
      icon: ShieldAlert,
      exact: false,
    },
    {
      name: 'Platform Settings',
      href: '/super-admin/settings',
      icon: Settings,
      exact: false,
    },
  ];

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
          <p className="text-sm text-slate-400 font-medium tracking-wide">
            Verifying Super Admin Credentials...
          </p>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-slate-950 p-6 text-white">
        <div className="max-w-md w-full rounded-2xl border border-red-900/50 bg-slate-900/80 p-8 text-center shadow-2xl backdrop-blur">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-950/80 text-red-400 border border-red-800">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Super Admin Access Required</h2>
          <p className="text-sm text-slate-400 mb-6">
            {errorMsg || 'This section is restricted to authorized platform Super Administrators.'}
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/dashboard"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition"
            >
              <ArrowLeft className="h-4 w-4" /> Return to Organization Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 flex flex-col border-r border-slate-800 bg-slate-900/90 select-none">
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
          <div className="flex items-center gap-3">
            <IndiaCallingLogo className="h-7 w-auto" />
            <div className="flex flex-col">
              <span className="text-xs font-black tracking-widest text-indigo-400 uppercase">Super Admin</span>
              <span className="text-[10px] text-slate-400">Platform Control</span>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-500/30">
            LOCAL
          </span>
        </div>

        {/* User Card */}
        <div className="p-3 border-b border-slate-800/60 bg-slate-950/40">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 font-bold text-xs">
              SA
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-xs font-semibold text-slate-200 truncate">{user?.fullName || 'Super Administrator'}</span>
              <span className="text-[10px] text-slate-400 truncate">{user?.email}</span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1.5 p-3 overflow-y-auto">
          <div className="px-3 pb-1 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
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
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-indigo-400' : 'text-slate-500'}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Switch to Org App */}
        <div className="p-3 border-t border-slate-800/80 space-y-2">
          <Link
            href="/dashboard"
            className="flex items-center justify-center gap-2 w-full rounded-xl border border-slate-700 bg-slate-800/50 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Org Dashboard View
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="flex h-16 items-center justify-between border-b border-slate-800/80 bg-slate-900/60 px-6 backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <h1 className="text-sm font-semibold text-slate-200">
              India Calling — Multi-Tenant Platform Console
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-800/70 px-3 py-1 text-xs text-slate-300 border border-slate-700/60">
              <Shield className="h-3.5 w-3.5 text-amber-400" />
              <span>Zero-PII Privacy Shield Active</span>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 overflow-y-auto p-6 bg-slate-950">
          {children}
        </main>
      </div>
    </div>
  );
}
