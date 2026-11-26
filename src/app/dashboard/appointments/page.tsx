'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  Plus,
  RotateCw,
  Clock,
  Video,
  User,
  Phone,
  Mail,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  ExternalLink,
  Calendar,
  Settings,
  Bot,
  PhoneCall,
  Search,
  Filter,
  Check,
  RefreshCw,
  ChevronRight,
  ShieldCheck,
  CalendarDays,
  CalendarOff,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { CalendarSkeleton, TableSkeleton } from '@/components/ui/Skeleton';
import {
  formatEventDateTime,
  formatEventDate,
  formatEventTime,
  toDatetimeLocalValue,
  parseFromDatetimeLocal,
} from '@/lib/utils/dateTime';

interface Appointment {
  id: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  timezone: string;
  duration_minutes: number;
  status: string;
  meeting_link: string | null;
  calendar_event_id: string | null;
  calendar_sync_status: string;
  cancellation_reason: string | null;
  attendee_name: string | null;
  attendee_email: string | null;
  attendee_phone: string | null;
  maskedPhone?: string;
  lead_id: string | null;
  lead_name: string | null;
  leadMaskedPhone?: string | null;
  agent_id: string | null;
  agent_name: string | null;
  call_record_id: string | null;
  call_recipient_phone?: string | null;
  call_duration_seconds?: number | null;
  appointment_type?: string | null;
  location?: string | null;
  salesperson_id?: string | null;
  salesperson_name?: string | null;
  salesperson_phone?: string | null;
}

interface CalendarConfig {
  timezone: string;
  workingDays: number[];
  sundayAvailable: boolean;
  workingHoursStart: string;
  workingHoursEnd: string;
  slotDurationMinutes: number;
  allowHolidayBooking: boolean;
  customBlockedDates: string[];
  customHolidays: Array<{ date: string; name: string }>;
  googleCalendarConnected: boolean;
  googleCalendarId?: string | null;
}

export default function AppointmentsPage() {
  const { toast } = useToast();
  const { confirm } = useConfirm();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tab & Filter states
  const [activeTab, setActiveTab] = useState<'calendar' | 'upcoming' | 'today' | 'past'>('upcoming');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [salespeople, setSalespeople] = useState<Array<{ id: string; name: string; phone_e164: string }>>([]);

  // Calendar Settings state
  const [calendarSettings, setCalendarSettings] = useState<CalendarConfig | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Create Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeePhone, setAttendeePhone] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [startTime, setStartTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [meetingType, setMeetingType] = useState<'General Appointment' | 'Site Visit'>('General Appointment');
  const [location, setLocation] = useState('');
  const [selectedSalespersonId, setSelectedSalespersonId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Reschedule Modal State
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [newStartTime, setNewStartTime] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // Cancel Modal State
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Google Calendar Sync state
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      setError(null);

      let url = `/api/appointments?filter=${activeTab}&limit=50`;
      if (statusFilter) url += `&status=${encodeURIComponent(statusFilter)}`;
      if (startDateFilter) url += `&startDate=${encodeURIComponent(startDateFilter)}`;
      if (endDateFilter) url += `&endDate=${encodeURIComponent(endDateFilter)}`;
      if (searchQuery.trim()) url += `&search=${encodeURIComponent(searchQuery.trim())}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load appointments');
      const data = await res.json();
      setAppointments(data.appointments || []);
      setTotalCount(data.total || 0);
    } catch (err: any) {
      setError(err.message || 'Error loading appointments');
    } finally {
      setLoading(false);
    }
  };

  const fetchCalendarSettings = async () => {
    try {
      const res = await fetch('/api/appointments/settings');
      if (res.ok) {
        const data = await res.json();
        setCalendarSettings(data.settings);
      }
    } catch (err) {
      console.error('Failed to load calendar settings:', err);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [activeTab, statusFilter, startDateFilter, endDateFilter]);

  useEffect(() => {
    fetchCalendarSettings();
    fetch('/api/salespeople?active=true')
      .then((r) => (r.ok ? r.json() : { salespeople: [] }))
      .then((d) => setSalespeople(d.salespeople || []))
      .catch(() => {});
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchAppointments();
  };

  const resetCreateForm = () => {
    setTitle('');
    setAttendeeName('');
    setAttendeePhone('');
    setAttendeeEmail('');
    setStartTime('');
    setDurationMinutes(30);
    setMeetingType('General Appointment');
    setLocation('');
    setSelectedSalespersonId('');
    setNotes('');
    setCreateError(null);
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !startTime || !attendeeName || !attendeePhone) {
      setCreateError('Title, attendee name, phone, and start time are required.');
      return;
    }

    if (meetingType === 'Site Visit' && !location.trim()) {
      setCreateError('Location / Address is mandatory for Site Visit appointments.');
      return;
    }

    try {
      setSaving(true);
      setCreateError(null);

      const targetTimezone = calendarSettings?.timezone || 'Asia/Kolkata';
      const parsedUtc = parseFromDatetimeLocal(startTime, targetTimezone);
      const startUtc = parsedUtc || new Date(startTime).toISOString();
      const startDate = new Date(startUtc);
      const endUtc = new Date(startDate.getTime() + durationMinutes * 60 * 1000).toISOString();

      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          appointmentType: meetingType === 'Site Visit' ? 'SITE_VISIT' : 'GENERAL',
          location: meetingType === 'Site Visit' ? location.trim() : undefined,
          salespersonId: selectedSalespersonId || undefined,
          description: notes ? notes.trim() : undefined,
          attendeeName,
          attendeePhone,
          attendeeEmail,
          startTime: startUtc,
          endTime: endUtc,
          durationMinutes,
          timezone: calendarSettings?.timezone || 'Asia/Kolkata',
          status: 'CONFIRMED',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || 'Failed to schedule appointment');
      }

      toast.success(`${meetingType} confirmed successfully!`);
      setCreateModalOpen(false);
      resetCreateForm();
      fetchAppointments();
    } catch (err: any) {
      setCreateError(err.message || 'Error scheduling');
      toast.error(err.message || 'Error scheduling');
    } finally {
      setSaving(false);
    }
  };

  const openRescheduleModal = (appt: Appointment) => {
    setSelectedAppt(appt);
    setRescheduleReason('');
    setRescheduleError(null);
    // Convert existing start time to datetime-local format in target timezone
    if (appt.start_time) {
      const localIso = toDatetimeLocalValue(appt.start_time, calendarSettings?.timezone || 'Asia/Kolkata');
      setNewStartTime(localIso);
    }
    setRescheduleModalOpen(true);
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppt || !newStartTime) return;

    try {
      setRescheduling(true);
      setRescheduleError(null);

      const targetTimezone = calendarSettings?.timezone || 'Asia/Kolkata';
      const parsedNewStart = parseFromDatetimeLocal(newStartTime, targetTimezone);
      const startUtc = parsedNewStart || new Date(newStartTime).toISOString();

      const res = await fetch(`/api/appointments/${selectedAppt.id}/reschedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newStartTime: startUtc,
          reason: rescheduleReason.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reschedule');
      }

      toast.success('Appointment rescheduled successfully');
      setRescheduleModalOpen(false);
      fetchAppointments();
    } catch (err: any) {
      setRescheduleError(err.message || 'Error rescheduling');
      toast.error(err.message || 'Error rescheduling');
    } finally {
      setRescheduling(false);
    }
  };

  const openCancelModal = (appt: Appointment) => {
    setSelectedAppt(appt);
    setCancelReason('');
    setCancelModalOpen(true);
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppt) return;

    try {
      setCancelling(true);
      const res = await fetch(`/api/appointments/${selectedAppt.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason.trim() || undefined }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to cancel');
      }

      toast.success('Appointment cancelled successfully');
      setCancelModalOpen(false);
      fetchAppointments();
    } catch (err: any) {
      toast.error(err.message || 'Error cancelling appointment');
    } finally {
      setCancelling(false);
    }
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    try {
      const res = await fetch('/api/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus }),
      });
      if (res.ok) {
        toast.success(`Marked as ${newStatus}`);
        fetchAppointments();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to update status');
      }
    } catch (err: any) {
      toast.error('Failed to update status');
    }
  };

  const handleGoogleCalendarSync = async (id: string) => {
    try {
      setSyncingId(id);
      const res = await fetch(`/api/appointments/${id}/sync`, { method: 'POST' });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'Google Calendar sync failed');
        return;
      }

      toast.success('Synced with Google Calendar');
      fetchAppointments();
    } catch (err: any) {
      toast.error(err.message || 'Sync error');
    } finally {
      setSyncingId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calendarSettings) return;

    try {
      setSavingSettings(true);
      const res = await fetch('/api/appointments/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(calendarSettings),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save settings');
      }

      toast.success('Business calendar settings updated');
      setSettingsModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'CONFIRMED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-500" /> CONFIRMED
          </span>
        );
      case 'PENDING_CONFIRMATION':
      case 'TENTATIVE':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600" /> {status === 'PENDING_CONFIRMATION' ? 'PENDING CONFIRMATION' : 'TENTATIVE'}
          </span>
        );
      case 'REQUESTED':
      case 'SCHEDULED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="w-3 h-3 text-blue-500" /> {status}
          </span>
        );
      case 'RESCHEDULED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            <RotateCw className="w-3 h-3 text-amber-500" /> RESCHEDULED
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200">
            <Check className="w-3 h-3 text-neutral-600" /> COMPLETED
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3 h-3 text-rose-500" /> CANCELLED
          </span>
        );
      case 'NO_SHOW':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
            <CalendarOff className="w-3 h-3 text-purple-500" /> NO SHOW
          </span>
        );
      default:
        return (
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 flex items-center gap-2.5">
            <CalendarCheck className="w-6 h-6 text-teal-600" />
            Appointments &amp; Business Calendar
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Confirmed consultation slots booked autonomously by AI voice agents or manually scheduled with conflict prevention.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setSettingsModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#F4F5F7] text-neutral-700 border border-[#E5E7EB] flex items-center gap-2 transition-all shadow-sm"
          >
            <Settings className="w-3.5 h-3.5 text-neutral-500" />
            Calendar Rules
          </button>
          <button
            onClick={fetchAppointments}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#F4F5F7] text-neutral-700 border border-[#E5E7EB] flex items-center gap-2 transition-all shadow-sm"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6A00]' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm flex items-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4" />
            Book Slot
          </button>
        </div>
      </div>

      {/* Navigation Tabs (Calendar View / Upcoming Appointments / Today's Appointments / Past Appointments) */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 bg-[#F4F5F7] p-1 rounded-2xl border border-[#E5E7EB]">
          {[
            { id: 'calendar', label: 'Calendar View' },
            { id: 'upcoming', label: 'Upcoming Appointments' },
            { id: 'today', label: "Today's Appointments" },
            { id: 'past', label: 'Past Appointments' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all ${
                activeTab === tab.id
                  ? 'bg-white text-neutral-900 shadow-sm border border-[#E5E7EB]'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Google Calendar Connection Status Badge */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-neutral-400">Google Calendar:</span>
          {calendarSettings?.googleCalendarConnected ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" /> Connected
            </span>
          ) : (
            <Link
              href="/dashboard/settings/integrations"
              className="inline-flex items-center gap-1.5 font-medium text-neutral-500 bg-neutral-100 hover:bg-neutral-200 px-2.5 py-1 rounded-lg border border-neutral-200 transition-colors"
            >
              <span>Not Configured</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#E5E7EB] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-neutral-400" />
            <input
              type="text"
              placeholder="Search attendee, phone (+91), title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-[#FF6A00]"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 text-xs font-semibold rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-700 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PENDING_CONFIRMATION">Pending Confirmation</option>
            <option value="TENTATIVE">Tentative</option>
            <option value="REQUESTED">Requested</option>
            <option value="RESCHEDULED">Rescheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="NO_SHOW">No Show</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <input
            type="date"
            value={startDateFilter}
            onChange={(e) => setStartDateFilter(e.target.value)}
            className="px-2 py-1 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-700"
            title="Start date filter"
          />
          <span className="text-neutral-400">to</span>
          <input
            type="date"
            value={endDateFilter}
            onChange={(e) => setEndDateFilter(e.target.value)}
            className="px-2 py-1 rounded-lg bg-[#F4F5F7] border border-[#E5E7EB] text-neutral-700"
            title="End date filter"
          />

          {(searchQuery || statusFilter || startDateFilter || endDateFilter) && (
            <button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('');
                setStartDateFilter('');
                setEndDateFilter('');
              }}
              className="text-[#FF6A00] hover:underline text-[11px] ml-2 font-medium"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Appointment Grid / Calendar View */}
      {loading ? (
        activeTab === 'calendar' ? <CalendarSkeleton /> : <TableSkeleton rows={6} cols={6} />
      ) : activeTab === 'calendar' ? (
        <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
            <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#FF6A00]" />
              <span>Calendar Overview (Asia/Kolkata IST)</span>
            </h3>
            <span className="text-xs text-neutral-500 font-medium">
              {appointments.length} Total Bookings
            </span>
          </div>

          <div className="space-y-4">
            {/* Group appointments by date */}
            {(() => {
              const grouped: Record<string, Appointment[]> = {};
              appointments.forEach((apt) => {
                const dateKey = new Date(apt.start_time).toLocaleDateString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  weekday: 'short',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                });
                if (!grouped[dateKey]) grouped[dateKey] = [];
                grouped[dateKey].push(apt);
              });

              const keys = Object.keys(grouped);
              if (keys.length === 0) {
                return (
                  <div className="py-12 text-center text-xs text-neutral-400 italic">
                    No appointments scheduled on the calendar yet.
                  </div>
                );
              }

              return keys.map((dateStr) => (
                <div key={dateStr} className="space-y-2">
                  <div className="text-xs font-bold text-neutral-800 bg-[#F4F5F7] px-3 py-1.5 rounded-xl border border-[#E5E7EB]">
                    📅 {dateStr} ({grouped[dateStr].length} appointment{grouped[dateStr].length > 1 ? 's' : ''})
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-2">
                    {grouped[dateStr].map((apt) => (
                      <div key={apt.id} className="p-3.5 rounded-xl border border-neutral-200 bg-white space-y-2 shadow-2xs">
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-bold text-xs text-neutral-900">{apt.title}</span>
                            <div className="text-[11px] font-mono text-teal-700 mt-0.5">
                              {new Date(apt.start_time).toLocaleTimeString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                                hour: '2-digit',
                                minute: '2-digit',
                              })} IST ({apt.duration_minutes || 30} mins)
                            </div>
                          </div>
                          {getStatusBadge(apt.status)}
                        </div>
                        <div className="text-xs text-neutral-600">
                          Attendee: <strong>{apt.attendee_name}</strong> ({apt.maskedPhone || apt.attendee_phone})
                        </div>
                        {apt.appointment_type === 'SITE_VISIT' && apt.location && (
                          <div className="text-[11px] text-orange-800 bg-orange-50 px-2 py-0.5 rounded border border-orange-200 flex items-center gap-1">
                            <span>📍</span>
                            <span>{apt.location}</span>
                          </div>
                        )}
                        {apt.salesperson_name && (
                          <div className="text-[11px] text-neutral-600 font-medium">
                            Rep: {apt.salesperson_name}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>
      ) : appointments.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#E5E7EB] rounded-3xl bg-white shadow-sm">
          <CalendarCheck className="w-12 h-12 text-neutral-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-neutral-800">
            No {activeTab} appointments found
          </h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto mt-1 mb-5">
            When voice agents qualify prospects and confirm dates, scheduled slots appear here.
          </p>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow"
          >
            Book Slot Manually
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {appointments.map((apt) => (
            <div
              key={apt.id}
              className="p-5 rounded-2xl border border-[#E5E7EB] bg-white space-y-4 hover:border-orange-200 hover:shadow-md transition-all duration-200 shadow-sm relative flex flex-col justify-between"
            >
              <div>
                {/* Card Header: Title & Status */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-neutral-900 text-base leading-snug">{apt.title}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                        apt.appointment_type === 'SITE_VISIT'
                          ? 'bg-orange-100 text-orange-900 border border-orange-200'
                          : 'bg-blue-100 text-blue-900 border border-blue-200'
                      }`}>
                        {apt.appointment_type === 'SITE_VISIT' ? '📍 Site Visit' : '📅 General Appointment'}
                      </span>
                    </div>
                    <div className="text-xs text-neutral-500 flex items-center gap-2 mt-1 font-mono">
                      <Clock className="w-3.5 h-3.5 text-teal-600" />
                      <span>{new Date(apt.start_time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600">
                        {apt.duration_minutes || 30} mins
                      </span>
                    </div>
                    {apt.location && (
                      <div className="text-xs text-neutral-700 flex items-center gap-1 mt-1 font-medium">
                        <span className="text-[#FF6A00]">📍</span>
                        <span>{apt.location}</span>
                      </div>
                    )}
                  </div>
                  <div>{getStatusBadge(apt.status)}</div>
                </div>

                {/* Attendee Details Card */}
                <div className="mt-3 p-3 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-1.5 text-xs text-neutral-700">
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-neutral-400" />
                    <span className="font-semibold text-neutral-900">
                      {apt.attendee_name || apt.lead_name || 'Prospect Attendee'}
                    </span>
                    {apt.lead_id && (
                      <Link
                        href={`/dashboard/leads/${apt.lead_id}`}
                        className="text-[10px] text-[#FF6A00] hover:underline font-bold ml-auto"
                      >
                        View Lead &rarr;
                      </Link>
                    )}
                  </div>
                  {apt.maskedPhone && (
                    <div className="flex items-center gap-2 text-neutral-600 font-mono text-[11px]">
                      <Phone className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{apt.maskedPhone}</span>
                    </div>
                  )}
                  {apt.attendee_email && (
                    <div className="flex items-center gap-2 text-neutral-500 text-[11px]">
                      <Mail className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{apt.attendee_email}</span>
                    </div>
                  )}
                  {apt.salesperson_name && (
                    <div className="flex items-center gap-2 text-neutral-700 font-medium text-[11px] pt-1.5 border-t border-neutral-200/60">
                      <User className="w-3.5 h-3.5 text-[#FF6A00]" />
                      <span>Assigned Salesperson: <strong>{apt.salesperson_name}</strong> {apt.salesperson_phone ? `(${apt.salesperson_phone})` : ''}</span>
                    </div>
                  )}
                </div>

                {/* Association Badges (Agent / Call Record) */}
                <div className="flex flex-wrap items-center gap-2 mt-3 text-[11px]">
                  {apt.agent_name && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 border border-neutral-200">
                      <Bot className="w-3 h-3 text-[#FF6A00]" />
                      Booked by: <strong>{apt.agent_name}</strong>
                    </span>
                  )}
                  {apt.call_record_id && (
                    <Link
                      href={`/dashboard/calls`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 border border-neutral-200 hover:bg-neutral-200"
                    >
                      <PhoneCall className="w-3 h-3 text-emerald-600" />
                      Associated Call Record
                    </Link>
                  )}
                  {apt.calendar_sync_status === 'SYNCED' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <Check className="w-3 h-3 text-emerald-500" /> GCal Synced
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-50 text-neutral-400 border border-neutral-200">
                      GCal: Not Synced
                    </span>
                  )}
                </div>

                {/* Description or Cancellation Reason */}
                {apt.cancellation_reason && (
                  <p className="mt-2 text-xs text-rose-600 bg-rose-50 p-2 rounded-lg border border-rose-200">
                    <strong>Cancellation Reason:</strong> {apt.cancellation_reason}
                  </p>
                )}
                {apt.description && !apt.cancellation_reason && (
                  <p className="mt-2 text-xs text-neutral-500 line-clamp-2">
                    {apt.description}
                  </p>
                )}
              </div>

              {/* Bottom Actions Bar */}
              <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs mt-3">
                {apt.meeting_link ? (
                  <a
                    href={apt.meeting_link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-teal-600 font-semibold hover:underline flex items-center gap-1"
                  >
                    <Video className="w-3.5 h-3.5" />
                    Join Video Slot
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-neutral-400 font-medium">Telephony Consultation</span>
                )}

                <div className="flex items-center gap-2">
                  {/* Reschedule Button */}
                  {apt.status !== 'CANCELLED' && apt.status !== 'COMPLETED' && (
                    <button
                      onClick={() => openRescheduleModal(apt)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] hover:bg-neutral-50 text-neutral-700 text-[11px] font-semibold transition-colors"
                    >
                      Reschedule
                    </button>
                  )}

                  {/* Cancel Button */}
                  {apt.status !== 'CANCELLED' && apt.status !== 'COMPLETED' && (
                    <button
                      onClick={() => openCancelModal(apt)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-semibold border border-rose-200 transition-colors"
                    >
                      Cancel
                    </button>
                  )}

                  {/* Complete Action */}
                  {apt.status === 'CONFIRMED' && (
                    <button
                      onClick={() => handleStatusChange(apt.id, 'COMPLETED')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-semibold border border-emerald-200 transition-colors"
                      title="Mark consultation completed"
                    >
                      Mark Done
                    </button>
                  )}

                  {/* Sync GCal Button */}
                  {calendarSettings?.googleCalendarConnected && apt.calendar_sync_status !== 'SYNCED' && (
                    <button
                      onClick={() => handleGoogleCalendarSync(apt.id)}
                      disabled={syncingId === apt.id}
                      className="p-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
                      title="Sync with Google Calendar"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingId === apt.id ? 'animate-spin text-[#FF6A00]' : ''}`} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL 1: Book Slot Manually */}
      {createModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl max-w-lg w-full p-6 shadow-2xl relative animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setCreateModalOpen(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-neutral-900 text-lg mb-1">Book Consultation Slot</h3>
            <p className="text-xs text-neutral-500 mb-4">
              Schedule a customer appointment with automatic working hours and holiday validation.
            </p>

            <form onSubmit={handleCreateAppointment} className="space-y-4 text-xs">
              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{createError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Appointment Type *</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['General Appointment', 'Site Visit'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setMeetingType(type)}
                      className={`p-2.5 rounded-xl text-center border font-bold transition-all ${
                        meetingType === type
                          ? 'border-[#FF6A00] bg-orange-50 text-[#FF6A00]'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      {type === 'Site Visit' ? '📍 Site Visit' : '📅 General Appointment'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Topic / Title *</label>
                <input
                  type="text"
                  required
                  placeholder={meetingType === 'Site Visit' ? 'e.g. 3BHK Luxury Villa Inspection' : 'e.g. Portfolio Consultation'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              {meetingType === 'Site Visit' && (
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">
                    Site Visit Location / Address *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sector 62, Noida, Tower B, Flat 402"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Assign Salesperson</label>
                <select
                  value={selectedSalespersonId}
                  onChange={(e) => setSelectedSalespersonId(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                >
                  <option value="">-- No specific salesperson (Unassigned) --</option>
                  {salespeople.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} ({sp.phone_e164})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Attendee Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={attendeeName}
                    onChange={(e) => setAttendeeName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Phone Number (+91) *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+919876543210"
                    value={attendeePhone}
                    onChange={(e) => setAttendeePhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Email Address (Optional)</label>
                <input
                  type="email"
                  placeholder="rahul@example.com"
                  value={attendeeEmail}
                  onChange={(e) => setAttendeeEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Date &amp; Start Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                  />
                  <span className="text-[10px] text-neutral-400 mt-1 block">
                    Working Hours: {calendarSettings?.workingHoursStart || '09:30'} - {calendarSettings?.workingHoursEnd || '18:30'} IST
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-neutral-700 mb-1">Duration</label>
                  <select
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                  >
                    <option value={15}>15 Minutes</option>
                    <option value={30}>30 Minutes (Standard)</option>
                    <option value={45}>45 Minutes</option>
                    <option value={60}>60 Minutes</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Notes / Special Instructions</label>
                <textarea
                  rows={2}
                  placeholder="Location landmark, budget preferences, or meeting notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm flex items-center gap-2"
                >
                  {saving ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Reschedule Appointment */}
      {rescheduleModalOpen && selectedAppt && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setRescheduleModalOpen(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-neutral-900 text-base mb-1">Reschedule Consultation</h3>
            <p className="text-xs text-neutral-500 mb-4">
              Select a new open slot for &ldquo;{selectedAppt.title}&rdquo;
            </p>

            <form onSubmit={handleRescheduleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">New Start Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={newStartTime}
                  onChange={(e) => setNewStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Reason for Rescheduling</label>
                <input
                  type="text"
                  placeholder="e.g. Customer requested evening slot"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              {rescheduleError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs">
                  {rescheduleError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={rescheduling}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm flex items-center gap-2"
                >
                  {rescheduling ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : 'Confirm New Slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Cancel Appointment */}
      {cancelModalOpen && selectedAppt && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setCancelModalOpen(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-rose-700 text-base mb-1 flex items-center gap-2">
              <XCircle className="w-5 h-5 text-rose-600" /> Cancel Consultation Slot
            </h3>
            <p className="text-xs text-neutral-500 mb-4">
              Are you sure you want to cancel &ldquo;{selectedAppt.title}&rdquo;?
            </p>

            <form onSubmit={handleCancelSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Reason for Cancellation</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Lead purchased another property / Not interested"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E5E7EB] text-neutral-900 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                >
                  Keep Appointment
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-sm flex items-center gap-2"
                >
                  {cancelling ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : 'Yes, Cancel Slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Calendar Rules & Business Hours */}
      {settingsModalOpen && calendarSettings && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E7EB] rounded-3xl max-w-lg w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSettingsModalOpen(false)}
              className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-neutral-900 text-lg mb-1 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-teal-600" />
              Business Calendar Configuration
            </h3>
            <p className="text-xs text-neutral-500 mb-4">
              Configure standard operating hours, non-working days, and gazetted holiday policies.
            </p>

            <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
              {/* Working Hours */}
              <div className="p-4 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-3">
                <h4 className="font-bold text-neutral-800">Daily Operating Hours (IST)</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-neutral-500 mb-1">Start Time (HH:MM)</label>
                    <input
                      type="text"
                      value={calendarSettings.workingHoursStart}
                      onChange={(e) =>
                        setCalendarSettings({ ...calendarSettings, workingHoursStart: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-neutral-200 bg-white"
                      placeholder="09:30"
                    />
                  </div>
                  <div>
                    <label className="block text-neutral-500 mb-1">End Time (HH:MM)</label>
                    <input
                      type="text"
                      value={calendarSettings.workingHoursEnd}
                      onChange={(e) =>
                        setCalendarSettings({ ...calendarSettings, workingHoursEnd: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-lg border border-neutral-200 bg-white"
                      placeholder="18:30"
                    />
                  </div>
                </div>
              </div>

              {/* Working Days */}
              <div className="p-4 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-3">
                <h4 className="font-bold text-neutral-800">Working Days of the Week</h4>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 1, name: 'Mon' },
                    { id: 2, name: 'Tue' },
                    { id: 3, name: 'Wed' },
                    { id: 4, name: 'Thu' },
                    { id: 5, name: 'Fri' },
                    { id: 6, name: 'Sat' },
                    { id: 0, name: 'Sun' },
                  ].map((day) => {
                    const isChecked = calendarSettings.workingDays.includes(day.id);
                    return (
                      <label
                        key={day.id}
                        className={`flex items-center justify-center p-2 rounded-lg border text-center cursor-pointer transition-colors ${
                          isChecked ? 'bg-teal-50 border-teal-300 text-teal-800 font-bold' : 'bg-white border-neutral-200 text-neutral-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={isChecked}
                          onChange={(e) => {
                            let nextDays = [...calendarSettings.workingDays];
                            if (e.target.checked) {
                              nextDays.push(day.id);
                            } else {
                              nextDays = nextDays.filter((d) => d !== day.id);
                            }
                            setCalendarSettings({
                              ...calendarSettings,
                              workingDays: nextDays,
                              sundayAvailable: nextDays.includes(0),
                            });
                          }}
                        />
                        <span>{day.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Holiday Policy */}
              <div className="p-4 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] space-y-2">
                <h4 className="font-bold text-neutral-800">Public Holidays &amp; Non-Working Days</h4>
                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={calendarSettings.allowHolidayBooking}
                    onChange={(e) =>
                      setCalendarSettings({ ...calendarSettings, allowHolidayBooking: e.target.checked })
                    }
                    className="rounded text-[#FF6A00] focus:ring-[#FF6A00]"
                  />
                  <span className="text-neutral-700">Allow slot bookings on Indian Gazetted National Holidays</span>
                </label>
                <p className="text-[11px] text-neutral-400">
                  By default, bookings are prevented on Republic Day, Holi, Independence Day, Gandhi Jayanti, Diwali, Christmas, etc.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setSettingsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm flex items-center gap-2"
                >
                  {savingSettings ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : 'Save Calendar Rules'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
