'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Check,
  CheckCheck,
  Settings,
  PhoneCall,
  Megaphone,
  CalendarCheck,
  CreditCard,
  Network,
  Info,
} from 'lucide-react';

interface NotificationItem {
  id: string;
  category: 'CAMPAIGN' | 'CALL' | 'APPOINTMENT' | 'BILLING' | 'INTEGRATION' | 'SYSTEM';
  type: string;
  title: string;
  message: string;
  priority: 'INFO' | 'WARNING' | 'CRITICAL' | 'SUCCESS';
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchUnreadCount = async () => {
    try {
      const res = await fetch('/api/notifications/unread-count');
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // silently ignore polling errors
    }
  };

  useEffect(() => {
    let interval: any = null;
    const init = () => {
      fetchUnreadCount();
      interval = setInterval(fetchUnreadCount, 30000);
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = (window as any).requestIdleCallback(init, { timeout: 3000 });
      return () => {
        (window as any).cancelIdleCallback(idleId);
        if (interval) clearInterval(interval);
      };
    } else {
      const timeout = setTimeout(init, 1500);
      return () => {
        clearTimeout(timeout);
        if (interval) clearInterval(interval);
      };
    }
  }, []);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/notifications?limit=20');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    if (!isOpen) {
      fetchNotifications();
    }
    setIsOpen(!isOpen);
  };

  const handleMarkAsRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/notifications/${id}/read`, { method: 'POST' });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // ignore
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const res = await fetch('/api/notifications/mark-all-read', { method: 'POST' });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.isRead) {
      fetch(`/api/notifications/${item.id}/read`, { method: 'POST' }).catch(() => {});
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    if (item.link) {
      setIsOpen(false);
      router.push(item.link);
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'CAMPAIGN':
        return <Megaphone className="w-4 h-4 text-[#FF6A00]" />;
      case 'CALL':
        return <PhoneCall className="w-4 h-4 text-emerald-400" />;
      case 'APPOINTMENT':
        return <CalendarCheck className="w-4 h-4 text-cyan-400" />;
      case 'BILLING':
        return <CreditCard className="w-4 h-4 text-amber-400" />;
      case 'INTEGRATION':
        return <Network className="w-4 h-4 text-purple-400" />;
      default:
        return <Info className="w-4 h-4 text-neutral-400" />;
    }
  };

  const formatRelativeTime = (isoString: string) => {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    return `${diffDay}d ago`;
  };

  const filteredNotifications =
    filter === 'UNREAD'
      ? notifications.filter((n) => !n.isRead)
      : notifications;

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button (Clean Light Pill) */}
      <button
        onClick={handleToggle}
        className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors relative"
        title="Notifications"
        aria-label="View notifications"
      >
        <Bell className="w-3.5 h-3.5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[15px] h-[15px] px-1 text-[8px] font-bold text-white bg-[#FF6A00] rounded-full shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Light Clean Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white/98 backdrop-blur-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden z-[70] text-slate-900 animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-slate-900">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-bold text-white bg-[#FF6A00] rounded-full shadow-xs">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-[11px] font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 px-2 py-1 rounded-xl hover:bg-slate-100 transition-colors"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-[#FF6A00]" />
                  <span>Mark all read</span>
                </button>
              )}
              <Link
                href="/dashboard/settings/notifications"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors"
                title="Notification Preferences"
              >
                <Settings className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Quick Filters */}
          <div className="px-5 py-2.5 border-b border-slate-100 flex items-center gap-2 text-xs">
            <button
              onClick={() => setFilter('ALL')}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                filter === 'ALL'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setFilter('UNREAD')}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                filter === 'UNREAD'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Notification Items List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-[#FF6A00] border-t-transparent rounded-full animate-spin" />
                <span>Loading notifications...</span>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-2 text-slate-400">
                  <Bell className="w-5 h-5 text-slate-400" />
                </div>
                <p className="font-semibold text-slate-800">No notifications</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {filter === 'UNREAD'
                    ? "You're all caught up! No unread notifications."
                    : 'You will receive updates here for campaigns, calls, and appointments.'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleNotificationClick(item)}
                  className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer group ${
                    !item.isRead ? 'bg-orange-50/70 hover:bg-orange-50' : 'hover:bg-slate-50'
                  }`}
                >
                  {/* Category Icon */}
                  <div className="mt-0.5 w-7 h-7 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    {getCategoryIcon(item.category)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="text-xs font-semibold text-slate-900 truncate">
                        {item.title}
                      </h4>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                      {item.message}
                    </p>
                  </div>

                  {/* Read Indicator */}
                  <div className="shrink-0 flex items-center gap-1">
                    {!item.isRead ? (
                      <button
                        onClick={(e) => handleMarkAsRead(item.id, e)}
                        className="w-2.5 h-2.5 rounded-full bg-[#FF6A00] shadow-xs"
                        title="Mark as read"
                      />
                    ) : (
                      <Check className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs">
            <Link
              href="/dashboard/settings/notifications"
              onClick={() => setIsOpen(false)}
              className="text-slate-500 hover:text-slate-900 font-medium flex items-center gap-1.5 transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              <span>Preferences</span>
            </Link>
            <span className="text-[10px] text-slate-400">India Calling v2</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
