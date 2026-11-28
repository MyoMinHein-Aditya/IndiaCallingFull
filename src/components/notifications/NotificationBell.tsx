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
  RotateCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';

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

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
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
    let interval: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (interval) clearInterval(interval);
      fetchUnreadCount();
      interval = setInterval(() => {
        if (typeof document !== 'undefined' && !document.hidden) {
          fetchUnreadCount();
        }
      }, 60000);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (interval) {
          clearInterval(interval);
          interval = null;
        }
      } else {
        startPolling();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    const timeout = setTimeout(startPolling, 1500);
    return () => {
      clearTimeout(timeout);
      if (interval) clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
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

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      const res = await fetch(`/api/notifications/${id}`, { method: 'PATCH' });
      if (!res.ok) {
        await fetch(`/api/notifications/${id}/read`, { method: 'POST' });
      }
    } catch {
      // ignore
    }
  };

  const handleMarkAllAsRead = async (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);

    try {
      const res = await fetch('/api/notifications', { method: 'PATCH' });
      if (!res.ok) {
        await fetch('/api/notifications/mark-all-read', { method: 'POST' });
      }
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.isRead) {
      handleMarkAsRead(item.id);
    }
    if (item.link) {
      setIsOpen(false);
      router.push(item.link);
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'CAMPAIGN':
        return <Megaphone className="w-4 h-4 text-[#EA580C]" />;
      case 'CALL':
        return <PhoneCall className="w-4 h-4 text-[#16A34A]" />;
      case 'APPOINTMENT':
        return <CalendarCheck className="w-4 h-4 text-[#2563EB]" />;
      case 'BILLING':
        return <CreditCard className="w-4 h-4 text-[#D97706]" />;
      case 'INTEGRATION':
        return <Network className="w-4 h-4 text-[#2563EB]" />;
      default:
        return <Info className="w-4 h-4 text-[#71717A]" />;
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
      {/* Bell Trigger */}
      <button
        type="button"
        onClick={handleToggle}
        className="w-8 h-8 rounded-[10px] bg-white hover:bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center text-[#71717A] hover:text-[#18181B] transition-colors relative cursor-pointer"
        title="Notifications"
        aria-label="View notifications"
        aria-expanded={isOpen}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[16px] h-[16px] px-1 text-[9px] font-semibold text-white bg-[#EA580C] rounded-full">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-[0_16px_40px_rgba(24,24,27,0.14)] border border-[#E4E4E7] overflow-hidden z-50 text-[#18181B]">
            {/* Header */}
            <div className="px-4 py-3 border-b border-[#E4E4E7] flex items-center justify-between bg-[#FAFAFA]">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold text-[#18181B]">Notifications</h3>
                {unreadCount > 0 && (
                  <Badge variant="orange" size="sm">
                    {unreadCount} unread
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleMarkAllAsRead(e);
                    }}
                    className="text-[11px] font-medium text-[#71717A] hover:text-[#18181B] flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                    title="Mark all as read"
                  >
                    <CheckCheck className="w-3.5 h-3.5 text-[#EA580C]" />
                    <span>Mark all read</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    fetchNotifications();
                  }}
                  disabled={loading}
                  className="p-1.5 text-[#71717A] hover:text-[#18181B] rounded-lg hover:bg-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
                  title="Refresh notifications"
                  aria-label="Refresh notifications"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <Link
                  href="/dashboard/settings/notifications"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 text-[#71717A] hover:text-[#18181B] rounded-lg hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                  title="Notification Preferences"
                >
                  <Settings className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Quick Filters */}
            <div className="px-4 py-2 border-b border-[#E4E4E7] flex items-center gap-2 text-xs bg-white">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFilter('ALL');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  filter === 'ALL'
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5]'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFilter('UNREAD');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  filter === 'UNREAD'
                    ? 'bg-[#18181B] text-white'
                    : 'text-[#71717A] hover:text-[#18181B] hover:bg-[#F4F4F5]'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {/* Notification Items List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-[#E4E4E7] bg-white">
              {loading && notifications.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#71717A] flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-[#EA580C] border-t-transparent rounded-full animate-spin" />
                  <span>Loading notifications...</span>
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#71717A]">
                  <div className="w-10 h-10 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center mx-auto mb-2.5 text-[#71717A]">
                    <Bell className="w-5 h-5" />
                  </div>
                  <p className="font-semibold text-[#18181B]">No notifications</p>
                  <p className="text-[11px] text-[#71717A] mt-0.5">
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
                    className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                      !item.isRead
                        ? 'bg-[#FFF7ED]/70 hover:bg-[#FFF7ED]'
                        : 'bg-white hover:bg-[#F4F4F5]/60'
                    }`}
                  >
                    <div className="mt-0.5 w-8 h-8 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] flex items-center justify-center shrink-0">
                      {getCategoryIcon(item.category)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-[#18181B] truncate">
                          {item.title}
                        </h4>
                        <span className="text-[10px] text-[#71717A] shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#71717A] mt-0.5 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center pt-0.5">
                      {!item.isRead ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleMarkAsRead(item.id, e);
                          }}
                          className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[#FED7AA]/40 transition-colors cursor-pointer"
                          title="Mark as read"
                          aria-label="Mark as read"
                        >
                          <span className="block w-2 h-2 rounded-full bg-[#EA580C]" />
                        </button>
                      ) : (
                        <span
                          className="w-6 h-6 flex items-center justify-center text-[#A1A1AA]"
                          title="Read"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2.5 border-t border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-between text-xs">
              <Link
                href="/dashboard/settings/notifications"
                onClick={() => setIsOpen(false)}
                className="text-[#71717A] hover:text-[#18181B] font-medium flex items-center gap-1.5 transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Preferences</span>
              </Link>
              <span className="text-[10px] text-[#71717A] font-medium">IndiaCalling.ai</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default NotificationBell;
