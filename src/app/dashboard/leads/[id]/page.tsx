'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  MessageSquare,
  UserCheck,
  Sparkles,
  Target,
  Users2,
  CalendarCheck,
  PhoneCall,
  Clock,
  RotateCw,
  AlertCircle,
  MapPin,
  Plus,
  Flame,
  Zap,
  Snowflake,
  CircleDot,
  Check,
  StickyNote,
  Activity,
  Send,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  FormField,
  Input,
  Modal,
  ModalFooter,
  PageHeader,
  Select,
  Textarea,
  DetailSkeleton,
  useToast,
} from '@/components/ui';
import TranscriptChat from '@/components/calls/TranscriptChat';
import { SingleCustomerCallModal } from '@/components/calling/SingleCustomerCallModal';
import {
  formatEventDateTime,
  formatNumericDateTime,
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

  // Notes Form
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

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

  // 1-Click Call Dispatch Modal
  const [showCallModal, setShowCallModal] = useState(false);

  const fetchLeadData = useCallback(async () => {
    if (!leadId) return;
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
  }, [leadId]);

  useEffect(() => {
    fetchLeadData();
  }, [fetchLeadData]);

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
      if (!res.ok)
        throw new Error(data.message || data.error || 'Failed to assign salesperson');

      toast.success(data.message || 'Salesperson handoff updated successfully.');
      setHandoffNotes('');
      fetchLeadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update handoff');
    } finally {
      setSavingHandoff(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    try {
      setSavingNote(true);
      const res = await fetch(`/api/leads/${leadId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: noteContent.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save note');
      toast.success('Note added to lead timeline');
      setNoteContent('');
      fetchLeadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to add note');
    } finally {
      setSavingNote(false);
    }
  };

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
      const startDateTimeIso =
        parseFromDatetimeLocal(`${apptDate}T${apptTime}`) ||
        new Date(`${apptDate}T${apptTime}:00+05:30`).toISOString();

      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title:
            apptTitle.trim() ||
            `${apptType === 'SITE_VISIT' ? 'Site Visit' : 'General Appointment'}: ${lead.full_name}`,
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
      if (!res.ok)
        throw new Error(data.message || data.error || 'Failed to schedule appointment');

      toast.success('Appointment scheduled successfully.');
      setShowApptModal(false);
      fetchLeadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to schedule appointment');
    } finally {
      setBookingAppt(false);
    }
  };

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
        <AlertCircle className="w-10 h-10 text-[#DC2626] mx-auto" />
        <h2 className="text-base font-semibold text-[#18181B]">
          {error || 'Lead not found'}
        </h2>
        <Link href="/dashboard/leads">
          <Button variant="secondary" size="sm" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}>
            Back to leads pipeline
          </Button>
        </Link>
      </div>
    );
  }

  const initial = (lead.full_name || 'U').charAt(0).toUpperCase();
  const temp = (
    lead.lead_temperature ||
    lead.qualification_status ||
    'UNCLASSIFIED'
  ).toUpperCase();
  const score = typeof lead.score === 'number' ? lead.score : 0;
  const aiAnalysis = lead.ai_analysis || {};
  const selectedSalesperson = salespeople.find(
    (s) => s.id === selectedSalespersonId
  );

  const renderTempBadge = (t: string) => {
    if (t === 'HOT') {
      return (
        <Badge variant="orange" icon={<Flame className="w-3 h-3" />}>
          HOT
        </Badge>
      );
    }
    if (t === 'WARM') {
      return (
        <Badge variant="warning" icon={<Zap className="w-3 h-3" />}>
          WARM
        </Badge>
      );
    }
    if (t === 'COLD') {
      return (
        <Badge variant="info" icon={<Snowflake className="w-3 h-3" />}>
          COLD
        </Badge>
      );
    }
    return (
      <Badge variant="neutral" icon={<CircleDot className="w-3 h-3" />}>
        {t}
      </Badge>
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title={lead.full_name}
        subtitle={lead.maskedPhone || lead.phone_e164}
        breadcrumbs={[
          { label: 'Leads Pipeline', href: '/dashboard/leads' },
          { label: lead.full_name },
        ]}
        badge={
          <div className="flex items-center gap-1.5">
            {renderTempBadge(temp)}
            <Badge variant="neutral" dot>
              {lead.status || 'NEW'}
            </Badge>
          </div>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenWhatsApp}
              leftIcon={<MessageSquare className="w-3.5 h-3.5 text-[#16A34A]" />}
            >
              WhatsApp
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowCallModal(true)}
              leftIcon={<PhoneCall className="w-3.5 h-3.5" />}
            >
              Call Lead
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const handoffEl = document.getElementById('salesman-handoff-section');
                if (handoffEl) handoffEl.scrollIntoView({ behavior: 'smooth' });
              }}
              leftIcon={<UserCheck className="w-3.5 h-3.5" />}
            >
              Reassign
            </Button>
          </>
        }
      />

      {/* Profile Overview Card */}
      <Card padding="md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E4E4E7]">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#18181B] text-white flex items-center justify-center font-bold text-base shrink-0">
              {initial}
            </div>
            <div>
              <div className="text-sm font-semibold text-[#18181B]">
                {lead.full_name}
              </div>
              <div className="text-xs font-mono text-[#71717A] mt-0.5">
                {lead.phone_e164}
                {lead.email ? ` • ${lead.email}` : ''}
              </div>
            </div>
          </div>

          <div className="text-xs text-[#71717A]">
            Campaign:{' '}
            <strong className="text-[#18181B]">
              {lead.campaign_name || 'Direct Pipeline'}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Score
            </span>
            <div className="text-sm font-bold font-mono text-[#18181B] mt-0.5">
              {score} / 100
            </div>
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Source
            </span>
            <div className="text-sm font-semibold text-[#18181B] mt-0.5">
              {lead.source || 'AI_CALL'}
            </div>
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Assigned Rep
            </span>
            <div className="text-sm font-semibold text-[#18181B] mt-0.5">
              {lead.assigned_sales_rep || 'Unassigned'}
            </div>
          </div>
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Created
            </span>
            <div className="text-sm font-semibold text-[#18181B] mt-0.5">
              {formatEventDateTime(lead.created_at)}
            </div>
          </div>
        </div>
      </Card>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Call Intelligence Card */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#EA580C]" />
                <h3 className="text-sm font-semibold text-[#18181B]">
                  Call Intelligence
                </h3>
              </div>
              <Badge variant="orange" dot>
                {aiAnalysis.customer_intent || 'Direct Call'}
              </Badge>
            </div>
            <p className="text-xs text-[#71717A]">
              Summary, outcome and details captured on the call
            </p>

            <div className="p-4 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-xs text-[#18181B] leading-relaxed font-medium">
              {aiAnalysis.summary ||
                lead.custom_message ||
                'No conversation summary available for this lead yet.'}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
              <div className="bg-[#FAFAFA] rounded-xl border border-[#E4E4E7] p-2.5 text-center">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Project
                </span>
                <div className="text-xs font-semibold text-[#18181B] mt-1 line-clamp-1">
                  {aiAnalysis.project_name ||
                    aiAnalysis.project ||
                    lead.metadata?.project_name ||
                    'Not specified'}
                </div>
              </div>

              <div className="bg-[#FAFAFA] rounded-xl border border-[#E4E4E7] p-2.5 text-center">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Budget
                </span>
                <div className="text-xs font-semibold text-[#18181B] mt-1 line-clamp-1">
                  {aiAnalysis.budget ||
                    lead.metadata?.budget ||
                    lead.dynamic_variables?.budget ||
                    'Not specified'}
                </div>
              </div>

              <div className="bg-[#FAFAFA] rounded-xl border border-[#E4E4E7] p-2.5 text-center">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Location
                </span>
                <div className="text-xs font-semibold text-[#18181B] mt-1 line-clamp-1">
                  {aiAnalysis.location ||
                    lead.location ||
                    lead.metadata?.location ||
                    lead.dynamic_variables?.location ||
                    'Not specified'}
                </div>
              </div>

              <div className="bg-[#FAFAFA] rounded-xl border border-[#E4E4E7] p-2.5 text-center">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Configuration
                </span>
                <div className="text-xs font-semibold text-[#18181B] mt-1 line-clamp-1">
                  {aiAnalysis.configuration ||
                    aiAnalysis.plot_size ||
                    lead.metadata?.plot_size ||
                    lead.dynamic_variables?.configuration ||
                    'Not specified'}
                </div>
              </div>

              <div className="bg-[#FAFAFA] rounded-xl border border-[#E4E4E7] p-2.5 text-center">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Timeline
                </span>
                <div className="text-xs font-semibold text-[#18181B] mt-1 line-clamp-1">
                  {aiAnalysis.timeline ||
                    lead.metadata?.purchase_timeline ||
                    lead.dynamic_variables?.timeline ||
                    'Not specified'}
                </div>
              </div>

              <div className="bg-[#FAFAFA] rounded-xl border border-[#E4E4E7] p-2.5 text-center">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Site Visit
                </span>
                <div className="text-xs font-semibold text-[#18181B] mt-1 line-clamp-1">
                  {aiAnalysis.site_visit ||
                    (lead.appointments?.length ? 'Requested' : 'Not requested')}
                </div>
              </div>
            </div>
          </Card>

          {/* 2. Notes & Activity Timeline */}
          <Card padding="lg" className="space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#EA580C]" />
                <h3 className="text-sm font-semibold text-[#18181B]">
                  Notes &amp; Activity Timeline
                </h3>
              </div>
              <Badge variant="neutral">
                {(lead.notesList?.length || 0) + (lead.activities?.length || 0)} entries
              </Badge>
            </div>

            <form onSubmit={handleAddNote} className="space-y-2.5">
              <FormField label="Add Internal Note">
                <Textarea
                  rows={2}
                  placeholder="Record call follow-up, customer preference, or next steps..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                />
              </FormField>
              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={savingNote}
                  disabled={!noteContent.trim()}
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                >
                  Save Note
                </Button>
              </div>
            </form>

            {Array.isArray(lead.notesList) && lead.notesList.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E4E4E7]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A] flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5 text-[#EA580C]" />
                  <span>Pinned Notes</span>
                </div>
                <div className="space-y-2">
                  {lead.notesList.map((note: any) => (
                    <div
                      key={note.id}
                      className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#71717A]">
                        <span className="font-semibold text-[#18181B]">
                          {note.author_name || 'Team Member'}
                        </span>
                        <span className="font-mono">
                          {formatEventDateTime(note.created_at)}
                        </span>
                      </div>
                      <p className="text-[#18181B] leading-relaxed whitespace-pre-wrap">
                        {note.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(lead.activities) && lead.activities.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E4E4E7]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Audit &amp; Activity History
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {lead.activities.map((act: any) => (
                    <div
                      key={act.id}
                      className="p-2.5 rounded-xl bg-white border border-[#E4E4E7] text-xs flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="font-semibold text-[#18181B]">
                          {act.description || act.activity_type}
                        </div>
                        <div className="text-[10px] text-[#71717A]">
                          {act.activity_type}
                          {act.author_name ? ` • By ${act.author_name}` : ''}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[#71717A] shrink-0">
                        {formatEventDateTime(act.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* 3. Salesman Handoff & Ownership Section */}
          <Card id="salesman-handoff-section" padding="lg" className="space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <Users2 className="w-4 h-4 text-[#EA580C]" />
                <h3 className="text-sm font-semibold text-[#18181B]">
                  Salesman Handoff &amp; Ownership
                </h3>
              </div>
              <Badge variant="neutral">
                Status: {lead.handoff_status || 'UNASSIGNED'}
              </Badge>
            </div>

            <form onSubmit={handleAssignSalesperson} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Select Salesperson" required>
                  <Select
                    value={selectedSalespersonId}
                    onChange={(e) => setSelectedSalespersonId(e.target.value)}
                  >
                    <option value="">-- Choose Salesperson --</option>
                    {salespeople.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name} ({sp.phone_e164})
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField label="Registered Mobile Number">
                  <Input
                    type="text"
                    disabled
                    value={
                      selectedSalesperson
                        ? selectedSalesperson.phone_e164
                        : lead.salesperson_phone || 'None'
                    }
                    className="font-mono"
                  />
                </FormField>
              </div>

              <FormField label="Handoff Notes & Instructions">
                <Textarea
                  rows={2}
                  placeholder="e.g. Prospect wants floor plan PDF sent on WhatsApp before visit."
                  value={handoffNotes}
                  onChange={(e) => setHandoffNotes(e.target.value)}
                />
              </FormField>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-[#71717A]">
                  {lead.handoff_date
                    ? `Last assigned: ${formatEventDateTime(lead.handoff_date)}`
                    : 'Not yet handed off'}
                </span>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={savingHandoff}
                  leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                >
                  Confirm Handoff
                </Button>
              </div>
            </form>

            {assignments.length > 0 && (
              <div className="pt-4 border-t border-[#E4E4E7] space-y-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Handoff History Log
                </span>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {assignments.map((asg) => (
                    <div
                      key={asg.id}
                      className="p-2.5 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#18181B]">
                          {asg.salesperson_name
                            ? `Assigned to ${asg.salesperson_name}`
                            : 'Unassigned'}
                        </span>
                        <span className="text-[#71717A] font-mono text-[10px]">
                          {formatEventDateTime(asg.created_at)}
                        </span>
                      </div>
                      {asg.notes && (
                        <p className="text-[11px] text-[#71717A]">{asg.notes}</p>
                      )}
                      <div className="text-[10px] text-[#71717A]">
                        By {asg.assigned_by}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* 4. Appointments & Site Visits Card */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-[#EA580C]" />
                <h3 className="text-sm font-semibold text-[#18181B]">
                  Scheduled Appointments &amp; Site Visits
                </h3>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowApptModal(true)}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Book Appointment
              </Button>
            </div>

            {lead.appointments && lead.appointments.length > 0 ? (
              <div className="space-y-2.5">
                {lead.appointments.map((appt: any) => (
                  <div
                    key={appt.id}
                    className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-[#E4E4E7] flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-[#18181B]">
                          {appt.title}
                        </span>
                        <Badge
                          variant={
                            appt.appointment_type === 'SITE_VISIT' ? 'orange' : 'info'
                          }
                        >
                          {appt.appointment_type === 'SITE_VISIT'
                            ? 'Site Visit'
                            : 'General Appointment'}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-[#71717A] flex items-center gap-1.5">
                        <Clock className="w-3 h-3" />
                        <span>
                          {formatEventDateTime(appt.start_time)} (Asia/Kolkata)
                        </span>
                      </div>
                      {appt.location && (
                        <div className="text-[11px] text-[#18181B] flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 text-[#EA580C]" />
                          <span>{appt.location}</span>
                        </div>
                      )}
                    </div>
                    <Badge variant="neutral">{appt.status}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#71717A] italic bg-[#FAFAFA] rounded-2xl border border-dashed border-[#E4E4E7]">
                No appointments booked yet for this lead.
              </div>
            )}
          </Card>

          {/* 5. Call Intelligence & Extraction Card */}
          {(() => {
            const intelligenceList =
              lead.callIntelligence && lead.callIntelligence.length > 0
                ? lead.callIntelligence
                : lead.ai_analysis
                ? [
                    {
                      id: 'primary-analysis',
                      conversation_analysis: {
                        summary: lead.ai_analysis.summary,
                        detected_intent:
                          lead.ai_analysis.detected_intent ||
                          lead.ai_analysis.customer_intent,
                        customer_sentiment: lead.ai_analysis.sentiment,
                        buying_signals: lead.ai_analysis.signals
                          ? Object.keys(lead.ai_analysis.signals).filter(
                              (k) => lead.ai_analysis.signals[k]
                            )
                          : [],
                      },
                      interest: {
                        budget: lead.ai_analysis.budget,
                        project_name:
                          lead.ai_analysis.project_name ||
                          lead.ai_analysis.project,
                        location: lead.ai_analysis.location,
                        plot_size_or_configuration:
                          lead.ai_analysis.plot_size ||
                          lead.ai_analysis.configuration,
                        purchase_purpose: lead.ai_analysis.purpose,
                      },
                      structured_output: {
                        appointment_request: lead.ai_analysis.appointment_request,
                      },
                      lead_temperature: lead.lead_temperature,
                      duration_seconds: lead.calls?.[0]?.duration_seconds || 0,
                      created_at: lead.ai_analysis.analyzed_at || lead.updated_at,
                    },
                  ]
                : [];

            if (intelligenceList.length === 0) return null;

            return (
              <Card padding="lg" className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#EA580C]" />
                    <h3 className="text-sm font-semibold text-[#18181B]">
                      Call Intelligence &amp; Analysis
                    </h3>
                  </div>
                  <span className="text-[11px] font-medium text-[#71717A]">
                    {intelligenceList.length} analysis entry
                  </span>
                </div>

                <div className="space-y-4">
                  {intelligenceList.map((item: any, idx: number) => {
                    const conv = item.conversation_analysis || {};
                    const interest = item.interest || {};
                    const apptReq =
                      item.structured_output?.appointment_request ||
                      conv.appointment_request ||
                      {};
                    const itemTemp =
                      item.lead_temperature ||
                      lead.lead_temperature ||
                      'UNCLASSIFIED';

                    return (
                      <div
                        key={item.id || idx}
                        className="p-4 rounded-2xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-3"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#18181B]">
                              {conv.detected_intent || 'Inquiry'}
                            </span>
                            {renderTempBadge(itemTemp)}
                          </div>
                          <span className="text-[11px] font-mono text-[#71717A]">
                            {formatEventDateTime(
                              item.created_at || item.analyzed_at
                            )}
                          </span>
                        </div>

                        {conv.summary && (
                          <p className="text-xs text-[#18181B] leading-relaxed bg-white p-3 rounded-xl border border-[#E4E4E7]">
                            {conv.summary}
                          </p>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                          {interest.budget && (
                            <div className="p-2.5 rounded-xl bg-white border border-[#E4E4E7]">
                              <span className="text-[#71717A] font-medium block text-[10px]">
                                Budget &amp; Pricing:
                              </span>
                              <span className="font-semibold text-[#18181B]">
                                {interest.budget}
                              </span>
                            </div>
                          )}
                          {(interest.project_name ||
                            interest.plot_size_or_configuration) && (
                            <div className="p-2.5 rounded-xl bg-white border border-[#E4E4E7]">
                              <span className="text-[#71717A] font-medium block text-[10px]">
                                Requirement:
                              </span>
                              <span className="font-semibold text-[#18181B]">
                                {[
                                  interest.project_name,
                                  interest.plot_size_or_configuration,
                                ]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </span>
                            </div>
                          )}
                          {apptReq.has_request && (
                            <div className="p-2.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#18181B] md:col-span-2">
                              <span className="text-[#C2410C] font-semibold block text-[10px]">
                                Site Visit Requested:
                              </span>
                              <span className="font-semibold text-xs">
                                {apptReq.requested_date_expression || 'Requested'}{' '}
                                {apptReq.requested_time_expression
                                  ? `at ${apptReq.requested_time_expression}`
                                  : ''}
                                {apptReq.location
                                  ? ` • Location: ${apptReq.location}`
                                  : ''}
                              </span>
                            </div>
                          )}
                        </div>

                        {Array.isArray(conv.buying_signals) &&
                          conv.buying_signals.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {conv.buying_signals.map((sig: string, sIdx: number) => (
                                <Badge
                                  key={sIdx}
                                  variant="success"
                                  icon={<Check className="w-2.5 h-2.5" />}
                                >
                                  {sig}
                                </Badge>
                              ))}
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })()}

          {/* 6. Linked Calls & Audio/Transcript */}
          {lead.calls && lead.calls.length > 0 && (
            <Card padding="lg" className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
                <div className="flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-[#EA580C]" />
                  <h3 className="text-sm font-semibold text-[#18181B]">
                    Call Audio &amp; Transcripts
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-[#71717A]">
                  {lead.calls.length} call attempt(s)
                </span>
              </div>

              <div className="space-y-4">
                {lead.calls.map((c: any) => {
                  const callTimestamp = resolveEventTimestamp(c);

                  return (
                    <div
                      key={c.id}
                      className="p-4 rounded-2xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="font-semibold text-[#18181B] flex items-center gap-2">
                          <Badge variant="neutral">
                            {c.direction || 'OUTBOUND'}
                          </Badge>
                          <span className="text-[#71717A] font-medium">
                            {c.duration_seconds || 0}s duration
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[#71717A]">
                          {formatNumericDateTime(callTimestamp)}
                        </span>
                      </div>

                      {c.recording_url && (
                        <div className="bg-white p-2.5 rounded-xl border border-[#E4E4E7]">
                          <audio controls className="w-full h-8" src={c.recording_url} />
                        </div>
                      )}

                      <TranscriptChat
                        transcriptText={c.transcript}
                        transcriptJson={c.transcript_json}
                        agentName={c.agent_name || 'AI Voice Agent'}
                        customerName={lead.full_name || lead.name || 'Customer'}
                        maxHeight="max-h-80"
                      />
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        {/* Right Section: Lead Score Engine */}
        <div className="space-y-6">
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E4E4E7]">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#EA580C]" />
                <h3 className="text-sm font-semibold text-[#18181B]">
                  Lead Score Engine
                </h3>
              </div>
            </div>
            <p className="text-xs text-[#71717A]">
              Evaluation against scoring ruleset
            </p>

            <div className="space-y-2.5 pt-1">
              {(() => {
                const breakdown =
                  Array.isArray(lead.metadata?.score_breakdown) &&
                  lead.metadata.score_breakdown.length > 0
                    ? lead.metadata.score_breakdown
                    : null;

                const unmatched = Array.isArray(lead.metadata?.unmatched_criteria)
                  ? lead.metadata.unmatched_criteria
                  : [];

                if (!breakdown && unmatched.length === 0) {
                  return (
                    <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] text-xs text-[#71717A] italic text-center">
                      Scoring evaluation pending or no configured criteria evaluated yet.
                    </div>
                  );
                }

                const allItems = [
                  ...(breakdown || []),
                  ...unmatched.map((u: any) => ({
                    ...u,
                    matched: false,
                    points: 0,
                    weight: u.points,
                  })),
                ];

                return allItems.map((item: any, idx: number) => {
                  const isMatched =
                    item.matched !== undefined
                      ? Boolean(item.matched)
                      : item.points !== 0;
                  const isNeg = Boolean(
                    item.isNegative || (item.points && item.points < 0)
                  );
                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between p-3 rounded-2xl border text-xs transition-colors ${
                        isMatched
                          ? isNeg
                            ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                            : 'bg-[#FFF7ED] border-[#FED7AA] text-[#18181B]'
                          : 'bg-[#FAFAFA] border-[#E4E4E7] text-[#71717A]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isMatched
                              ? isNeg
                                ? 'bg-[#DC2626]'
                                : 'bg-[#EA580C]'
                              : 'bg-[#D4D4D8]'
                          }`}
                        />
                        <div className="min-w-0">
                          <span
                            className={`font-semibold block truncate ${
                              isMatched
                                ? isNeg
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#18181B]'
                                : 'text-[#71717A]'
                            }`}
                          >
                            {item.name || item.criterion_name}
                          </span>
                          {item.evidence && (
                            <div className="text-[10px] text-[#71717A] line-clamp-1">
                              {item.evidence}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`font-bold font-mono shrink-0 ${
                          isMatched
                            ? isNeg
                              ? 'text-[#DC2626]'
                              : 'text-[#EA580C]'
                            : 'text-[#71717A]'
                        }`}
                      >
                        {isMatched
                          ? item.points > 0
                            ? `+${item.points}`
                            : `${item.points}`
                          : '0'}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>

            <div className="mt-4 pt-4 border-t border-[#E4E4E7] flex items-center justify-between text-xs">
              <span className="font-semibold text-[#18181B]">
                Total Evaluated Score
              </span>
              <span className="text-base font-bold font-mono text-[#EA580C]">
                {score} / 100
              </span>
            </div>
          </Card>
        </div>
      </div>

      {/* Book Appointment Modal */}
      <Modal
        open={showApptModal}
        onClose={() => setShowApptModal(false)}
        size="md"
        title="Book Appointment / Site Visit"
        description={`Schedule an appointment for ${lead.full_name}.`}
      >
        <form onSubmit={handleCreateAppointment} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-xs font-medium text-[#18181B] mb-1.5">
              Appointment Type *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setApptType('SITE_VISIT')}
                className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                  apptType === 'SITE_VISIT'
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-[#FAFAFA] text-[#71717A] border-[#E4E4E7]'
                }`}
              >
                Site Visit
              </button>
              <button
                type="button"
                onClick={() => setApptType('GENERAL')}
                className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                  apptType === 'GENERAL'
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-[#FAFAFA] text-[#71717A] border-[#E4E4E7]'
                }`}
              >
                General Appointment
              </button>
            </div>
          </div>

          <FormField label="Title" required>
            <Input
              type="text"
              required
              value={apptTitle}
              onChange={(e) => setApptTitle(e.target.value)}
            />
          </FormField>

          {apptType === 'SITE_VISIT' && (
            <FormField label="Site Visit Location / Address" required>
              <Input
                type="text"
                required
                placeholder="e.g. Tower B, Sector 62, Noida"
                value={apptLocation}
                onChange={(e) => setApptLocation(e.target.value)}
              />
            </FormField>
          )}

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Date" required>
              <Input
                type="date"
                required
                value={apptDate}
                onChange={(e) => setApptDate(e.target.value)}
              />
            </FormField>
            <FormField label="Time (IST)" required>
              <Input
                type="time"
                required
                value={apptTime}
                onChange={(e) => setApptTime(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Assign Salesperson">
            <Select
              value={apptSalespersonId}
              onChange={(e) => setApptSalespersonId(e.target.value)}
            >
              <option value="">-- No specific salesperson --</option>
              {salespeople.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name} ({sp.phone_e164})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Notes / Instructions">
            <Textarea
              rows={2}
              value={apptNotes}
              onChange={(e) => setApptNotes(e.target.value)}
              placeholder="Meeting agenda, customer preferences, or site gates."
            />
          </FormField>

          <ModalFooter className="-mx-5 -mb-5 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowApptModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={bookingAppt}
              leftIcon={<CalendarCheck className="w-3.5 h-3.5" />}
            >
              Book Appointment
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* 1-Click Call Dispatch Modal */}
      <SingleCustomerCallModal
        isOpen={showCallModal}
        onClose={() => setShowCallModal(false)}
        onSuccess={fetchLeadData}
        defaultName={lead.full_name}
        defaultPhone={lead.phone_e164}
      />
    </div>
  );
}
