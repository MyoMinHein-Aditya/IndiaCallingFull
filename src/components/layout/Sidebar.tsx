'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Bot,
  Megaphone,
  Database,
  CreditCard,
  FileText,
  PhoneCall,
  Users2,
  CalendarCheck,
  BarChart3,
  Clock,
  Settings2,
  ChevronRight,
  LogOut,
  X,
} from 'lucide-react';
import { UserRole } from '@/lib/auth/rbac';

interface SubmenuItem {
  name: string;
  href: string;
  activePattern?: RegExp;
}

interface NavItemConfig {
  id: string;
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  activePattern: RegExp;
  submenu?: SubmenuItem[];
}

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
}

export function Sidebar({
  user,
  organization,
  role,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const [hoveredNavId, setHoveredNavId] = useState<string | null>(null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Navigation Items matching the screenshot and real routes
  const navItems: NavItemConfig[] = [
    {
      id: 'dashboard',
      name: 'Dashboard',
      href: '/dashboard',
      icon: Home,
      activePattern: /^\/dashboard(?:\/(?:summary)?)?$/,
    },
    {
      id: 'agents',
      name: 'AI Agents',
      href: '/dashboard/agents',
      icon: Bot,
      activePattern: /^\/dashboard\/agents/,
      submenu: [
        { name: 'All Agents', href: '/dashboard/agents', activePattern: /^\/dashboard\/agents$/ },
        { name: '+ Create AI Agent', href: '/dashboard/agents/create', activePattern: /^\/dashboard\/agents\/create/ },
        { name: 'Sub Agents', href: '/dashboard/agents?filter=subagents' },
        { name: 'Voice & Language', href: '/dashboard/agents?tab=voice' },
        { name: 'Agent Settings', href: '/dashboard/settings' },
      ],
    },
    {
      id: 'campaigns',
      name: 'Campaigns',
      href: '/dashboard/campaigns',
      icon: Megaphone,
      activePattern: /^\/dashboard\/campaigns/,
      submenu: [
        { name: 'All Campaigns', href: '/dashboard/campaigns', activePattern: /^\/dashboard\/campaigns$/ },
        { name: 'Campaign Queue', href: '/dashboard/campaigns/queue', activePattern: /^\/dashboard\/campaigns\/queue/ },
        { name: 'Campaign Results', href: '/dashboard/campaigns?tab=results' },
      ],
    },
    {
      id: 'knowledge',
      name: 'Knowledge Base',
      href: '/dashboard/knowledge',
      icon: Database,
      activePattern: /^\/dashboard\/knowledge/,
      submenu: [
        { name: 'Documents', href: '/dashboard/knowledge', activePattern: /^\/dashboard\/knowledge$/ },
        { name: 'Test Grounding (RAG)', href: '/dashboard/knowledge#rag' },
      ],
    },
    {
      id: 'billing',
      name: 'Billing & Usage',
      href: '/dashboard/billing',
      icon: CreditCard,
      activePattern: /^\/dashboard\/billing/,
      submenu: [
        { name: 'Usage Overview', href: '/dashboard/billing', activePattern: /^\/dashboard\/billing$/ },
        { name: 'Tax Invoices', href: '/dashboard/billing/invoices', activePattern: /^\/dashboard\/billing\/invoices/ },
        { name: 'Call-Wise Ledger', href: '/dashboard/billing/usage', activePattern: /^\/dashboard\/billing\/usage/ },
      ],
    },
    {
      id: 'terms',
      name: 'Terms & Conditions',
      href: '/dashboard/terms',
      icon: FileText,
      activePattern: /^\/dashboard\/terms/,
    },
    {
      id: 'calls',
      name: 'Call History',
      href: '/dashboard/call-history',
      icon: PhoneCall,
      activePattern: /^\/dashboard\/(call-history|calls)/,
      submenu: [
        { name: 'All Calls', href: '/dashboard/call-history', activePattern: /^\/dashboard\/call-history$/ },
        { name: 'Audio Recordings', href: '/dashboard/calls/recordings', activePattern: /^\/dashboard\/calls\/recordings/ },
        { name: 'Transcripts', href: '/dashboard/calls/transcripts', activePattern: /^\/dashboard\/calls\/transcripts/ },
      ],
    },
    {
      id: 'leads',
      name: 'Leads Pipeline',
      href: '/dashboard/leads',
      icon: Users2,
      activePattern: /^\/dashboard\/leads/,
      submenu: [
        { name: 'All Leads', href: '/dashboard/leads', activePattern: /^\/dashboard\/leads$/ },
        { name: 'Hot Leads', href: '/dashboard/leads?temp=HOT' },
        { name: 'AI Lead Analysis', href: '/dashboard/leads/analysis', activePattern: /^\/dashboard\/leads\/analysis/ },
      ],
    },
    {
      id: 'appointments',
      name: 'Appointments',
      href: '/dashboard/appointments',
      icon: CalendarCheck,
      activePattern: /^\/dashboard\/appointments/,
      submenu: [
        { name: 'Appointment Calendar', href: '/dashboard/appointments', activePattern: /^\/dashboard\/appointments$/ },
        { name: 'Scheduled Visits', href: '/dashboard/appointments?status=SCHEDULED' },
      ],
    },
    {
      id: 'reports',
      name: 'Reports & Analytics',
      href: '/dashboard/reports',
      icon: BarChart3,
      activePattern: /^\/dashboard\/reports$/,
    },
    {
      id: 'activity',
      name: 'Activity Logs',
      href: '/dashboard/reports?tab=activity',
      icon: Clock,
      activePattern: /^\/dashboard\/reports\?tab=activity/,
    },
    {
      id: 'settings',
      name: 'Settings',
      href: '/dashboard/settings',
      icon: Settings2,
      activePattern: /^\/dashboard\/settings/,
      submenu: [
        { name: 'Profile', href: '/dashboard/settings?tab=profile' },
        { name: 'Workspace', href: '/dashboard/settings?tab=organization' },
        { name: 'Compliance', href: '/dashboard/settings/compliance', activePattern: /^\/dashboard\/settings\/compliance/ },
        { name: 'Integrations', href: '/dashboard/settings/integrations', activePattern: /^\/dashboard\/settings\/integrations/ },
        { name: 'Notifications', href: '/dashboard/settings/notifications', activePattern: /^\/dashboard\/settings\/notifications/ },
        { name: 'Team Members', href: '/dashboard/team', activePattern: /^\/dashboard\/team/ },
      ],
    },
  ];

  const isNavActive = (item: NavItemConfig) => {
    if (item.href === '/dashboard') {
      return pathname === '/dashboard' || pathname === '/dashboard/';
    }
    return item.activePattern.test(pathname);
  };

  const isSubmenuActive = (sub: SubmenuItem) => {
    if (sub.activePattern) {
      return sub.activePattern.test(pathname);
    }
    return pathname === sub.href;
  };

  // Hover handlers with debounce / anti-flicker grace period
  const handleMouseEnterNav = (id: string) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setHoveredNavId(id);
  };

  const handleMouseLeaveNav = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredNavId(null);
    }, 180); // 180ms grace window for smooth transition into floating submenu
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
      setHoveredNavId(null);
    }, 180);
  };

  // Find currently active or hovered item for submenu display
  const activeHoveredItem = navItems.find((item) => item.id === (mobileExpandedId || hoveredNavId));

  return (
    <div className="relative select-none z-50 my-auto py-2">
      {/* Floating Vertical Pill Capsule (Light Dominant Clean Minimal Theme) */}
      <aside className="w-14 bg-white/95 backdrop-blur-2xl border border-slate-200/90 rounded-3xl py-4 px-2 flex flex-col items-center justify-between shadow-lg shadow-slate-200/60">
        {/* Navigation Icons Vertical Stack */}
        <div className="flex flex-col items-center gap-2.5 w-full">
          {navItems.map((item) => {
            const active = isNavActive(item);
            const isHovered = hoveredNavId === item.id;
            const Icon = item.icon;

            return (
              <div
                key={item.id}
                className="relative flex items-center justify-center w-full"
                onMouseEnter={() => handleMouseEnterNav(item.id)}
                onMouseLeave={handleMouseLeaveNav}
              >
                <Link
                  href={item.href}
                  onClick={(e) => {
                    // On touch devices, toggle submenu if item has one
                    if (window.innerWidth < 768 && item.submenu && item.submenu.length > 0) {
                      e.preventDefault();
                      setMobileExpandedId(mobileExpandedId === item.id ? null : item.id);
                    } else if (onCloseMobile) {
                      onCloseMobile();
                    }
                  }}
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

                  {/* Active dot indicator */}
                  {active && (
                    <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-1 h-3 rounded-r-full bg-[#FF6A00]" />
                  )}
                </Link>
              </div>
            );
          })}
        </div>

        {/* Bottom Logout Button */}
        <div className="pt-3 border-t border-slate-100 mt-2 w-full flex justify-center">
          <button
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            title="Log out"
            className="w-8 h-8 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-500 flex items-center justify-center transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* FLOATING HOVER SUBMENU PANEL (HIGH Z-INDEX z-[100] OVERLAYS ALL CONTENT) */}
      {activeHoveredItem && activeHoveredItem.submenu && activeHoveredItem.submenu.length > 0 && (
        <div
          className="absolute left-16 top-1/2 -translate-y-1/2 w-48 bg-white/98 backdrop-blur-2xl border border-slate-200/90 rounded-3xl p-3 shadow-2xl z-[60] text-slate-900 animate-in fade-in slide-in-from-left-2 duration-150"
          onMouseEnter={handleMouseEnterSubmenu}
          onMouseLeave={handleMouseLeaveSubmenu}
        >
          {/* Submenu Header */}
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-100 mb-2">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-xs tracking-tight">
              <activeHoveredItem.icon className="w-3.5 h-3.5 text-[#FF6A00]" />
              <span>{activeHoveredItem.name}</span>
            </div>
            <ChevronRight className="w-3 h-3 text-slate-400" />
          </div>

          {/* Submenu Options List */}
          <div className="space-y-1 text-xs">
            {activeHoveredItem.submenu.map((sub, idx) => {
              const active = isSubmenuActive(sub);
              return (
                <Link
                  key={idx}
                  href={sub.href}
                  onClick={() => {
                    setHoveredNavId(null);
                    setMobileExpandedId(null);
                    if (onCloseMobile) onCloseMobile();
                  }}
                  className={`block px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-orange-50 border border-orange-200 text-[#FF6A00] font-bold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{sub.name}</span>
                    {active && <span className="w-1.5 h-1.5 rounded-full bg-[#FF6A00]" />}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default Sidebar;
