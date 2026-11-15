'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Settings,
  PhoneCall,
  Megaphone,
  CalendarCheck,
  CreditCard,
  Network,
  Info,
  AlertTriangle,
  CheckCircle2,
  X,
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

  // Fetch unread count periodically or on mount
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
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000); // 30s polling
    return () => clearInterval(interval);
  }, []);

  // Fetch full notifications list when dropdown opens
  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications?limit=25');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (err) {
      console.error('Failed to load notifications:', err);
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
    if (e) e.stopPropagation();
    try {
      const res = await fetch(`/api/notifications/${id}`, { method: 'PATCH' });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch (err) {
      console.error('Failed to mark read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const res = await fetch('/api/notifications', { method: 'PATCH' });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } catch (err) {
      console.error('Failed to mark all read:', err);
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
        return <Megaphone className="w-4 h-4 text-purple-600" />;
      case 'CALL':
        return <PhoneCall className="w-4 h-4 text-emerald-600" />;
      case 'APPOINTMENT':
        return <CalendarCheck className="w-4 h-4 text-teal-600" />;
      case 'BILLING':
        return <CreditCard className="w-4 h-4 text-blue-600" />;
      case 'INTEGRATION':
        return <Network className="w-4 h-4 text-amber-600" />;
      default:
        return <Info className="w-4 h-4 text-stone-600" />;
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
      {/* Bell Button */}
      <button
        onClick={handleToggle}
        className="relative p-2 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-[#FAF7F2] transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500/20 active:scale-95"
        title="Notifications"
        aria-label="View notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-[#FF6A00] rounded-full shadow-sm animate-in zoom-in-50">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Floating Center Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-[#EBE6DC] overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#EBE6DC] flex items-center justify-between bg-[#FAF7F2]/80">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-stone-900">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-semibold text-[#C2410C] bg-[#FFF2E5] border border-[#FFD8BF] rounded-full">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-[11px] font-medium text-stone-600 hover:text-stone-900 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white transition-colors"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-orange-600" />
                  <span>Mark all read</span>
                </button>
              )}
              <Link
                href="/dashboard/settings/notifications"
                onClick={() => setIsOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-white transition-colors"
                title="Notification Preferences"
              >
                <Settings className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Quick Filters */}
          <div className="px-4 py-2 border-b border-[#EBE6DC] flex items-center gap-2 text-xs bg-white">
            <button
              onClick={() => setFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                filter === 'ALL'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-[#FAF7F2]'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setFilter('UNREAD')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                filter === 'UNREAD'
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-[#FAF7F2]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Notification Items List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-[#F5EFE6]">
            {loading ? (
              <div className="p-8 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                <span>Loading notifications...</span>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-500">
                <div className="w-10 h-10 rounded-full bg-[#FAF7F2] flex items-center justify-center mx-auto mb-2 text-stone-400">
                  <Bell className="w-5 h-5 text-stone-400" />
                </div>
                <p className="font-medium text-stone-700">No notifications</p>
                <p className="text-[11px] text-stone-400 mt-0.5">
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
                    !item.isRead ? 'bg-[#FFF9F3]/60 hover:bg-[#FFF4E8]' : 'bg-white hover:bg-[#FAF7F2]'
                  }`}
                >
                  {/* Category Icon */}
                  <div className="mt-0.5 w-7 h-7 rounded-lg bg-[#FAF7F2] border border-[#EBE6DC] flex items-center justify-center shrink-0">
                    {getCategoryIcon(item.category)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="text-xs font-semibold text-stone-900 truncate">
                        {item.title}
                      </h4>
                      <span className="text-[10px] text-stone-400 shrink-0">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-600 mt-0.5 line-clamp-2">
                      {item.message}
                    </p>
                  </div>

                  {/* Read / Unread Indicator & Actions */}
                  <div className="shrink-0 flex items-center gap-1">
                    {!item.isRead ? (
                      <button
                        onClick={(e) => handleMarkAsRead(item.id, e)}
                        className="w-2.5 h-2.5 rounded-full bg-[#FF6A00] group-hover:scale-125 transition-transform"
                        title="Mark as read"
                      />
                    ) : (
                      <Check className="w-3.5 h-3.5 text-stone-300" />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-[#EBE6DC] bg-[#FAF7F2]/80 flex items-center justify-between text-xs">
            <Link
              href="/dashboard/settings/notifications"
              onClick={() => setIsOpen(false)}
              className="text-stone-600 hover:text-stone-900 font-medium flex items-center gap-1.5 transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-stone-500" />
              <span>Preferences</span>
            </Link>
            <span className="text-[10px] text-stone-400">India Calling v2</span>
          </div>
        </div>
      )}
    </div>
  );
}
