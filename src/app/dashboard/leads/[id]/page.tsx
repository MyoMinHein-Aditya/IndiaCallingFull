'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Phone,
  MessageSquare,
  UserCheck,
  Sparkles,
  Target,
  Users2,
  CalendarCheck,
  PhoneCall,
  Clock,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  FileText,
  Calendar,
  Building,
  MapPin,
  ExternalLink,
  ChevronRight,
  User,
  Plus,
  X,
  Bot,
  Zap,
  ShieldCheck,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { IndiaPhoneInput } from '@/components/ui/IndiaPhoneInput';
import { DetailSkeleton } from '@/components/ui/Skeleton';
import TranscriptChat from '@/components/calls/TranscriptChat';
import {
  formatEventDateTime,
  formatNumericDateTime,
  formatInOrgTimezone,
  resolveEventTimestamp,
  parseFromDatetimeLocal,
} from '@/lib/utils/dateTime';

interface SalespersonOption {
  id: string;
  name: string;
  phone_e164: string;
  email: string | null;
  is_active: boolean;
}

interface AssignmentLog {
  id: string;
  salesperson_name: string | null;
  salesperson_phone: string | null;
  assigned_by: string;
  status: string;
  notes: string | null;
  created_at: string;
}

export default function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const leadId = params?.id as string;

  const [lead, setLead] = useState<any>(null);
  const [salespeople, setSalespeople] = useState<SalespersonOption[]>([]);
  const [assignments, setAssignments] = useState<AssignmentLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Salesman Handoff Form
  const [selectedSalespersonId, setSelectedSalespersonId] = useState<string>('');
  const [handoffNotes, setHandoffNotes] = useState('');
  const [savingHandoff, setSavingHandoff] = useState(false);

  // Appointment Modal
  const [showApptModal, setShowApptModal] = useState(false);
  const [apptType, setApptType] = useState<'GENERAL' | 'SITE_VISIT'>('SITE_VISIT');
  const [apptTitle, setApptTitle] = useState('');
  const [apptDate, setApptDate] = useState('');
  const [apptTime, setApptTime] = useState('11:00');
  const [apptLocation, setApptLocation] = useState('');
  const [apptSalespersonId, setApptSalespersonId] = useState('');
  const [apptNotes, setApptNotes] = useState('');
  const [bookingAppt, setBookingAppt] = useState(false);

  // Direct Call Modal
  const [callingLead, setCallingLead] = useState(false);

  const fetchLeadData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [leadRes, salesRes] = await Promise.all([
        fetch(`/api/leads/${leadId}`),
        fetch('/api/salespeople?active=true'),
      ]);

      if (!leadRes.ok) throw new Error('Lead not found or unauthorized');
      const leadData = await leadRes.json();
      const leadObj = leadData.lead;

      setLead(leadObj);
      setSelectedSalespersonId(leadObj.assigned_salesperson_id || '');
      setApptSalespersonId(leadObj.assigned_salesperson_id || '');
      setApptLocation(leadObj.location || '');
      setApptTitle(`Site Visit: ${leadObj.full_name}`);

      if (salesRes.ok) {
        const salesData = await salesRes.json();
        setSalespeople(salesData.salespeople || []);
      }

      // Fetch assignments log
      const assignRes = await fetch(`/api/leads/${leadId}/assignments`);
      if (assignRes.ok) {
        const assignData = await assignRes.json();
        setAssignments(assignData.assignments || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load lead details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (leadId) fetchLeadData();
  }, [leadId]);

  // Handle Salesperson Handoff
  const handleAssignSalesperson = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingHandoff(true);
      const res = await fetch(`/api/leads/${leadId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          salespersonId: selectedSalespersonId || null,
          notes: handoffNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to assign salesperson');

      toast.success(data.message || 'Salesperson handoff updated successfully.');
      setHandoffNotes('');
      fetchLeadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update handoff');
    } finally {
      setSavingHandoff(false);
    }
  };

  // Handle Create Appointment
  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apptDate || !apptTime) {
      toast.error('Date and time are required');
      return;
    }
    if (apptType === 'SITE_VISIT' && !apptLocation.trim()) {
      toast.error('Location/Address is required for a Site Visit appointment.');
      return;
    }

    try {
      setBookingAppt(true);
      const startDateTimeIso = parseFromDatetimeLocal(`${apptDate}T${apptTime}`) || new Date(`${apptDate}T${apptTime}:00+05:30`).toISOString();

      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: apptTitle.trim() || `${apptType === 'SITE_VISIT' ? 'Site Visit' : 'General Appointment'}: ${lead.full_name}`,
          appointmentType: apptType,
          leadId: lead.id,
          attendeeName: lead.full_name,
          attendeePhone: lead.phone_e164,
          attendeeEmail: lead.email || undefined,
          startTime: startDateTimeIso,
          durationMinutes: 45,
          location: apptType === 'SITE_VISIT' ? apptLocation.trim() : undefined,
          salespersonId: apptSalespersonId || undefined,
          description: apptNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to schedule appointment');

      toast.success('Appointment scheduled successfully.');
      setShowApptModal(false);
      fetchLeadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to schedule appointment');
    } finally {
      setBookingAppt(false);
    }
  };

  // Quick WhatsApp
  const handleOpenWhatsApp = () => {
    if (!lead?.phone_e164) return;
    const cleanPhone = lead.phone_e164.replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hello ${lead.full_name}, thank you for speaking with India Calling. We are sharing your requested property and appointment details.`
    );
    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank');
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
        <DetailSkeleton />
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-base font-bold text-[#121214]">{error || 'Lead not found'}</h2>
        <Link
          href="/dashboard/leads"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to leads pipeline</span>
        </Link>
      </div>
    );
  }

  const initial = (lead.full_name || 'U').charAt(0).toUpperCase();
  const temp = (lead.lead_temperature || lead.qualification_status || 'UNCLASSIFIED').toUpperCase();
  const score = typeof lead.score === 'number' ? lead.score : 0;
  const aiAnalysis = lead.ai_analysis || {};
  const signals = aiAnalysis.signals || {
    budget_confirmed: Boolean(aiAnalysis.budget),
    decision_maker: false,
    callback_requested: (lead.status || '').toLowerCase().includes('callback'),
    duration_gt_120s: false,
    positive_sentiment: temp === 'HOT' || temp === 'WARM',
    negative_sentiment: temp === 'COLD',
  };

  const selectedSalesperson = salespeople.find((s) => s.id === selectedSalespersonId);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Back button matching Screenshot 2 */}
      <div>
        <Link
          href="/dashboard/leads"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-[#121214] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to leads pipeline</span>
        </Link>
      </div>

      {/* Lead Header Card matching Screenshot 2 */}
      <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-neutral-100 border border-[#E5E7EB] flex items-center justify-center font-bold text-base text-[#121214]">
              {initial}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-[#121214]">{lead.full_name}</h1>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-900 border border-orange-200">
                  🔥 {temp}
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-800 border border-neutral-200 uppercase">
                  ● {lead.status || 'NEW'}
                </span>
              </div>
              <div className="text-xs font-mono text-[#71717A] mt-0.5">
                {lead.phone_e164}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenWhatsApp}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-xs font-bold text-[#121214] transition-all shadow-xs"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>WhatsApp</span>
            </button>
            <button
              onClick={() => {
                const handoffEl = document.getElementById('salesman-handoff-section');
                if (handoffEl) handoffEl.scrollIntoView({ behavior: 'smooth' });
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-bold shadow-xs transition-all"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Reassign</span>
            </button>
          </div>
        </div>

        {/* Metrics Row matching Screenshot 2 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-neutral-100">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">Score</span>
            <div className="text-sm font-bold text-[#121214] mt-0.5">{score} / 100</div>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">Source</span>
            <div className="text-sm font-bold text-[#121214] mt-0.5">{lead.source || 'AI_CALL'}</div>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">Assigned Rep</span>
            <div className="text-sm font-bold text-[#121214] mt-0.5">
              {lead.assigned_sales_rep || 'Unassigned'}
            </div>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">Created</span>
            <div className="text-sm font-bold text-[#121214] mt-0.5">
              {formatEventDateTime(lead.created_at)}
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid Layout: Left / Main + Right Lead Score Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left / Main Section (2 Cols on lg) */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Call Intelligence Card matching Screenshot 2 */}
          <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Call intelligence</h3>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-900 border border-orange-200">
                ● {aiAnalysis.customer_intent || 'Direct Call'}
              </span>
            </div>
            <p className="text-[11px] text-[#71717A]">
              Summary, outcome and details captured on the call
            </p>

            {/* Paragraph Call Summary Box */}
            <div className="p-4 rounded-2xl bg-[#FFF8F2] border border-[#FFE0CC] text-xs text-[#121214] leading-relaxed font-medium">
              {aiAnalysis.summary ||
                lead.custom_message ||
                'No conversation summary available for this lead yet.'}
            </div>

            {/* 6 Extracted Attribute Boxes */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-2">
              <div className="bg-neutral-50 rounded-xl border border-[#E5E7EB] p-2.5 text-center">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#71717A]">Project</span>
                <div className="text-xs font-bold text-[#121214] mt-1 line-clamp-1" title={aiAnalysis.project_name || aiAnalysis.project || lead.metadata?.project_name || 'Not specified'}>
                  {aiAnalysis.project_name || aiAnalysis.project || lead.metadata?.project_name || 'Not specified'}
                </div>
              </div>

              <div className="bg-neutral-50 rounded-xl border border-[#E5E7EB] p-2.5 text-center">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#71717A]">Budget</span>
                <div className="text-xs font-bold text-[#121214] mt-1 line-clamp-1" title={aiAnalysis.budget || lead.metadata?.budget || lead.dynamic_variables?.budget || 'Not specified'}>
                  {aiAnalysis.budget || lead.metadata?.budget || lead.dynamic_variables?.budget || 'Not specified'}
                </div>
              </div>

              <div className="bg-neutral-50 rounded-xl border border-[#E5E7EB] p-2.5 text-center">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#71717A]">Location</span>
                <div className="text-xs font-bold text-[#121214] mt-1 line-clamp-1" title={aiAnalysis.location || lead.location || lead.metadata?.location || lead.dynamic_variables?.location || 'Not specified'}>
                  {aiAnalysis.location || lead.location || lead.metadata?.location || lead.dynamic_variables?.location || 'Not specified'}
                </div>
              </div>

              <div className="bg-neutral-50 rounded-xl border border-[#E5E7EB] p-2.5 text-center">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#71717A]">Configuration</span>
                <div className="text-xs font-bold text-[#121214] mt-1 line-clamp-1" title={aiAnalysis.configuration || aiAnalysis.plot_size || lead.metadata?.plot_size || lead.dynamic_variables?.configuration || 'Not specified'}>
                  {aiAnalysis.configuration || aiAnalysis.plot_size || lead.metadata?.plot_size || lead.dynamic_variables?.configuration || 'Not specified'}
                </div>
              </div>

              <div className="bg-neutral-50 rounded-xl border border-[#E5E7EB] p-2.5 text-center">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#71717A]">Timeline</span>
                <div className="text-xs font-bold text-[#121214] mt-1 line-clamp-1" title={aiAnalysis.timeline || lead.metadata?.purchase_timeline || lead.dynamic_variables?.timeline || 'Not specified'}>
                  {aiAnalysis.timeline || lead.metadata?.purchase_timeline || lead.dynamic_variables?.timeline || 'Not specified'}
                </div>
              </div>

              <div className="bg-neutral-50 rounded-xl border border-[#E5E7EB] p-2.5 text-center">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#71717A]">Site Visit</span>
                <div className="text-xs font-bold text-[#121214] mt-1 line-clamp-1" title={aiAnalysis.site_visit || (lead.appointments?.length ? 'Requested' : 'Not requested')}>
                  {aiAnalysis.site_visit || (lead.appointments?.length ? 'Requested' : 'Not requested')}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Salesman Handoff & Ownership Section (Feature 2) */}
          <div id="salesman-handoff-section" className="bg-white rounded-3xl border border-[#E5E7EB] p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Users2 className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Salesman Handoff & Ownership</h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 uppercase">
                Status: {lead.handoff_status || 'UNASSIGNED'}
              </span>
            </div>

            <form onSubmit={handleAssignSalesperson} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#121214] mb-1">
                    Select Salesperson *
                  </label>
                  <select
                    value={selectedSalespersonId}
                    onChange={(e) => setSelectedSalespersonId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214] focus:outline-none focus:border-[#FF6A00]"
                  >
                    <option value="">-- Choose Salesperson --</option>
                    {salespeople.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name} ({sp.phone_e164})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#121214] mb-1">
                    Registered Mobile Number
                  </label>
                  <input
                    type="text"
                    disabled
                    value={selectedSalesperson ? selectedSalesperson.phone_e164 : (lead.salesperson_phone || 'None')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-neutral-100 text-[#71717A] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">
                  Handoff Notes & Instructions
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Prospect wants floor plan PDF sent on WhatsApp before visit."
                  value={handoffNotes}
                  onChange={(e) => setHandoffNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214] focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-[#71717A]">
                  {lead.handoff_date ? `Last assigned: ${formatEventDateTime(lead.handoff_date)}` : 'Not yet handed off'}
                </span>
                <button
                  type="submit"
                  disabled={savingHandoff}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50"
                >
                  {savingHandoff ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <UserCheck className="w-3.5 h-3.5" />}
                  <span>Confirm Handoff</span>
                </button>
              </div>
            </form>

            {/* Persistent Handoff History Timeline */}
            {assignments.length > 0 && (
              <div className="pt-4 border-t border-neutral-100 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                  Handoff History Log
                </span>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {assignments.map((asg) => (
                    <div key={asg.id} className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#121214]">
                          {asg.salesperson_name ? `Assigned to ${asg.salesperson_name}` : 'Unassigned'}
                        </span>
                        <span className="text-neutral-400 font-mono text-[10px]">
                          {formatEventDateTime(asg.created_at)}
                        </span>
                      </div>
                      {asg.notes && <p className="text-[11px] text-neutral-600">{asg.notes}</p>}
                      <div className="text-[10px] text-neutral-400">By {asg.assigned_by}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. Appointments & Site Visits Card */}
          <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Scheduled Appointments & Site Visits</h3>
              </div>
              <button
                onClick={() => setShowApptModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-black text-white text-xs font-bold transition-all shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Book Appointment</span>
              </button>
            </div>

            {lead.appointments && lead.appointments.length > 0 ? (
              <div className="space-y-2.5">
                {lead.appointments.map((appt: any) => (
                  <div key={appt.id} className="p-3.5 rounded-2xl bg-neutral-50 border border-[#E5E7EB] flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#121214]">{appt.title}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.2 rounded-full ${
                          appt.appointment_type === 'SITE_VISIT'
                            ? 'bg-orange-100 text-orange-900 border border-orange-200'
                            : 'bg-blue-100 text-blue-900 border border-blue-200'
                        }`}>
                          {appt.appointment_type === 'SITE_VISIT' ? 'Site Visit' : 'General Appointment'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#71717A] flex items-center gap-2">
                        <Clock className="w-3 h-3" />
                        <span>
                          {formatEventDateTime(appt.start_time)} (Asia/Kolkata)
                        </span>
                      </div>
                      {appt.location && (
                        <div className="text-[11px] text-neutral-600 flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 text-[#FF6A00]" />
                          <span>{appt.location}</span>
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-neutral-200 text-neutral-700">
                      {appt.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-neutral-400 italic bg-neutral-50 rounded-2xl border border-dashed border-[#E5E7EB]">
                No appointments booked yet for this lead.
              </div>
            )}
          </div>

          {/* 4. Call Intelligence & Extraction Card */}
          {(() => {
            const intelligenceList = (lead.callIntelligence && lead.callIntelligence.length > 0)
              ? lead.callIntelligence
              : (lead.ai_analysis ? [{
                  id: 'primary-analysis',
                  conversation_analysis: {
                    summary: lead.ai_analysis.summary,
                    detected_intent: lead.ai_analysis.detected_intent || lead.ai_analysis.customer_intent,
                    customer_sentiment: lead.ai_analysis.sentiment,
                    buying_signals: lead.ai_analysis.signals ? Object.keys(lead.ai_analysis.signals).filter(k => lead.ai_analysis.signals[k]) : [],
                  },
                  interest: {
                    budget: lead.ai_analysis.budget,
                    project_name: lead.ai_analysis.project_name || lead.ai_analysis.project,
                    location: lead.ai_analysis.location,
                    plot_size_or_configuration: lead.ai_analysis.plot_size || lead.ai_analysis.configuration,
                    purchase_purpose: lead.ai_analysis.purpose,
                  },
                  structured_output: {
                    appointment_request: lead.ai_analysis.appointment_request,
                  },
                  lead_temperature: lead.lead_temperature,
                  duration_seconds: lead.calls?.[0]?.duration_seconds || 0,
                  created_at: lead.ai_analysis.analyzed_at || lead.updated_at,
                }] : []);

            if (intelligenceList.length === 0) return null;

            return (
              <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#FF6A00]" />
                    <h3 className="text-sm font-bold text-[#121214]">Call Intelligence & Analysis</h3>
                  </div>
                  <span className="text-[10px] font-bold text-neutral-500">
                    {intelligenceList.length} analysis entry
                  </span>
                </div>

                <div className="space-y-4">
                  {intelligenceList.map((item: any, idx: number) => {
                    const conv = item.conversation_analysis || {};
                    const interest = item.interest || {};
                    const apptReq = item.structured_output?.appointment_request || conv.appointment_request || {};
                    const temp = item.lead_temperature || lead.lead_temperature || 'UNCLASSIFIED';

                    return (
                      <div key={item.id || idx} className="p-4 rounded-2xl bg-neutral-50 border border-[#E5E7EB] space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#121214]">
                              {conv.detected_intent || 'Inquiry'}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              temp === 'HOT'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : temp === 'WARM'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}>
                              {temp}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-neutral-400">
                            {formatEventDateTime(item.created_at || item.analyzed_at)}
                          </span>
                        </div>

                        {conv.summary && (
                          <p className="text-xs text-neutral-700 leading-relaxed bg-white p-3 rounded-xl border border-neutral-200">
                            {conv.summary}
                          </p>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                          {interest.budget && (
                            <div className="p-2.5 rounded-xl bg-white border border-neutral-200">
                              <span className="text-neutral-400 font-medium block text-[10px]">Budget & Pricing:</span>
                              <span className="font-bold text-neutral-800">{interest.budget}</span>
                            </div>
                          )}
                          {(interest.project_name || interest.plot_size_or_configuration) && (
                            <div className="p-2.5 rounded-xl bg-white border border-neutral-200">
                              <span className="text-neutral-400 font-medium block text-[10px]">Requirement:</span>
                              <span className="font-bold text-neutral-800">
                                {[interest.project_name, interest.plot_size_or_configuration].filter(Boolean).join(' • ')}
                              </span>
                            </div>
                          )}
                          {apptReq.has_request && (
                            <div className="p-2.5 rounded-xl bg-orange-50 border border-orange-200 text-orange-950 md:col-span-2">
                              <span className="text-orange-700 font-bold block text-[10px]">Site Visit Requested:</span>
                              <span className="font-semibold text-xs">
                                {apptReq.requested_date_expression || 'Requested'} {apptReq.requested_time_expression ? `at ${apptReq.requested_time_expression}` : ''}
                                {apptReq.location ? ` • Location: ${apptReq.location}` : ''}
                              </span>
                            </div>
                          )}
                        </div>

                        {Array.isArray(conv.buying_signals) && conv.buying_signals.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {conv.buying_signals.map((sig: string, sIdx: number) => (
                              <span key={sIdx} className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-green-50 text-green-700 border border-green-200">
                                ✓ {sig}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 5. Linked Calls & Audio/Transcript */}
          {lead.calls && lead.calls.length > 0 && (
            <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                <div className="flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-[#FF6A00]" />
                  <h3 className="text-sm font-bold text-[#121214]">Call Audio & Transcripts</h3>
                </div>
                <span className="text-[10px] font-bold text-neutral-500">
                  {lead.calls.length} call attempt(s)
                </span>
              </div>

              <div className="space-y-4">
                {lead.calls.map((c: any) => {
                  const callTimestamp = resolveEventTimestamp(c);

                  return (
                    <div key={c.id} className="p-4 rounded-2xl bg-neutral-50 border border-[#E5E7EB] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <div className="font-bold text-[#121214] flex items-center gap-2">
                          <span className="uppercase text-[11px] font-bold text-neutral-800">
                            {c.direction || 'OUTBOUND'}
                          </span>
                          <span className="text-neutral-400">•</span>
                          <span className="text-neutral-600 font-medium">{c.duration_seconds || 0}s duration</span>
                        </div>
                        <span className="text-[11px] font-mono text-neutral-500 font-medium">
                          {formatNumericDateTime(callTimestamp)}
                        </span>
                      </div>

                      {c.recording_url && (
                        <div className="bg-white p-2.5 rounded-xl border border-neutral-200">
                          <audio controls className="w-full h-8" src={c.recording_url} />
                        </div>
                      )}

                      <div className="pt-1">
                        <TranscriptChat
                          transcriptText={c.transcript}
                          transcriptJson={c.transcript_json}
                          agentName={c.agent_name || 'AI Voice Agent'}
                          customerName={lead.name || 'Customer'}
                          maxHeight="max-h-80"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Section: Lead Score Engine matching Screenshot 2 */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#FF6A00]" />
                <h3 className="text-sm font-bold text-[#121214]">Lead Score Engine</h3>
              </div>
            </div>
            <p className="text-[11px] text-[#71717A]">
              Evaluation against scoring ruleset
            </p>

            {/* Dynamic Rules Breakdown List */}
            <div className="space-y-2.5 pt-1">
              {(() => {
                const breakdown = Array.isArray(lead.metadata?.score_breakdown) && lead.metadata.score_breakdown.length > 0
                  ? lead.metadata.score_breakdown
                  : null;

                const unmatched = Array.isArray(lead.metadata?.unmatched_criteria)
                  ? lead.metadata.unmatched_criteria
                  : [];

                if (!breakdown && unmatched.length === 0) {
                  return (
                    <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-500 italic text-center">
                      Scoring evaluation pending or no configured criteria evaluated yet.
                    </div>
                  );
                }

                const allItems = [
                  ...(breakdown || []),
                  ...unmatched.map((u: any) => ({ ...u, matched: false, points: 0, weight: u.points }))
                ];

                return allItems.map((item: any, idx: number) => {
                  const isMatched = item.matched !== undefined ? Boolean(item.matched) : (item.points !== 0);
                  const isNeg = Boolean(item.isNegative || (item.points && item.points < 0));
                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between p-3 rounded-2xl border text-xs transition-colors ${
                        isMatched
                          ? isNeg
                            ? 'bg-rose-50 border-rose-200 text-rose-900'
                            : 'bg-[#FFF8F2] border-[#FFE0CC] text-[#121214]'
                          : 'bg-neutral-50 border-neutral-200 text-neutral-400'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${isMatched ? (isNeg ? 'bg-rose-500' : 'bg-[#FF6A00]') : 'bg-neutral-300'}`} />
                        <div>
                          <span className={`font-semibold ${isMatched ? (isNeg ? 'text-rose-900' : 'text-[#121214]') : 'text-neutral-500'}`}>
                            {item.name || item.criterion_name}
                          </span>
                          {item.evidence && (
                            <div className="text-[10px] text-neutral-500 line-clamp-1">{item.evidence}</div>
                          )}
                        </div>
                      </div>
                      <span className={`font-bold ${
                        isMatched
                          ? isNeg
                            ? 'text-rose-600 font-extrabold'
                            : 'text-[#FF6A00]'
                          : 'text-neutral-400'
                      }`}>
                        {isMatched ? (item.points > 0 ? `+${item.points}` : `${item.points}`) : '0'}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>

            <div className="mt-4 pt-4 border-t border-neutral-100 flex items-center justify-between text-xs">
              <span className="font-bold text-[#121214]">Total Evaluated Score</span>
              <span className="text-base font-extrabold text-[#FF6A00]">{score} / 100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Book Appointment Modal */}
      {showApptModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] p-6 max-w-lg w-full shadow-2xl animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#121214]">Book Appointment / Site Visit</h3>
              <button onClick={() => setShowApptModal(false)} className="text-neutral-400 hover:text-neutral-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAppointment} className="space-y-3.5">
              {/* Type Switcher */}
              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">Appointment Type *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setApptType('SITE_VISIT')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      apptType === 'SITE_VISIT'
                        ? 'bg-[#FF6A00] text-white border-[#FF6A00]'
                        : 'bg-neutral-50 text-neutral-600 border-[#E5E7EB]'
                    }`}
                  >
                    Site Visit
                  </button>
                  <button
                    type="button"
                    onClick={() => setApptType('GENERAL')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      apptType === 'GENERAL'
                        ? 'bg-[#FF6A00] text-white border-[#FF6A00]'
                        : 'bg-neutral-50 text-neutral-600 border-[#E5E7EB]'
                    }`}
                  >
                    General Appointment
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={apptTitle}
                  onChange={(e) => setApptTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214] focus:outline-none focus:border-[#FF6A00]"
                />
              </div>

              {apptType === 'SITE_VISIT' && (
                <div>
                  <label className="block text-xs font-semibold text-[#121214] mb-1">
                    Site Visit Location / Address *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tower B, Sector 62, Noida"
                    value={apptLocation}
                    onChange={(e) => setApptLocation(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214] focus:outline-none focus:border-[#FF6A00]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#121214] mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#121214] mb-1">Time (IST) *</label>
                  <input
                    type="time"
                    required
                    value={apptTime}
                    onChange={(e) => setApptTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">Assign Salesperson</label>
                <select
                  value={apptSalespersonId}
                  onChange={(e) => setApptSalespersonId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214]"
                >
                  <option value="">-- No specific salesperson --</option>
                  {salespeople.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} ({sp.phone_e164})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121214] mb-1">Notes / Instructions</label>
                <textarea
                  rows={2}
                  value={apptNotes}
                  onChange={(e) => setApptNotes(e.target.value)}
                  placeholder="Meeting agenda, customer preferences, or site gates."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E5E7EB] bg-white text-[#121214]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowApptModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#E5E7EB] bg-white text-xs font-bold text-[#121214]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingAppt}
                  className="px-4 py-2 rounded-xl bg-[#FF6A00] hover:bg-[#E85D00] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {bookingAppt ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <CalendarCheck className="w-3.5 h-3.5" />}
                  <span>Book Appointment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
