'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Bot,
  Megaphone,
  Database,
  Wallet,
  FileText,
  PhoneCall,
  Settings2,
  Building2,
  LogOut,
  X,
} from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

interface SidebarProps {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone?: string;
    isSuperAdmin?: boolean;
  };
  organization: {
    id: string;
    name: string;
    industry: string;
    displayName?: string;
  };
  role: UserRole;
  permissions?: string[];
  onCloseMobile?: () => void;
}

export function Sidebar({
  user,
  organization,
  role,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();

  // Exactly the 7 Primary Pages from Final Dashboard Structure
  const navItems = [
    {
      name: 'Dashboard',
      href: '/dashboard',
      icon: LayoutDashboard,
      activePattern: /^\/dashboard(?:\/(?:summary)?)?$/,
      description: 'Five key metrics and live calling overview',
    },
    {
      name: 'AI Agents',
      href: '/dashboard/agents',
      icon: Bot,
      activePattern: /^\/dashboard\/agents/,
      description: 'Main agents + optional Sub-Agents',
    },
    {
      name: 'Campaigns',
      href: '/dashboard/campaigns',
      icon: Megaphone,
      activePattern: /^\/dashboard\/campaigns/,
      description: 'Campaigns + Projects + call queue',
    },
    {
      name: 'Knowledge Base',
      href: '/dashboard/knowledge',
      icon: Database,
      activePattern: /^\/dashboard\/knowledge/,
      description: 'Documents, FAQs and business knowledge',
    },
    {
      name: 'Billing & Pricing',
      href: '/dashboard/billing',
      icon: Wallet,
      activePattern: /^\/dashboard\/billing/,
      description: 'Per-call usage, pricing and invoices',
    },
    {
      name: 'Terms & Conditions',
      href: '/dashboard/terms',
      icon: FileText,
      activePattern: /^\/dashboard\/terms/,
      description: 'Legal documents and consent',
    },
    {
      name: 'Call History',
      href: '/dashboard/call-history',
      icon: PhoneCall,
      activePattern: /^\/dashboard\/call-history/,
      description: 'Calls, transcripts, recordings and extractions',
    },
    {
      name: 'Settings',
      href: '/dashboard/settings',
      icon: Settings2,
      activePattern: /^\/dashboard\/settings/,
      description: 'Organization, profile and preferences',
    },
  ];

  const isItemActive = (item: (typeof navItems)[0]) => {
    return item.activePattern.test(pathname);
  };

  return (
    <aside className="w-64 bg-white border-r border-[#E7E0D5] flex flex-col h-full shrink-0 text-[#292524] select-none shadow-[2px_0_12px_rgba(41,37,36,0.02)] transition-all duration-200">
      {/* Brand Header */}
      <div className="p-4 border-b border-[#E7E0D5] flex items-center justify-between">
        <Link
          href="/dashboard"
          className="transition-transform duration-150 active:scale-95 flex items-center gap-2"
          onClick={onCloseMobile}
        >
          <IndiaCallingLogo size="md" showBadge={false} />
        </Link>
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="md:hidden p-1.5 rounded-xl hover:bg-[#F3F0E9] text-stone-500"
            aria-label="Close Sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Workspace Selector Card */}
      <div className="mx-3 mt-3 p-3 rounded-2xl bg-[#F7F5F0] border border-[#E7E0D5] transition-all duration-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#FF6A00] uppercase">
            <Building2 className="w-3.5 h-3.5" />
            <span>WORKSPACE</span>
          </div>
          <span className="text-[9px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-white text-stone-600 border border-[#E7E0D5]">
            {role.replace('ORGANIZATION_', '')}
          </span>
        </div>
        <div
          className="mt-1 font-semibold text-xs text-[#292524] truncate"
          title={organization.displayName || organization.name}
        >
          {organization.displayName || organization.name}
        </div>
        <div className="text-[10px] text-[#78716C] truncate mt-0.5">
          Industry:{' '}
          <span className="font-medium text-[#292524]">
            {organization.industry?.toUpperCase() || 'ENTERPRISE'}
          </span>
        </div>
      </div>

      {/* Navigation List — Exactly the 7 Primary Pages */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1 text-sm font-medium">
        <div className="px-3 pb-1 text-[10px] font-bold tracking-wider text-[#78716C] uppercase">
          Menu
        </div>
        {navItems.map((item) => {
          const active = isItemActive(item);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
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
        {Boolean(user.isSuperAdmin || role === 'SUPER_ADMIN') && (
          <Link
            href="/super-admin"
            className="flex items-center justify-between mb-2.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 transition text-[11px] font-semibold"
          >
            <span>Super Admin Console</span>
            <span className="text-[9px] bg-indigo-200 text-indigo-800 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">LOCAL</span>
          </Link>
        )}
        <div className="flex items-center justify-between p-2 rounded-xl bg-white border border-[#E7E0D5] shadow-xs">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-[#292524] text-white flex items-center justify-center text-xs font-semibold shrink-0">
              {user.fullName ? user.fullName.substring(0, 2).toUpperCase() : 'IC'}
            </div>
            <div className="overflow-hidden min-w-0">
              <div className="text-xs font-semibold text-[#292524] truncate">{user.fullName}</div>
              <div className="text-[10px] text-[#78716C] truncate">{user.email}</div>
            </div>
          </div>
          <button
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            title="Log out"
            className="p-1.5 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
