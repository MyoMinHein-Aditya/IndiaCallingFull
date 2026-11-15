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
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

interface SidebarProps {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone?: string;
    createdAt?: string;
    isActive?: boolean;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    industry: string;
    displayName?: string;
    logoUrl?: string;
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
  const canViewTeam =
    hasPermission(role, PERMISSIONS.ORG_VIEW_MEMBERS, permissions) ||
    hasPermission(role, PERMISSIONS.ORG_MANAGE_MEMBERS, permissions);
  const canViewBilling = hasPermission(role, PERMISSIONS.BILLING_VIEW, permissions);
  const canViewKnowledge = hasPermission(role, PERMISSIONS.KNOWLEDGE_VIEW, permissions);

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(path);
  };

  return (
    <aside className="w-64 bg-white border-r border-[#EBE6DC] flex flex-col h-screen shrink-0 text-stone-700 select-none shadow-[2px_0_12px_rgba(0,0,0,0.02)] transition-all duration-200">
      {/* Brand Header */}
      <div className="p-4 border-b border-[#EBE6DC] flex items-center justify-between">
        <Link href="/dashboard" className="transition-transform duration-150 active:scale-95">
          <IndiaCallingLogo size="md" showBadge={true} badgeText="CLIENT" />
        </Link>
      </div>

      {/* Workspace Selector Card */}
      <div className="mx-3 mt-3.5 p-3 rounded-2xl bg-[#FFF9F3] border border-[#F5E5D5] transition-all duration-200 hover:border-orange-300">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#C2410C] uppercase">
            <Building2 className="w-3.5 h-3.5 text-[#FF6A00]" />
            <span>WORKSPACE</span>
          </div>
          <span className="text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded-full bg-white text-stone-600 border border-[#F0E6DB]">
            {role.replace('ORGANIZATION_', '')}
          </span>
        </div>
        <div className="mt-1 font-semibold text-sm text-stone-900 truncate" title={organization.displayName || organization.name}>
          {organization.displayName || organization.name}
        </div>
        <div className="text-[11px] text-stone-500 truncate">
          Sector: <span className="font-medium text-stone-700">{organization.industry.toUpperCase()}</span>
        </div>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1 text-sm font-medium">
        {/* 1. Dashboard */}
        <Link
          href="/dashboard"
          className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-150 active:scale-[0.98] ${
            isActive('/dashboard') && pathname === '/dashboard'
              ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
              : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
          }`}
        >
          <LayoutDashboard className={`w-4 h-4 shrink-0 ${isActive('/dashboard') && pathname === '/dashboard' ? 'text-[#EA580C]' : 'text-stone-500'}`} />
          <span>Dashboard</span>
        </Link>

        {/* 2. Agent Studio */}
        <div>
          <button
            onClick={() => toggleSection('agents')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-150 ${
              isActive('/dashboard/agents')
                ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
                : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <Bot className={`w-4 h-4 shrink-0 ${isActive('/dashboard/agents') ? 'text-[#EA580C]' : 'text-[#FF6A00]'}`} />
              <span>Agent Studio</span>
            </div>
            {openSections.agents ? (
              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
            )}
          </button>
          {openSections.agents && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-stone-500 animate-in fade-in duration-150">
              <Link
                href="/dashboard/agents"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/agents'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                All Agents
              </Link>
              <Link
                href="/dashboard/agents/create"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/agents/create'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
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
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-150 ${
              isActive('/dashboard/campaigns')
                ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
                : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <Megaphone className={`w-4 h-4 shrink-0 ${isActive('/dashboard/campaigns') ? 'text-[#EA580C]' : 'text-amber-500'}`} />
              <span>Outbound Campaigns</span>
            </div>
            {openSections.campaigns ? (
              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
            )}
          </button>
          {openSections.campaigns && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-stone-500 animate-in fade-in duration-150">
              <Link
                href="/dashboard/campaigns"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/campaigns'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                Campaigns
              </Link>
              <Link
                href="/dashboard/campaigns/queue"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/campaigns/queue'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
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
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-150 ${
              isActive('/dashboard/calls')
                ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
                : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <PhoneCall className={`w-4 h-4 shrink-0 ${isActive('/dashboard/calls') ? 'text-[#EA580C]' : 'text-emerald-600'}`} />
              <span>Inbound & Calls</span>
            </div>
            {openSections.calls ? (
              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
            )}
          </button>
          {openSections.calls && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-stone-500 animate-in fade-in duration-150">
              <Link
                href="/dashboard/calls"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/calls'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                Call History
              </Link>
              <Link
                href="/dashboard/calls/transcripts"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/calls/transcripts'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                Transcripts
              </Link>
              <Link
                href="/dashboard/calls/recordings"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/calls/recordings'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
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
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-150 ${
              isActive('/dashboard/leads')
                ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
                : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <Users2 className={`w-4 h-4 shrink-0 ${isActive('/dashboard/leads') ? 'text-[#EA580C]' : 'text-blue-500'}`} />
              <span>My Leads</span>
            </div>
            {openSections.leads ? (
              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
            )}
          </button>
          {openSections.leads && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-stone-500 animate-in fade-in duration-150">
              <Link
                href="/dashboard/leads"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/leads'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                All Leads
              </Link>
              <Link
                href="/dashboard/leads?status=INTERESTED"
                className="block py-1.5 px-2.5 rounded-lg hover:text-stone-900 hover:bg-[#FAF7F2] transition-colors"
              >
                Interested Leads
              </Link>
              <Link
                href="/dashboard/leads?status=QUALIFIED"
                className="block py-1.5 px-2.5 rounded-lg hover:text-stone-900 hover:bg-[#FAF7F2] transition-colors"
              >
                Qualified Leads
              </Link>
              <Link
                href="/dashboard/leads/analysis"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/leads/analysis'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                AI Analysis
              </Link>
            </div>
          )}
        </div>

        {/* 6. Appointments */}
        <Link
          href="/dashboard/appointments"
          className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-150 active:scale-[0.98] ${
            isActive('/dashboard/appointments')
              ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
              : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
          }`}
        >
          <CalendarCheck className={`w-4 h-4 shrink-0 ${isActive('/dashboard/appointments') ? 'text-[#EA580C]' : 'text-teal-600'}`} />
          <span>Calendar</span>
        </Link>

        {/* 7. Knowledge Base */}
        {canViewKnowledge && (
          <Link
            href="/dashboard/knowledge"
            className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-150 active:scale-[0.98] ${
              isActive('/dashboard/knowledge')
                ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
                : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
            }`}
          >
            <BookOpen className={`w-4 h-4 shrink-0 ${isActive('/dashboard/knowledge') ? 'text-[#EA580C]' : 'text-fuchsia-600'}`} />
            <span>Knowledge Base</span>
          </Link>
        )}

        {/* 8. Reports */}
        <Link
          href="/dashboard/reports"
          className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-150 active:scale-[0.98] ${
            isActive('/dashboard/reports')
              ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
              : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
          }`}
        >
          <BarChart3 className={`w-4 h-4 shrink-0 ${isActive('/dashboard/reports') ? 'text-[#EA580C]' : 'text-indigo-600'}`} />
          <span>Reports</span>
        </Link>

        {/* 9. Billing & Usage */}
        {canViewBilling && (
          <div>
            <button
              onClick={() => toggleSection('billing')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-150 ${
                isActive('/dashboard/billing')
                  ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
                  : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <CreditCard className={`w-4 h-4 shrink-0 ${isActive('/dashboard/billing') ? 'text-[#EA580C]' : 'text-emerald-600'}`} />
                <span>Billing</span>
              </div>
              {openSections.billing ? (
                <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
              )}
            </button>
            {openSections.billing && (
              <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-stone-500 animate-in fade-in duration-150">
                <Link
                  href="/dashboard/billing"
                  className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                    pathname === '/dashboard/billing'
                      ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                      : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                  }`}
                >
                  Credit Balance
                </Link>
                <Link
                  href="/dashboard/billing/usage"
                  className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                    pathname === '/dashboard/billing/usage'
                      ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                      : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                  }`}
                >
                  Usage History
                </Link>
                <Link
                  href="/dashboard/billing/invoices"
                  className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                    pathname === '/dashboard/billing/invoices'
                      ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                      : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                  }`}
                >
                  Invoices
                </Link>
              </div>
            )}
          </div>
        )}

        {/* 10. Team */}
        {canViewTeam && (
          <div>
            <button
              onClick={() => toggleSection('team')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-150 ${
                isActive('/dashboard/team')
                  ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
                  : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <ShieldCheck className={`w-4 h-4 shrink-0 ${isActive('/dashboard/team') ? 'text-[#EA580C]' : 'text-purple-600'}`} />
                <span>Team</span>
              </div>
              {openSections.team ? (
                <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
              )}
            </button>
            {openSections.team && (
              <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-stone-500 animate-in fade-in duration-150">
                <Link
                  href="/dashboard/team"
                  className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                    pathname === '/dashboard/team'
                      ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                      : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                  }`}
                >
                  Members
                </Link>
                <Link
                  href="/dashboard/team/roles"
                  className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                    pathname === '/dashboard/team/roles'
                      ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                      : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                  }`}
                >
                  Roles & Permissions
                </Link>
              </div>
            )}
          </div>
        )}

        {/* 11. Settings */}
        <div>
          <button
            onClick={() => toggleSection('settings')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-150 ${
              isActive('/dashboard/settings')
                ? 'bg-[#FFF1E6] text-[#EA580C] font-semibold border border-[#FFD8BF]'
                : 'hover:bg-[#FAF7F2] text-stone-600 hover:text-stone-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <Building2 className={`w-4 h-4 shrink-0 ${isActive('/dashboard/settings') ? 'text-[#EA580C]' : 'text-sky-600'}`} />
              <span>Settings</span>
            </div>
            {openSections.settings ? (
              <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
            )}
          </button>
          {openSections.settings && (
            <div className="pl-9 pr-2 py-1 space-y-0.5 text-xs text-stone-500 animate-in fade-in duration-150">
              <Link
                href="/dashboard/settings"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/settings'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                Workspace & Profile
              </Link>
              {canManageOrg && (
                <Link
                  href="/dashboard/settings/integrations"
                  className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                    pathname === '/dashboard/settings/integrations'
                      ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                      : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                  }`}
                >
                  Integrations
                </Link>
              )}
              <Link
                href="/dashboard/settings/notifications"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/settings/notifications'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                Notifications & Alerts
              </Link>
              <Link
                href="/dashboard/settings/compliance"
                className={`block py-1.5 px-2.5 rounded-lg transition-colors ${
                  pathname === '/dashboard/settings/compliance'
                    ? 'text-[#EA580C] font-semibold bg-[#FFF1E6]'
                    : 'hover:text-stone-900 hover:bg-[#FAF7F2]'
                }`}
              >
                Legal & Compliance
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-[#EBE6DC] bg-[#FAF7F2]/60">
        <div className="flex items-center justify-between p-2 rounded-xl bg-white border border-[#EBE6DC] shadow-sm">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-[#18181B] text-white flex items-center justify-center text-xs font-semibold shrink-0">
              {user.fullName.substring(0, 2).toUpperCase()}
            </div>
            <div className="overflow-hidden min-w-0">
              <div className="text-xs font-semibold text-stone-900 truncate">{user.fullName}</div>
              <div className="text-[10px] text-stone-500 truncate">{user.email}</div>
            </div>
          </div>
          <button
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            title="Log out"
            className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-rose-600 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
