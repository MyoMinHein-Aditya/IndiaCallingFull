'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Bot,
  Megaphone,
  PhoneCall,
  Users2,
  BarChart3,
  CalendarCheck,
  BookOpen,
  CreditCard,
  ShieldCheck,
  Building2,
  ChevronDown,
  ChevronRight,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { UserRole, PERMISSIONS, hasPermission } from '@/lib/auth/rbac';

interface SidebarProps {
  user: {
    id: string;
    email: string;
    fullName: string;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    industry: string;
    displayName?: string;
  };
  role: UserRole;
  permissions?: string[];
}

export function Sidebar({ user, organization, role, permissions = [] }: SidebarProps) {
  const pathname = usePathname();
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    agents: true,
    campaigns: false,
    calls: false,
    leads: false,
    billing: false,
    team: false,
    settings: false,
  });

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const canManageOrg = hasPermission(role, PERMISSIONS.ORG_MANAGE_PROFILE, permissions);
  const canManageTeam = hasPermission(role, PERMISSIONS.ORG_MANAGE_MEMBERS, permissions);
  const canViewBilling = hasPermission(role, PERMISSIONS.BILLING_VIEW, permissions);
  const canViewKnowledge = hasPermission(role, PERMISSIONS.KNOWLEDGE_VIEW, permissions);

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(path);
  };

  return (
    <aside className="w-64 bg-[#0E0E10] border-r border-zinc-800/80 flex flex-col h-screen shrink-0 text-zinc-300 select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-zinc-800/80 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand to-amber-500 flex items-center justify-center font-bold text-black shadow-lg shadow-brand/20">
            IC
          </div>
          <div>
            <div className="font-semibold text-sm tracking-tight text-white flex items-center gap-1.5">
              India Calling
              <span className="text-[10px] font-bold uppercase tracking-wider bg-brand/10 text-brand px-1.5 py-0.5 rounded border border-brand/20">
                SaaS
              </span>
            </div>
            <div className="text-[11px] text-zinc-400 truncate max-w-[140px]" title={organization.displayName || organization.name}>
              {organization.displayName || organization.name}
            </div>
          </div>
        </Link>
      </div>

      {/* Tenant Identity Pill */}
      <div className="px-4 py-2.5 bg-zinc-900/50 border-b border-zinc-800/60 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 text-zinc-400">
          <Building2 className="w-3.5 h-3.5 text-brand" />
          <span className="font-medium truncate max-w-[120px]">{organization.industry}</span>
        </div>
        <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700/60">
          {role.replace('ORGANIZATION_', '')}
        </span>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1 text-sm font-medium">
        {/* 1. Dashboard */}
        <Link
          href="/dashboard"
          className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${
            isActive('/dashboard') && pathname === '/dashboard'
              ? 'bg-brand text-black font-semibold shadow-md shadow-brand/20'
              : 'hover:bg-zinc-800/60 text-zinc-300 hover:text-white'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span>Dashboard</span>
        </Link>

        {/* 2. Agent Studio */}
        <div>
          <button
            onClick={() => toggleSection('agents')}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-zinc-800/60 text-zinc-300 hover:text-white transition-all"
          >
            <div className="flex items-center gap-3">
              <Bot className="w-4 h-4 text-brand shrink-0" />
              <span>Agent Studio</span>
            </div>
            {openSections.agents ? <ChevronDown className="w-3.5 h-3.5 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
          </button>
          {openSections.agents && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-zinc-400">
              <Link
                href="/dashboard/agents"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/agents' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                All Agents
              </Link>
              <Link
                href="/dashboard/agents/create"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/agents/create' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                Create Agent
              </Link>
            </div>
          )}
        </div>

        {/* 3. Campaign Management */}
        <div>
          <button
            onClick={() => toggleSection('campaigns')}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-zinc-800/60 text-zinc-300 hover:text-white transition-all"
          >
            <div className="flex items-center gap-3">
              <Megaphone className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Campaigns</span>
            </div>
            {openSections.campaigns ? <ChevronDown className="w-3.5 h-3.5 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
          </button>
          {openSections.campaigns && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-zinc-400">
              <Link
                href="/dashboard/campaigns"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/campaigns' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                Campaigns
              </Link>
              <Link
                href="/dashboard/campaigns/queue"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/campaigns/queue' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                Call Queue
              </Link>
            </div>
          )}
        </div>

        {/* 4. Calls */}
        <div>
          <button
            onClick={() => toggleSection('calls')}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-zinc-800/60 text-zinc-300 hover:text-white transition-all"
          >
            <div className="flex items-center gap-3">
              <PhoneCall className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Calls</span>
            </div>
            {openSections.calls ? <ChevronDown className="w-3.5 h-3.5 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
          </button>
          {openSections.calls && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-zinc-400">
              <Link
                href="/dashboard/calls"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/calls' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                Call History
              </Link>
              <Link
                href="/dashboard/calls/transcripts"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/calls/transcripts' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                Transcripts
              </Link>
              <Link
                href="/dashboard/calls/recordings"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/calls/recordings' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                Recordings
              </Link>
            </div>
          )}
        </div>

        {/* 5. Leads */}
        <div>
          <button
            onClick={() => toggleSection('leads')}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-zinc-800/60 text-zinc-300 hover:text-white transition-all"
          >
            <div className="flex items-center gap-3">
              <Users2 className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Leads</span>
            </div>
            {openSections.leads ? <ChevronDown className="w-3.5 h-3.5 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
          </button>
          {openSections.leads && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-zinc-400">
              <Link
                href="/dashboard/leads"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/leads' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                All Leads
              </Link>
              <Link
                href="/dashboard/leads?status=INTERESTED"
                className="block py-1.5 px-2 rounded-md hover:text-white transition-colors"
              >
                Interested Leads
              </Link>
              <Link
                href="/dashboard/leads?status=QUALIFIED"
                className="block py-1.5 px-2 rounded-md hover:text-white transition-colors"
              >
                Qualified Leads
              </Link>
              <Link
                href="/dashboard/leads/analysis"
                className={`block py-1.5 px-2 rounded-md transition-colors ${
                  pathname === '/dashboard/leads/analysis' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                }`}
              >
                AI Analysis
              </Link>
            </div>
          )}
        </div>

        {/* 6. Reports */}
        <Link
          href="/dashboard/reports"
          className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${
            isActive('/dashboard/reports')
              ? 'bg-brand text-black font-semibold shadow-md shadow-brand/20'
              : 'hover:bg-zinc-800/60 text-zinc-300 hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4 text-indigo-400 shrink-0" />
          <span>Reports</span>
        </Link>

        {/* 7. Appointments */}
        <Link
          href="/dashboard/appointments"
          className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${
            isActive('/dashboard/appointments')
              ? 'bg-brand text-black font-semibold shadow-md shadow-brand/20'
              : 'hover:bg-zinc-800/60 text-zinc-300 hover:text-white'
          }`}
        >
          <CalendarCheck className="w-4 h-4 text-teal-400 shrink-0" />
          <span>Appointments</span>
        </Link>

        {/* 8. Knowledge Base */}
        {canViewKnowledge && (
          <Link
            href="/dashboard/knowledge"
            className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${
              isActive('/dashboard/knowledge')
                ? 'bg-brand text-black font-semibold shadow-md shadow-brand/20'
                : 'hover:bg-zinc-800/60 text-zinc-300 hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4 text-fuchsia-400 shrink-0" />
            <span>Knowledge Base</span>
          </Link>
        )}

        {/* 9. Billing & Usage */}
        {canViewBilling && (
          <div>
            <button
              onClick={() => toggleSection('billing')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-zinc-800/60 text-zinc-300 hover:text-white transition-all"
            >
              <div className="flex items-center gap-3">
                <CreditCard className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Billing & Usage</span>
              </div>
              {openSections.billing ? <ChevronDown className="w-3.5 h-3.5 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
            </button>
            {openSections.billing && (
              <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-zinc-400">
                <Link
                  href="/dashboard/billing"
                  className={`block py-1.5 px-2 rounded-md transition-colors ${
                    pathname === '/dashboard/billing' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                  }`}
                >
                  Credit Balance
                </Link>
                <Link
                  href="/dashboard/billing/usage"
                  className={`block py-1.5 px-2 rounded-md transition-colors ${
                    pathname === '/dashboard/billing/usage' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                  }`}
                >
                  Usage History
                </Link>
                <Link
                  href="/dashboard/billing/invoices"
                  className={`block py-1.5 px-2 rounded-md transition-colors ${
                    pathname === '/dashboard/billing/invoices' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                  }`}
                >
                  Invoices
                </Link>
              </div>
            )}
          </div>
        )}

        {/* 10. Team Management */}
        {canManageTeam && (
          <div>
            <button
              onClick={() => toggleSection('team')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-zinc-800/60 text-zinc-300 hover:text-white transition-all"
            >
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
                <span>Team</span>
              </div>
              {openSections.team ? <ChevronDown className="w-3.5 h-3.5 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
            </button>
            {openSections.team && (
              <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-zinc-400">
                <Link
                  href="/dashboard/team"
                  className={`block py-1.5 px-2 rounded-md transition-colors ${
                    pathname === '/dashboard/team' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                  }`}
                >
                  Members
                </Link>
                <Link
                  href="/dashboard/team/roles"
                  className={`block py-1.5 px-2 rounded-md transition-colors ${
                    pathname === '/dashboard/team/roles' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                  }`}
                >
                  Roles & Permissions
                </Link>
              </div>
            )}
          </div>
        )}

        {/* 11. Organization Settings */}
        {canManageOrg && (
          <div>
            <button
              onClick={() => toggleSection('settings')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-zinc-800/60 text-zinc-300 hover:text-white transition-all"
            >
              <div className="flex items-center gap-3">
                <Building2 className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Settings</span>
              </div>
              {openSections.settings ? <ChevronDown className="w-3.5 h-3.5 text-zinc-500" /> : <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />}
            </button>
            {openSections.settings && (
              <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-zinc-400">
                <Link
                  href="/dashboard/settings"
                  className={`block py-1.5 px-2 rounded-md transition-colors ${
                    pathname === '/dashboard/settings' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                  }`}
                >
                  Business Profile
                </Link>
                <Link
                  href="/dashboard/settings/integrations"
                  className={`block py-1.5 px-2 rounded-md transition-colors ${
                    pathname === '/dashboard/settings/integrations' ? 'text-brand font-semibold bg-brand/10' : 'hover:text-white'
                  }`}
                >
                  Integrations
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-zinc-800/80 bg-zinc-950/40">
        <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-zinc-900/60 border border-zinc-800/50">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-semibold text-zinc-200 uppercase">
              {user.fullName.substring(0, 2)}
            </div>
            <div className="overflow-hidden">
              <div className="text-xs font-medium text-zinc-200 truncate">{user.fullName}</div>
              <div className="text-[10px] text-zinc-500 truncate">{user.email}</div>
            </div>
          </div>
          <button
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            title="Log out"
            className="p-1.5 rounded hover:bg-zinc-800 text-zinc-400 hover:text-rose-400 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
