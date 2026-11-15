'use client';

import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface Appointment {
  id: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  status: string;
  meeting_link: string | null;
  attendee_name: string | null;
  attendee_email: string | null;
  attendee_phone: string | null;
  lead_full_name: string | null;
}

export default function AppointmentsPage() {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeePhone, setAttendeePhone] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/appointments');
      if (!res.ok) throw new Error('Failed to load appointments');
      const data = await res.json();
      setAppointments(data.appointments || []);
    } catch (err: any) {
      setError(err.message || 'Error loading appointments');
      toast.error(err.message || 'Error loading appointments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !startTime || !endTime) {
      setCreateError('Title, start time, and end time are required.');
      return;
    }

    try {
      setSaving(true);
      setCreateError(null);

      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          attendeeName,
          attendeePhone,
          attendeeEmail,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to schedule appointment');

      toast.success('Consultation slot booked successfully!');
      setCreateModalOpen(false);
      setTitle('');
      setAttendeeName('');
      setAttendeePhone('');
      setAttendeeEmail('');
      setStartTime('');
      setEndTime('');
      await fetchAppointments();
    } catch (err: any) {
      setCreateError(err.message || 'Error scheduling');
      toast.error(err.message || 'Error scheduling');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (id: string, newStatus: string) => {
    try {
      const res = await fetch('/api/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus }),
      });
      if (res.ok) {
        toast.success(`Appointment marked as ${newStatus}`);
        setAppointments((prev) =>
          prev.map((a) => (a.id === id ? { ...a, status: newStatus } : a))
        );
      }
    } catch (err: any) {
      toast.error('Failed to update status');
    }
  };

  const handleDelete = async (id: string) => {
    const agreed = await confirm({
      title: 'Cancel Appointment Slot',
      message: 'Are you sure you want to cancel this appointment slot? The client calendar will be updated.',
      confirmText: 'Yes, Cancel Slot',
      cancelText: 'Keep Slot',
      variant: 'danger',
    });
    if (!agreed) return;

    try {
      const res = await fetch(`/api/appointments?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Appointment cancelled successfully');
        setAppointments((prev) => prev.filter((a) => a.id !== id));
      } else {
        toast.error('Failed to cancel appointment');
      }
    } catch (err) {
      toast.error('Error cancelling appointment');
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EBE6DC] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 flex items-center gap-2.5">
            <CalendarCheck className="w-6 h-6 text-teal-600" />
            Appointments &amp; Meeting Slots
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Confirmed consultation slots booked autonomously by AI voice agents during customer calls.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchAppointments}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-[#FAF7F2] text-stone-700 border border-[#EBE6DC] flex items-center gap-2 transition-all duration-150 active:scale-95 shadow-sm"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#FF6A00]' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm flex items-center gap-2 transition-all duration-150 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            Book Slot
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <RotateCw className="w-8 h-8 text-[#FF6A00] animate-spin" />
          <p className="text-sm text-stone-500">Loading appointments...</p>
        </div>
      ) : appointments.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#EBE6DC] rounded-3xl bg-white shadow-sm">
          <CalendarCheck className="w-12 h-12 text-stone-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-stone-800">No appointments scheduled</h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1 mb-5">
            When voice agents qualify prospects and confirm dates, scheduled slots appear here.
          </p>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow transition-all duration-150 active:scale-95"
          >
            Book Slot Manually
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {appointments.map((apt) => (
            <div
              key={apt.id}
              className="p-5 rounded-2xl border border-[#EBE6DC] bg-white space-y-4 hover:border-orange-200 hover:shadow-md transition-all duration-200 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-stone-900 text-base">{apt.title}</h3>
                  <div className="text-xs text-stone-500 flex items-center gap-1.5 mt-1 font-mono">
                    <Clock className="w-3.5 h-3.5 text-teal-600" />
                    {new Date(apt.start_time).toLocaleString()}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                    apt.status === 'CONFIRMED'
                      ? 'bg-emerald-50 text-[#00B853] border-emerald-200'
                      : apt.status === 'CANCELLED'
                      ? 'bg-rose-50 text-rose-600 border-rose-200'
                      : 'bg-teal-50 text-teal-700 border-teal-200'
                  }`}
                >
                  {apt.status}
                </span>
              </div>

              {/* Attendee Details */}
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EBE6DC] space-y-1.5 text-xs text-stone-700">
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-stone-400" />
                  <span className="font-semibold text-stone-900">
                    {apt.attendee_name || apt.lead_full_name || 'Prospect Attendee'}
                  </span>
                </div>
                {apt.attendee_phone && (
                  <div className="flex items-center gap-2 text-stone-500 font-mono text-[11px]">
                    <Phone className="w-3.5 h-3.5 text-stone-400" />
                    <span>{apt.attendee_phone}</span>
                  </div>
                )}
                {apt.attendee_email && (
                  <div className="flex items-center gap-2 text-stone-500 text-[11px]">
                    <Mail className="w-3.5 h-3.5 text-stone-400" />
                    <span>{apt.attendee_email}</span>
                  </div>
                )}
              </div>

              {/* Meeting Link & Controls */}
              <div className="pt-2 border-t border-[#EBE6DC] flex items-center justify-between text-xs">
                {apt.meeting_link ? (
                  <a
                    href={apt.meeting_link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-teal-600 font-medium hover:underline flex items-center gap-1"
                  >
                    <Video className="w-3.5 h-3.5" />
                    Join Video Slot
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-stone-400 font-medium">Phone Consultation</span>
                )}

                <div className="flex items-center gap-2">
                  {apt.status !== 'CONFIRMED' && (
                    <button
                      onClick={() => handleStatusUpdate(apt.id, 'CONFIRMED')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#00B853] hover:bg-emerald-100 text-[11px] font-semibold border border-emerald-200 transition-colors"
                    >
                      Confirm
                    </button>
                  )}
                  {apt.status !== 'CANCELLED' && (
                    <button
                      onClick={() => handleDelete(apt.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-semibold border border-rose-200 transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Book Slot Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-[#EBE6DC] rounded-3xl max-w-md w-full p-6 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <button
              onClick={() => setCreateModalOpen(false)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-bold text-stone-900 text-base mb-1">Book Consultation Slot</h3>
            <p className="text-xs text-stone-500 mb-4">Schedule a confirmed customer appointment</p>

            <form onSubmit={handleCreateAppointment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Meeting Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 15-Min Property Consultation"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Attendee Full Name</label>
                <input
                  type="text"
                  placeholder="e.g. Sanjay Verma"
                  value={attendeeName}
                  onChange={(e) => setAttendeeName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    placeholder="+919876543210"
                    value={attendeePhone}
                    onChange={(e) => setAttendeePhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Email</label>
                  <input
                    type="email"
                    placeholder="sanjay@example.com"
                    value={attendeeEmail}
                    onChange={(e) => setAttendeeEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Start Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">End Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-[#E2DDD5] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#FF6A00]/25 focus:border-[#FF6A00]"
                  />
                </div>
              </div>

              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#18181B] hover:bg-black text-white shadow-sm transition-all duration-150 active:scale-95"
                >
                  {saving ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
