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
  ExternalLink,
  Calendar,
  Settings,
  Bot,
  PhoneCall,
  Search,
  Check,
  RefreshCw,
  ChevronRight,
  ShieldCheck,
  CalendarOff,
  MapPin,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FormField,
  IndiaPhoneInput,
  Input,
  Modal,
  ModalFooter,
  PageHeader,
  Select,
  Tabs,
  Textarea,
  CalendarSkeleton,
  TableSkeleton,
  useToast,
} from '@/components/ui';
import {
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
  const [salespeople, setSalespeople] = useState<
    Array<{ id: string; name: string; phone_e164: string }>
  >([]);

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
  const [meetingType, setMeetingType] = useState<'General Appointment' | 'Site Visit'>(
    'General Appointment'
  );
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
  const [calendarNotConnected, setCalendarNotConnected] = useState(false);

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
      const endUtc = new Date(
        startDate.getTime() + durationMinutes * 60 * 1000
      ).toISOString();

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

      toast.success(`${meetingType} booked`);
      setCreateModalOpen(false);
      resetCreateForm();
      fetchAppointments();
    } catch (err: any) {
      setCreateError(err.message || 'Error scheduling');
      toast.error(err.message || 'The appointment could not be booked');
    } finally {
      setSaving(false);
    }
  };

  const openRescheduleModal = (appt: Appointment) => {
    setSelectedAppt(appt);
    setRescheduleReason('');
    setRescheduleError(null);
    if (appt.start_time) {
      const localIso = toDatetimeLocalValue(
        appt.start_time,
        calendarSettings?.timezone || 'Asia/Kolkata'
      );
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

      toast.success('Appointment rescheduled');
      setRescheduleModalOpen(false);
      fetchAppointments();
    } catch (err: any) {
      setRescheduleError(err.message || 'Error rescheduling');
      toast.error(err.message || 'The appointment could not be rescheduled');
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

      toast.success('Appointment cancelled');
      setCancelModalOpen(false);
      fetchAppointments();
    } catch (err: any) {
      toast.error(err.message || 'The appointment could not be cancelled');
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
        toast.success(`Marked as ${String(newStatus).toLowerCase().replace(/_/g, ' ')}`);
        fetchAppointments();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to update status');
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleGoogleCalendarSync = async (id: string) => {
    try {
      setSyncingId(id);
      const res = await fetch(`/api/appointments/${id}/sync`, { method: 'POST' });
      const data = await res.json();

      if (res.status === 501 || data.code === 'NOT_CONNECTED' || data.error === 'NOT_CONNECTED') {
        setCalendarNotConnected(true);
        toast.error('Google Calendar is not connected. Connect it in Settings, then sync again.');
        return;
      }
      if (!res.ok) {
        toast.error(data.message || data.error || 'Google Calendar sync failed');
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

      toast.success('Calendar rules saved');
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
          <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" />}>
            Confirmed
          </Badge>
        );
      case 'PENDING_CONFIRMATION':
      case 'TENTATIVE':
        return (
          <Badge variant="warning" icon={<Clock className="w-3 h-3" />}>
            {status === 'PENDING_CONFIRMATION' ? 'Pending confirmation' : 'Tentative'}
          </Badge>
        );
      case 'REQUESTED':
      case 'SCHEDULED':
        return (
          <Badge variant="info" icon={<Clock className="w-3 h-3" />}>
            {status.charAt(0) + status.slice(1).toLowerCase()}
          </Badge>
        );
      case 'RESCHEDULED':
        return (
          <Badge variant="warning" icon={<RotateCw className="w-3 h-3" />}>
            Rescheduled
          </Badge>
        );
      case 'COMPLETED':
        return (
          <Badge variant="neutral" icon={<Check className="w-3 h-3" />}>
            Completed
          </Badge>
        );
      case 'CANCELLED':
        return (
          <Badge variant="error" icon={<XCircle className="w-3 h-3" />}>
            Cancelled
          </Badge>
        );
      case 'NO_SHOW':
        return (
          <Badge variant="neutral" icon={<CalendarOff className="w-3 h-3" />}>
            No show
          </Badge>
        );
      default:
        return <Badge variant="neutral">{String(status || "").charAt(0) + String(status || "").slice(1).toLowerCase().replace(/_/g, " ")}</Badge>;
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Appointments"
        subtitle="Consultations and site visits booked by your agents on calls, or added by your team. Overlapping slots are prevented."
        badge={
          totalCount > 0 ? (
            <span className="text-sm text-[#6E6556] tabular-nums">{totalCount} total</span>
          ) : undefined
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSettingsModalOpen(true)}
              leftIcon={<Settings className="w-3.5 h-3.5" />}
            >
              Calendar rules
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchAppointments}
              disabled={loading}
              leftIcon={
                <RotateCw
                  className={`w-3.5 h-3.5 ${
                    loading ? 'motion-safe:animate-spin' : ''
                  }`}
                />
              }
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateModalOpen(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Book appointment
            </Button>
          </>
        }
      />

      {/* Tabs & Google Calendar Status */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="w-full sm:w-auto">
          <Tabs
            variant="pills"
            value={activeTab}
            onChange={(id) => setActiveTab(id as any)}
            items={[
              { id: 'calendar', label: 'Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'today', label: 'Today' },
              { id: 'past', label: 'Past' },
            ]}
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#6E6556]">Google Calendar:</span>
          {calendarSettings?.googleCalendarConnected && !calendarNotConnected ? (
            <Badge variant="success" icon={<ShieldCheck className="w-3 h-3" />}>
              Connected
            </Badge>
          ) : (
            <Link href="/dashboard/settings/integrations">
              <Badge variant="neutral" className="hover:bg-[#E6DFD1] transition-colors cursor-pointer">
                Not connected
                <ChevronRight className="w-3 h-3 inline ml-0.5" />
              </Badge>
            </Link>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <Card padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-2 flex-1 max-w-md"
        >
          <div className="flex-1">
            <Input
              type="text"
              placeholder="Search attendee, phone (+91), title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<Search className="w-3.5 h-3.5" />}
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="w-44">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING_CONFIRMATION">Pending confirmation</option>
              <option value="TENTATIVE">Tentative</option>
              <option value="REQUESTED">Requested</option>
              <option value="RESCHEDULED">Rescheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="NO_SHOW">No show</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>

          <Input
            type="date"
            value={startDateFilter}
            onChange={(e) => setStartDateFilter(e.target.value)}
            className="w-36"
            title="Start date filter"
          />
          <span className="text-[#6E6556]">to</span>
          <Input
            type="date"
            value={endDateFilter}
            onChange={(e) => setEndDateFilter(e.target.value)}
            className="w-36"
            title="End date filter"
          />

          {(searchQuery || statusFilter || startDateFilter || endDateFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('');
                setStartDateFilter('');
                setEndDateFilter('');
              }}
              className="text-[#E65C00]"
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      {error && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      {/* Calendar / List Content */}
      {loading ? (
        activeTab === 'calendar' ? (
          <CalendarSkeleton />
        ) : (
          <TableSkeleton rows={6} cols={6} />
        )
      ) : activeTab === 'calendar' ? (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E6DFD1]">
            <h3 className="text-sm font-semibold text-[#17150F] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#E65C00]" />
              <span>Calendar, India Standard Time</span>
            </h3>
            <span className="text-xs text-[#6E6556] font-medium">
              {appointments.length} Total Bookings
            </span>
          </div>

          <div className="space-y-4">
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
                  <EmptyState
                    compact
                    icon={<Calendar className="w-5 h-5" />}
                    title="No appointments yet"
                    description="Book a slot manually or let AI voice agents schedule consultations."
                  />
                );
              }

              return keys.map((dateStr) => (
                <div key={dateStr} className="space-y-2.5">
                  <div className="text-xs font-semibold text-[#17150F] bg-[#F5F1E8] px-3.5 py-2 rounded-xl border border-[#E6DFD1] flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#E65C00]" />
                    <span>
                      {dateStr} ({grouped[dateStr].length} appointment
                      {grouped[dateStr].length > 1 ? 's' : ''})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-1 sm:pl-2">
                    {grouped[dateStr].map((apt) => (
                      <Card key={apt.id} padding="sm" hoverable className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-semibold text-xs text-[#17150F]">
                              {apt.title}
                            </span>
                            <div className="text-[11px] font-mono text-[#E65C00] mt-0.5">
                              {new Date(apt.start_time).toLocaleTimeString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}{' '}
                              IST ({apt.duration_minutes || 30} mins)
                            </div>
                          </div>
                          {getStatusBadge(apt.status)}
                        </div>
                        <div className="text-xs text-[#6E6556]">
                          Attendee:{' '}
                          <strong className="text-[#17150F]">
                            {apt.attendee_name || apt.lead_name || 'Prospect'}
                          </strong>{' '}
                          <span className="font-mono">
                            ({apt.maskedPhone || apt.attendee_phone})
                          </span>
                        </div>
                        {apt.appointment_type === 'SITE_VISIT' && apt.location && (
                          <div className="text-[11px] text-[#C24D00] bg-[#FFF4E8] px-2.5 py-1 rounded-lg border border-[#FCD9B6] flex items-center gap-1.5">
                            <MapPin className="w-3 h-3 text-[#E65C00] shrink-0" />
                            <span>{apt.location}</span>
                          </div>
                        )}
                        {apt.salesperson_name && (
                          <div className="text-[11px] text-[#6E6556] font-medium">
                            Rep: <strong className="text-[#17150F]">{apt.salesperson_name}</strong>
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                </div>
              ));
            })()}
          </div>
        </Card>
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="w-5 h-5" />}
          title={`No ${activeTab} appointments found`}
          description="When voice agents qualify prospects and confirm dates, scheduled slots appear here."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCreateModalOpen(true)}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Book appointment Manually
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {appointments.map((apt) => (
            <Card
              key={apt.id}
              padding="md"
              hoverable
              className="flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-[#17150F] text-base leading-snug">
                        {apt.title}
                      </h3>
                      <Badge
                        variant={
                          apt.appointment_type === 'SITE_VISIT' ? 'orange' : 'info'
                        }
                        icon={
                          apt.appointment_type === 'SITE_VISIT' ? (
                            <MapPin className="w-3 h-3" />
                          ) : (
                            <Calendar className="w-3 h-3" />
                          )
                        }
                      >
                        {apt.appointment_type === 'SITE_VISIT'
                          ? 'Site Visit'
                          : 'General Appointment'}
                      </Badge>
                    </div>
                    <div className="text-xs text-[#6E6556] flex items-center gap-2 mt-1.5 font-mono">
                      <Clock className="w-3.5 h-3.5 text-[#E65C00]" />
                      <span>
                        {new Date(apt.start_time).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}{' '}
                        IST
                      </span>
                      <Badge variant="neutral">{apt.duration_minutes || 30} mins</Badge>
                    </div>
                    {apt.location && (
                      <div className="text-xs text-[#17150F] flex items-center gap-1.5 mt-1.5 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-[#E65C00] shrink-0" />
                        <span>{apt.location}</span>
                      </div>
                    )}
                  </div>
                  <div>{getStatusBadge(apt.status)}</div>
                </div>

                <div className="mt-3.5 p-3.5 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1] space-y-1.5 text-xs text-[#6E6556]">
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-[#6E6556]" />
                    <span className="font-semibold text-[#17150F]">
                      {apt.attendee_name || apt.lead_name || 'Prospect Attendee'}
                    </span>
                    {apt.lead_id && (
                      <Link
                        href={`/dashboard/leads/${apt.lead_id}`}
                        className="text-[11px] text-[#E65C00] hover:text-[#C24D00] hover:underline font-semibold ml-auto"
                      >
                        View Lead &rarr;
                      </Link>
                    )}
                  </div>
                  {(apt.maskedPhone || apt.attendee_phone) && (
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <Phone className="w-3.5 h-3.5 text-[#6E6556]" />
                      <span>{apt.maskedPhone || apt.attendee_phone}</span>
                    </div>
                  )}
                  {apt.attendee_email && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <Mail className="w-3.5 h-3.5 text-[#6E6556]" />
                      <span>{apt.attendee_email}</span>
                    </div>
                  )}
                  {apt.salesperson_name && (
                    <div className="flex items-center gap-2 text-[#17150F] font-medium text-[11px] pt-1.5 border-t border-[#E6DFD1]">
                      <User className="w-3.5 h-3.5 text-[#E65C00]" />
                      <span>
                        Assigned Salesperson: <strong>{apt.salesperson_name}</strong>{' '}
                        {apt.salesperson_phone ? `(${apt.salesperson_phone})` : ''}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-3 text-[11px]">
                  {apt.agent_name && (
                    <Badge variant="neutral" icon={<Bot className="w-3 h-3 text-[#E65C00]" />}>
                      Booked by: {apt.agent_name}
                    </Badge>
                  )}
                  {apt.call_record_id && (
                    <Link href="/dashboard/call-history">
                      <Badge
                        variant="neutral"
                        icon={<PhoneCall className="w-3 h-3 text-[#138A4B]" />}
                        className="hover:bg-[#E6DFD1] transition-colors cursor-pointer"
                      >
                        Associated Call Record
                      </Badge>
                    </Link>
                  )}
                  {apt.calendar_sync_status === 'SYNCED' ? (
                    <Badge variant="success" icon={<Check className="w-3 h-3" />}>
                      GCal Synced
                    </Badge>
                  ) : (
                    <Badge variant="neutral">GCal: Not Synced</Badge>
                  )}
                </div>

                {apt.cancellation_reason && (
                  <p className="mt-2.5 text-xs text-[#B91C1C] bg-[#FEF2F2] p-2.5 rounded-xl border border-[#FECACA]">
                    <strong>Cancellation reason:</strong> {apt.cancellation_reason}
                  </p>
                )}
                {apt.description && !apt.cancellation_reason && (
                  <p className="mt-2.5 text-xs text-[#6E6556] line-clamp-2">
                    {apt.description}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#E6DFD1] flex flex-wrap items-center justify-between gap-2 text-xs">
                {apt.meeting_link ? (
                  <a
                    href={apt.meeting_link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#E65C00] font-semibold hover:underline inline-flex items-center gap-1"
                  >
                    <Video className="w-3.5 h-3.5" />
                    Join Video Slot
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-[#6E6556] font-medium">
                    Telephony Consultation
                  </span>
                )}

                <div className="flex items-center gap-1.5 flex-wrap">
                  {apt.status !== 'CANCELLED' && apt.status !== 'COMPLETED' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openRescheduleModal(apt)}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      Reschedule
                    </Button>
                  )}

                  {apt.status !== 'CANCELLED' && apt.status !== 'COMPLETED' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openCancelModal(apt)}
                      className="h-7 px-2.5 text-[11px] border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                    >
                      Cancel
                    </Button>
                  )}

                  {apt.status === 'CONFIRMED' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleStatusChange(apt.id, 'COMPLETED')}
                      className="h-7 px-2.5 text-[11px] border-[#C7E8D0] bg-[#EEF7EF] text-[#0F7240] hover:bg-[#DCFCE7]"
                    >
                      Mark Done
                    </Button>
                  )}

                  {calendarSettings?.googleCalendarConnected && !calendarNotConnected &&
                    apt.calendar_sync_status !== 'SYNCED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleGoogleCalendarSync(apt.id)}
                        disabled={syncingId === apt.id}
                        title="Sync with Google Calendar"
                        aria-label="Sync with Google Calendar"
                        className="h-7 px-2"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            syncingId === apt.id ? 'motion-safe:animate-spin' : ''
                          }`}
                        />
                      </Button>
                    )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* MODAL 1: Book Slot Manually */}
      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        size="lg"
        title="Book an appointment"
        description="Schedule a customer appointment with automatic working hours and holiday validation."
      >
        <form onSubmit={handleCreateAppointment} className="space-y-4 text-xs">
          {createError && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
              <span>{createError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#17150F] mb-1.5">
              Appointment Type *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {(['General Appointment', 'Site Visit'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setMeetingType(type)}
                  className={`p-2.5 rounded-xl text-center border font-semibold transition-all flex items-center justify-center gap-1.5 ${
                    meetingType === type
                      ? 'border-[#E65C00] bg-[#FFF4E8] text-[#E65C00]'
                      : 'border-[#E6DFD1] bg-[#FFFDF8] text-[#6E6556] hover:bg-[#FAF7F0]'
                  }`}
                >
                  {type === 'Site Visit' ? (
                    <MapPin className="w-3.5 h-3.5" />
                  ) : (
                    <Calendar className="w-3.5 h-3.5" />
                  )}
                  <span>{type}</span>
                </button>
              ))}
            </div>
          </div>

          <FormField label="Title" required>
            <Input
              type="text"
              required
              placeholder={
                meetingType === 'Site Visit'
                  ? 'e.g. 3BHK Luxury Villa Inspection'
                  : 'e.g. Portfolio Consultation'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>

          {meetingType === 'Site Visit' && (
            <FormField label="Site visit address" required>
              <Input
                type="text"
                required
                placeholder="e.g. Sector 62, Noida, Tower B, Flat 402"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </FormField>
          )}

          <FormField label="Salesperson">
            <Select
              value={selectedSalespersonId}
              onChange={(e) => setSelectedSalespersonId(e.target.value)}
            >
              <option value="">-- No specific salesperson (Unassigned) --</option>
              {salespeople.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name} ({sp.phone_e164})
                </option>
              ))}
            </Select>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Attendee name" required>
              <Input
                type="text"
                required
                placeholder="e.g. Rahul Sharma"
                value={attendeeName}
                onChange={(e) => setAttendeeName(e.target.value)}
              />
            </FormField>

            <FormField label="Phone number" required>
              <IndiaPhoneInput
                value={attendeePhone}
                onChange={setAttendeePhone}
                placeholder="98765 43210"
                required
              />
            </FormField>
          </div>

          <FormField label="Email" hint="Optional">
            <Input
              type="email"
              placeholder="rahul@example.com"
              value={attendeeEmail}
              onChange={(e) => setAttendeeEmail(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField
              label="Date and start time (IST)"
              required
              hint={`Working Hours: ${
                calendarSettings?.workingHoursStart || '09:30'
              } - ${calendarSettings?.workingHoursEnd || '18:30'} IST`}
            >
              <Input
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </FormField>

            <FormField label="Duration">
              <Select
                value={String(durationMinutes)}
                onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10))}
              >
                <option value="15">15 Minutes</option>
                <option value="30">30 Minutes (Standard)</option>
                <option value="45">45 Minutes</option>
                <option value="60">60 Minutes</option>
              </Select>
            </FormField>
          </div>

          <FormField label="Notes">
            <Textarea
              rows={2}
              placeholder="Location landmark, budget preferences, or meeting notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>

          <ModalFooter className="-mx-5 -mb-5 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCreateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Confirm Booking
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* MODAL 2: Reschedule Appointment */}
      <Modal
        open={rescheduleModalOpen && Boolean(selectedAppt)}
        onClose={() => setRescheduleModalOpen(false)}
        size="md"
        title="Reschedule appointment"
        description={
          selectedAppt
            ? `Select a new open slot for "${selectedAppt.title}"`
            : undefined
        }
      >
        <form onSubmit={handleRescheduleSubmit} className="space-y-4 text-xs">
          <FormField label="New start time (IST)" required>
            <Input
              type="datetime-local"
              required
              value={newStartTime}
              onChange={(e) => setNewStartTime(e.target.value)}
            />
          </FormField>

          <FormField label="Reason" hint="Optional">
            <Input
              type="text"
              placeholder="e.g. Customer requested evening slot"
              value={rescheduleReason}
              onChange={(e) => setRescheduleReason(e.target.value)}
            />
          </FormField>

          {rescheduleError && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs">
              {rescheduleError}
            </div>
          )}

          <ModalFooter className="-mx-5 -mb-5 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRescheduleModalOpen(false)}
            >
              Back
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={rescheduling}>
              Confirm New Slot
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* MODAL 3: Cancel Appointment */}
      <Modal
        open={cancelModalOpen && Boolean(selectedAppt)}
        onClose={() => setCancelModalOpen(false)}
        size="md"
        title={
          <span className="inline-flex items-center gap-2 text-[#B91C1C]">
            <XCircle className="w-5 h-5 text-[#DC2626]" />
            <span>Cancel appointment</span>
          </span>
        }
        description={
          selectedAppt
            ? `Are you sure you want to cancel "${selectedAppt.title}"?`
            : undefined
        }
      >
        <form onSubmit={handleCancelSubmit} className="space-y-4 text-xs">
          <FormField label="Reason for cancelling" required>
            <Textarea
              rows={3}
              required
              placeholder="e.g. Lead purchased another property / Not interested"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </FormField>

          <ModalFooter className="-mx-5 -mb-5 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCancelModalOpen(false)}
            >
              Keep Appointment
            </Button>
            <Button type="submit" variant="danger" size="sm" loading={cancelling}>
              Yes, Cancel Slot
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* MODAL 4: Calendar Rules & Business Hours */}
      <Modal
        open={settingsModalOpen && Boolean(calendarSettings)}
        onClose={() => setSettingsModalOpen(false)}
        size="md"
        title={
          <span className="inline-flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#E65C00]" />
            <span>Calendar rules</span>
          </span>
        }
        description="Configure standard operating hours, non-working days, and gazetted holiday policies."
      >
        {calendarSettings && (
          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1] space-y-3">
              <h4 className="font-semibold text-[#17150F]">
                Daily Operating Hours (IST)
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Opens at">
                  <Input
                    type="text"
                    value={calendarSettings.workingHoursStart}
                    onChange={(e) =>
                      setCalendarSettings({
                        ...calendarSettings,
                        workingHoursStart: e.target.value,
                      })
                    }
                    placeholder="09:30"
                  />
                </FormField>
                <FormField label="Closes at">
                  <Input
                    type="text"
                    value={calendarSettings.workingHoursEnd}
                    onChange={(e) =>
                      setCalendarSettings({
                        ...calendarSettings,
                        workingHoursEnd: e.target.value,
                      })
                    }
                    placeholder="18:30"
                  />
                </FormField>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1] space-y-3">
              <h4 className="font-semibold text-[#17150F]">
                Working Days of the Week
              </h4>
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
                        isChecked
                          ? 'bg-[#FFF4E8] border-[#FCD9B6] text-[#C24D00] font-semibold'
                          : 'bg-[#FFFDF8] border-[#E6DFD1] text-[#6E6556]'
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

            <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#E6DFD1] space-y-2">
              <h4 className="font-semibold text-[#17150F]">
                Public Holidays &amp; Non-Working Days
              </h4>
              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={calendarSettings.allowHolidayBooking}
                  onChange={(e) =>
                    setCalendarSettings({
                      ...calendarSettings,
                      allowHolidayBooking: e.target.checked,
                    })
                  }
                  className="rounded border-[#D6CCB9] text-[#E65C00] focus:ring-[#E65C00]"
                />
                <span className="text-[#17150F]">
                  Allow slot bookings on Indian Gazetted National Holidays
                </span>
              </label>
              <p className="text-[11px] text-[#6E6556]">
                By default, bookings are prevented on Republic Day, Holi, Independence Day, Gandhi Jayanti, Diwali, Christmas, etc.
              </p>
            </div>

            <ModalFooter className="-mx-5 -mb-5 mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSettingsModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={savingSettings}
              >
                Save Calendar Rules
              </Button>
            </ModalFooter>
          </form>
        )}
      </Modal>
    </div>
  );
}
