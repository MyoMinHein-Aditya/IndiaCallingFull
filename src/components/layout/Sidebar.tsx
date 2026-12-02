'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  PhoneCall,
  Megaphone,
  ListChecks,
  Users2,
  CalendarCheck,
  Bot,
  PlusCircle,
  Database,
  BarChart3,
  Sparkles,
  Mic,
  FileText,
  Users,
  CreditCard,
  Plug,
  ShieldCheck,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
} from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { Tooltip } from '@/components/ui/Tooltip';

export interface SidebarNavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  match: (pathname: string) => boolean;
}

export interface SidebarSection {
  title: string;
  items: SidebarNavItem[];
}

export const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    title: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        match: (p) => p === '/dashboard' || p === '/dashboard/',
      },
    ],
  },
  {
    title: 'Calling',
    items: [
      {
        id: 'call-history',
        label: 'Call History & Logs',
        href: '/dashboard/call-history',
        icon: PhoneCall,
        match: (p) => p.startsWith('/dashboard/call-history') || p === '/dashboard/calls',
      },
      {
        id: 'campaigns',
        label: 'Campaigns',
        href: '/dashboard/campaigns',
        icon: Megaphone,
        match: (p) =>
          p.startsWith('/dashboard/campaigns') && !p.startsWith('/dashboard/campaigns/queue'),
      },
      {
        id: 'campaigns-queue',
        label: 'Queue & Execution',
        href: '/dashboard/campaigns/queue',
        icon: ListChecks,
        match: (p) => p.startsWith('/dashboard/campaigns/queue'),
      },
      {
        id: 'leads',
        label: 'Leads & Contacts',
        href: '/dashboard/leads',
        icon: Users2,
        match: (p) =>
          p.startsWith('/dashboard/leads') && !p.startsWith('/dashboard/leads/analysis'),
      },
      {
        id: 'appointments',
        label: 'Appointments',
        href: '/dashboard/appointments',
        icon: CalendarCheck,
        match: (p) => p.startsWith('/dashboard/appointments'),
      },
    ],
  },
  {
    title: 'AI workspace',
    items: [
      {
        id: 'agents',
        label: 'AI Agents',
        href: '/dashboard/agents',
        icon: Bot,
        match: (p) =>
          p.startsWith('/dashboard/agents') && !p.startsWith('/dashboard/agents/create'),
      },
      {
        id: 'agents-create',
        label: 'Agent Builder',
        href: '/dashboard/agents/create',
        icon: PlusCircle,
        match: (p) => p.startsWith('/dashboard/agents/create'),
      },
      {
        id: 'knowledge',
        label: 'Knowledge Base',
        href: '/dashboard/knowledge',
        icon: Database,
        match: (p) => p.startsWith('/dashboard/knowledge'),
      },
    ],
  },
  {
    title: 'Insights',
    items: [
      {
        id: 'reports',
        label: 'Analytics & Reports',
        href: '/dashboard/reports',
        icon: BarChart3,
        match: (p) => p.startsWith('/dashboard/reports'),
      },
      {
        id: 'leads-analysis',
        label: 'AI Lead Analysis',
        href: '/dashboard/leads/analysis',
        icon: Sparkles,
        match: (p) => p.startsWith('/dashboard/leads/analysis'),
      },
      {
        id: 'recordings',
        label: 'Audio Recordings',
        href: '/dashboard/calls/recordings',
        icon: Mic,
        match: (p) => p.startsWith('/dashboard/calls/recordings'),
      },
      {
        id: 'transcripts',
        label: 'Call Transcripts',
        href: '/dashboard/calls/transcripts',
        icon: FileText,
        match: (p) => p.startsWith('/dashboard/calls/transcripts'),
      },
    ],
  },
  {
    title: 'Workspace',
    items: [
      {
        id: 'team',
        label: 'Team Members',
        href: '/dashboard/team',
        icon: Users,
        match: (p) => p.startsWith('/dashboard/team'),
      },
      {
        id: 'billing',
        label: 'Billing & Credits',
        href: '/dashboard/billing',
        icon: CreditCard,
        match: (p) => p.startsWith('/dashboard/billing'),
      },
      {
        id: 'integrations',
        label: 'Integrations',
        href: '/dashboard/settings/integrations',
        icon: Plug,
        match: (p) => p.startsWith('/dashboard/settings/integrations'),
      },
      {
        id: 'compliance',
        label: 'Compliance',
        href: '/dashboard/settings/compliance',
        icon: ShieldCheck,
        match: (p) => p.startsWith('/dashboard/settings/compliance'),
      },
      {
        id: 'settings',
        label: 'Settings',
        href: '/dashboard/settings',
        icon: Settings,
        match: (p) =>
          p.startsWith('/dashboard/settings') &&
          !p.startsWith('/dashboard/settings/integrations') &&
          !p.startsWith('/dashboard/settings/compliance'),
      },
    ],
  },
];

const STORAGE_KEY = 'ic_sidebar_collapsed';

interface SidebarProps {
  user: {
    id: string;
    email: string;
    fullName: string;
    phone?: string;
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
  isMobile?: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({
  user,
  organization,
  role,
  onCloseMobile,
  isMobile = false,
  collapsed: controlledCollapsed,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname() || '/dashboard';
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (controlledCollapsed !== undefined || isMobile) return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'true') setInternalCollapsed(true);
    } catch {
      // ignore storage access issues
    }
  }, [controlledCollapsed, isMobile]);

  const isCollapsed = isMobile ? false : (controlledCollapsed ?? internalCollapsed);

  const handleToggleCollapse = () => {
    if (onToggleCollapse) {
      onToggleCollapse();
      return;
    }
    setInternalCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    document.cookie = 'ic_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    window.location.href = '/login?logout=1';
  };

  const initials = user?.fullName
    ? user.fullName
        .trim()
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'IC';

  const formattedRole = role
    ? role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Member';

  const workspaceName = organization?.displayName || organization?.name || 'Workspace';

  return (
    <aside
      aria-label="Primary navigation"
      className={`h-full bg-[#F1ECE1] text-[#17150F] flex flex-col border-r border-[#E6DFD1] select-none transition-[width] duration-300 ease-calm ${
        isMobile ? 'w-72' : isCollapsed ? 'w-[76px]' : 'w-[264px]'
      }`}
    >
      {/* Brand + collapse control */}
      <div className={`h-16 px-4 flex items-center shrink-0 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
        <Link
          href="/dashboard"
          onClick={onCloseMobile}
          aria-label="IndiaCalling.ai dashboard"
          className="flex items-center min-w-0 rounded-lg"
        >
          <IndiaCallingLogo size="sm" markOnly={isCollapsed} />
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-[#6E6556] hover:text-[#17150F] hover:bg-[#E6DFD1]/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          !isCollapsed && (
            <button
              type="button"
              onClick={handleToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="p-1.5 rounded-lg text-[#A3998A] hover:text-[#17150F] hover:bg-[#E6DFD1]/70 transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )
        )}
      </div>

      {/* Workspace context */}
      {!isCollapsed && (
        <div className="mx-3 mb-2 px-3 py-2.5 rounded-xl bg-[#FFFDF8]/70 border border-[#E6DFD1]">
          <div className="text-[11px] text-[#A3998A]">Workspace</div>
          <div className="text-[13px] font-medium text-[#17150F] truncate" title={workspaceName}>{workspaceName}</div>
        </div>
      )}

      {!isMobile && isCollapsed && (
        <div className="px-3 pb-1 flex justify-center shrink-0">
          <Tooltip content="Expand sidebar" placement="right">
            <button
              type="button"
              onClick={handleToggleCollapse}
              aria-label="Expand sidebar"
              className="w-10 h-8 rounded-lg text-[#6E6556] hover:text-[#17150F] hover:bg-[#E6DFD1]/70 flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3 space-y-5">
        {SIDEBAR_SECTIONS.map((section, sectionIdx) => (
          <div key={section.title}>
            {isCollapsed ? (
              sectionIdx > 0 && <div className="mx-4 mb-3 border-t border-[#E6DFD1]" />
            ) : (
              <div className="px-3 pb-1.5 text-[11px] font-medium text-[#A3998A]">{section.title}</div>
            )}

            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = item.match(pathname);
                const Icon = item.icon;

                const linkElement = (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => onCloseMobile?.()}
                    aria-current={active ? 'page' : undefined}
                    className={`relative group flex items-center rounded-[10px] transition-[background-color,color,box-shadow] duration-200 ${
                      isCollapsed ? 'justify-center h-10 w-10 mx-auto' : 'gap-3 px-3 py-[7px]'
                    } ${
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
                    {!isCollapsed && <span className="text-[13px] truncate leading-snug">{item.label}</span>}
                    {active && !isCollapsed && (
                      <span aria-hidden="true" className="ml-auto w-1.5 h-1.5 rounded-full bg-[#FF6A00]" />
                    )}
                  </Link>
                );

                if (isCollapsed) {
                  return (
                    <div key={item.id} className="flex justify-center">
                      <Tooltip content={item.label} placement="right">
                        {linkElement}
                      </Tooltip>
                    </div>
                  );
                }
                return linkElement;
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Profile */}
      <div className="p-3 border-t border-[#E6DFD1] shrink-0">
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Tooltip content={`${user.fullName || 'Settings'} (${formattedRole})`} placement="right">
              <Link
                href="/dashboard/settings"
                className="w-9 h-9 rounded-full bg-[#17150F] text-[#FFFDF8] flex items-center justify-center text-xs font-semibold"
                aria-label="Account settings"
              >
                {initials}
              </Link>
            </Tooltip>
            <Tooltip content="Sign out" placement="right">
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Sign out"
                className="w-9 h-9 rounded-full text-[#6E6556] hover:text-[#C62828] hover:bg-[#E6DFD1]/70 flex items-center justify-center transition-colors disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 p-1.5">
            <Link
              href="/dashboard/settings"
              onClick={onCloseMobile}
              className="w-9 h-9 rounded-full bg-[#17150F] text-[#FFFDF8] flex items-center justify-center text-xs font-semibold shrink-0"
              title="Open settings"
            >
              {initials}
            </Link>
            <Link href="/dashboard/settings" onClick={onCloseMobile} className="min-w-0 flex-1 group">
              <div className="text-[13px] font-medium text-[#17150F] truncate group-hover:text-[#C24D00] transition-colors">
                {user.fullName || user.email}
              </div>
              <div className="text-[11px] text-[#6E6556] truncate">{formattedRole}</div>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              title="Sign out"
              aria-label="Sign out"
              className="p-2 rounded-lg text-[#6E6556] hover:text-[#17150F] hover:bg-[#E6DFD1]/70 transition-colors shrink-0 disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

export default Sidebar;
