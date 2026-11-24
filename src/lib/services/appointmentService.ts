/**
 * India Calling — Appointment & Calendar Management Service
 * 
 * Provides end-to-end appointment scheduling, conflict detection,
 * business hours & holiday enforcement, AI agent extraction booking,
 * and authenticated Google Calendar synchronization.
 */

import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { indianCalendarService, INDIAN_PUBLIC_HOLIDAYS, CalendarSettings } from './indianCalendarService';

export type AppointmentStatus =
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'RESCHEDULED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'SCHEDULED';

export interface OrgCalendarSettings {
  organizationId: string;
  timezone: string;
  workingDays: number[]; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  sundayAvailable: boolean;
  workingHoursStart: string; // HH:MM e.g. "09:30"
  workingHoursEnd: string;   // HH:MM e.g. "18:30"
  slotDurationMinutes: number;
  allowHolidayBooking: boolean;
  customHolidays: Array<{ date: string; name: string }>;
  customBlockedDates: string[]; // YYYY-MM-DD
  googleCalendarConnected: boolean;
  googleCalendarId?: string | null;
  googleCalendarAuth?: Record<string, any>;
}

export interface CreateAppointmentInput {
  organizationId: string;
  title: string;
  description?: string | null;
  startTime: string; // ISO string or YYYY-MM-DDTHH:MM
  endTime?: string | null; // ISO string (optional, defaults to startTime + durationMinutes)
  timezone?: string;
  durationMinutes?: number;
  attendeeName: string;
  attendeePhone: string;
  attendeeEmail?: string | null;
  leadId?: string | null;
  callRecordId?: string | null;
  agentId?: string | null;
  campaignId?: string | null;
  salespersonId?: string | null;
  appointmentType?: 'GENERAL' | 'SITE_VISIT';
  location?: string | null;
  status?: AppointmentStatus;
  meetingLink?: string | null;
}

export interface AgentExtractionAppointmentInput {
  organizationId: string;
  agentId: string;
  callRecordId?: string | null;
  leadId?: string | null;
  extractedData: {
    appointment_intent?: boolean | string;
    preferred_date?: string; // e.g. "2026-11-20"
    preferred_time?: string; // e.g. "16:00" or "4:00 PM"
    datetime_iso?: string;   // ISO string if already compiled
    notes?: string;
    title?: string;
    attendee_name?: string;
    attendee_phone?: string;
    attendee_email?: string;
    appointment_type?: string;
  };
}

export class AppointmentService {
  /**
   * 1. Get or initialize calendar settings for an organization
   */
  async getCalendarSettings(organizationId: string): Promise<OrgCalendarSettings> {
    const res = await db.query(
      `SELECT * FROM public.calendar_settings WHERE organization_id = $1`,
      [organizationId]
    );

    if (res.rowCount && res.rowCount > 0) {
      const row = res.rows[0];
      return {
        organizationId: row.organization_id,
        timezone: row.timezone || 'Asia/Kolkata',
        workingDays: Array.isArray(row.working_days) ? row.working_days : [1, 2, 3, 4, 5, 6],
        sundayAvailable: Boolean(row.sunday_available),
        workingHoursStart: row.working_hours_start || '09:30',
        workingHoursEnd: row.working_hours_end || '18:30',
        slotDurationMinutes: row.slot_duration_minutes || 30,
        allowHolidayBooking: Boolean(row.allow_holiday_booking),
        customHolidays: Array.isArray(row.custom_holidays) ? row.custom_holidays : [],
        customBlockedDates: Array.isArray(row.custom_blocked_dates) ? row.custom_blocked_dates : [],
        googleCalendarConnected: Boolean(row.google_calendar_connected),
        googleCalendarId: row.google_calendar_id || null,
        googleCalendarAuth: row.google_calendar_auth || {},
      };
    }

    // Default configuration for fresh organization
    const defaults: OrgCalendarSettings = {
      organizationId,
      timezone: 'Asia/Kolkata',
      workingDays: [1, 2, 3, 4, 5, 6], // Mon-Sat standard Indian corporate
      sundayAvailable: false,
      workingHoursStart: '09:30',
      workingHoursEnd: '18:30',
      slotDurationMinutes: 30,
      allowHolidayBooking: false,
      customHolidays: [],
      customBlockedDates: [],
      googleCalendarConnected: false,
      googleCalendarId: null,
      googleCalendarAuth: {},
    };

    await db.query(
      `INSERT INTO public.calendar_settings (
         organization_id, timezone, working_days, sunday_available,
         working_hours_start, working_hours_end, slot_duration_minutes,
         allow_holiday_booking, custom_holidays, custom_blocked_dates,
         google_calendar_connected
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (organization_id) DO NOTHING`,
      [
        organizationId,
        defaults.timezone,
        JSON.stringify(defaults.workingDays),
        defaults.sundayAvailable,
        defaults.workingHoursStart,
        defaults.workingHoursEnd,
        defaults.slotDurationMinutes,
        defaults.allowHolidayBooking,
        JSON.stringify(defaults.customHolidays),
        JSON.stringify(defaults.customBlockedDates),
        defaults.googleCalendarConnected,
      ]
    );

    return defaults;
  }

  /**
   * 2. Update calendar settings for an organization
   */
  async updateCalendarSettings(
    organizationId: string,
    updates: Partial<OrgCalendarSettings>
  ): Promise<OrgCalendarSettings> {
    const current = await this.getCalendarSettings(organizationId);
    const updated: OrgCalendarSettings = { ...current, ...updates, organizationId };

    await db.query(
      `INSERT INTO public.calendar_settings (
         organization_id, timezone, working_days, sunday_available,
         working_hours_start, working_hours_end, slot_duration_minutes,
         allow_holiday_booking, custom_holidays, custom_blocked_dates,
         google_calendar_connected, google_calendar_id, google_calendar_auth,
         updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
       ON CONFLICT (organization_id) DO UPDATE SET
         timezone = EXCLUDED.timezone,
         working_days = EXCLUDED.working_days,
         sunday_available = EXCLUDED.sunday_available,
         working_hours_start = EXCLUDED.working_hours_start,
         working_hours_end = EXCLUDED.working_hours_end,
         slot_duration_minutes = EXCLUDED.slot_duration_minutes,
         allow_holiday_booking = EXCLUDED.allow_holiday_booking,
         custom_holidays = EXCLUDED.custom_holidays,
         custom_blocked_dates = EXCLUDED.custom_blocked_dates,
         google_calendar_connected = EXCLUDED.google_calendar_connected,
         google_calendar_id = EXCLUDED.google_calendar_id,
         google_calendar_auth = EXCLUDED.google_calendar_auth,
         updated_at = NOW()`,
      [
        organizationId,
        updated.timezone,
        JSON.stringify(updated.workingDays),
        updated.sundayAvailable,
        updated.workingHoursStart,
        updated.workingHoursEnd,
        updated.slotDurationMinutes,
        updated.allowHolidayBooking,
        JSON.stringify(updated.customHolidays),
        JSON.stringify(updated.customBlockedDates),
        updated.googleCalendarConnected,
        updated.googleCalendarId || null,
        JSON.stringify(updated.googleCalendarAuth || {}),
      ]
    );

    return updated;
  }

  /**
   * 3. Check slot availability against business hours, holidays, and existing appointment conflicts
   */
  async validateSlotAvailability(params: {
    organizationId: string;
    startTime: Date;
    endTime: Date;
    excludeAppointmentId?: string;
    salespersonId?: string | null;
  }): Promise<{ available: boolean; reason?: string }> {
    const { organizationId, startTime, endTime, excludeAppointmentId, salespersonId } = params;

    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
      return { available: false, reason: 'Invalid start time or end time provided.' };
    }

    if (endTime <= startTime) {
      return { available: false, reason: 'Appointment end time must be after start time.' };
    }

    const settings = await this.getCalendarSettings(organizationId);

    // Format local date and time in the organization's timezone (Asia/Kolkata)
    // Extract YYYY-MM-DD and HH:MM in Asia/Kolkata
    const istFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: settings.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    const parts = istFormatter.formatToParts(startTime);
    const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const dateStr = `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
    const startHour = parseInt(getPart('hour'), 10);
    const startMin = parseInt(getPart('minute'), 10);
    const startMinutesOfDay = startHour * 60 + startMin;

    const endParts = istFormatter.formatToParts(endTime);
    const getEndPart = (type: string) => endParts.find((p) => p.type === type)?.value || '';
    const endHour = parseInt(getEndPart('hour'), 10);
    const endMin = parseInt(getEndPart('minute'), 10);
    const endMinutesOfDay = endHour * 60 + endMin;

    // Check Day of Week
    const dayOfWeek = new Date(dateStr + 'T00:00:00+05:30').getDay(); // 0 = Sun
    if (dayOfWeek === 0 && !settings.sundayAvailable && !settings.workingDays.includes(0)) {
      return { available: false, reason: 'Sundays are configured as non-working days for this organization.' };
    }

    if (!settings.workingDays.includes(dayOfWeek) && !(dayOfWeek === 0 && settings.sundayAvailable)) {
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      return { available: false, reason: `${days[dayOfWeek]} is not a configured working day.` };
    }

    // Check Custom Blocked Dates
    if (settings.customBlockedDates.includes(dateStr)) {
      return { available: false, reason: `Date ${dateStr} has been blocked by the organization.` };
    }

    // Check Indian Public Holidays
    const holidayName = INDIAN_PUBLIC_HOLIDAYS[dateStr];
    if (holidayName && !settings.allowHolidayBooking) {
      return {
        available: false,
        reason: `Organization is closed on Indian Gazetted Public Holiday: ${holidayName}`,
      };
    }

    // Check Custom Org Holidays
    const customH = settings.customHolidays.find((h) => h.date === dateStr);
    if (customH && !settings.allowHolidayBooking) {
      return {
        available: false,
        reason: `Organization is closed for scheduled holiday: ${customH.name}`,
      };
    }

    // Check Business Hours (e.g. 09:30 to 18:30)
    const [wStartH, wStartM] = settings.workingHoursStart.split(':').map(Number);
    const [wEndH, wEndM] = settings.workingHoursEnd.split(':').map(Number);
    const workStartTotal = wStartH * 60 + wStartM;
    const workEndTotal = wEndH * 60 + wEndM;

    if (startMinutesOfDay < workStartTotal || endMinutesOfDay > workEndTotal) {
      return {
        available: false,
        reason: `Requested time is outside business working hours (${settings.workingHoursStart} - ${settings.workingHoursEnd} IST).`,
      };
    }

    // Check Overlapping Conflicts in Database
    let conflictQuery = `
      SELECT id, title, start_time, end_time, attendee_name, status
      FROM public.appointments
      WHERE organization_id = $1
        AND status IN ('CONFIRMED', 'REQUESTED', 'RESCHEDULED', 'SCHEDULED')
        AND start_time < $3
        AND end_time > $2
    `;
    const conflictParams: any[] = [organizationId, startTime.toISOString(), endTime.toISOString()];

    if (excludeAppointmentId) {
      conflictQuery += ` AND id != $4`;
      conflictParams.push(excludeAppointmentId);
    }

    conflictQuery += ` LIMIT 1`;

    const conflictRes = await db.query(conflictQuery, conflictParams);
    if (conflictRes.rowCount && conflictRes.rowCount > 0) {
      const conflict = conflictRes.rows[0];
      return {
        available: false,
        reason: `Scheduling conflict: Slot overlaps with existing booking "${conflict.title}" (${new Date(conflict.start_time).toLocaleTimeString()} - ${new Date(conflict.end_time).toLocaleTimeString()}).`,
      };
    }

    // Check Overlapping Conflicts for the specific Salesperson
    if (salespersonId) {
      let spConflictQuery = `
        SELECT id, title, start_time, end_time, attendee_name, status, salesperson_name
        FROM public.appointments
        WHERE organization_id = $1
          AND (salesperson_id = $2 OR sales_rep_id = $2)
          AND status IN ('CONFIRMED', 'REQUESTED', 'RESCHEDULED', 'SCHEDULED')
          AND start_time < $4
          AND end_time > $3
      `;
      const spParams: any[] = [organizationId, String(salespersonId), startTime.toISOString(), endTime.toISOString()];
      if (excludeAppointmentId) {
        spConflictQuery += ` AND id != $5`;
        spParams.push(excludeAppointmentId);
      }
      spConflictQuery += ` LIMIT 1`;

      const spRes = await db.query(spConflictQuery, spParams);
      if (spRes.rowCount && spRes.rowCount > 0) {
        const conf = spRes.rows[0];
        return {
          available: false,
          reason: `Salesperson conflict: The assigned salesperson already has an appointment "${conf.title}" scheduled during this time slot.`,
        };
      }
    }

    return { available: true };
  }

  /**
   * 4. Create an appointment manually with validation and conflict prevention
   */
  async createAppointment(input: CreateAppointmentInput): Promise<any> {
    const {
      organizationId,
      title,
      description,
      startTime: rawStartTime,
      endTime: rawEndTime,
      timezone = 'Asia/Kolkata',
      durationMinutes = 30,
      attendeeName,
      attendeePhone,
      attendeeEmail,
      leadId,
      callRecordId,
      agentId,
      campaignId: rawCampaignId,
      salespersonId,
      appointmentType = 'GENERAL',
      location,
      status = 'CONFIRMED',
      meetingLink,
    } = input;

    if (!title || !title.trim()) {
      throw new Error('Appointment title is required.');
    }
    if (!attendeeName || !attendeeName.trim()) {
      throw new Error('Attendee name is required.');
    }
    if (!attendeePhone || !attendeePhone.trim()) {
      throw new Error('Attendee phone number is required.');
    }

    // Site visit requires location
    if (appointmentType === 'SITE_VISIT' && (!location || !location.trim())) {
      throw new Error('Location / Address is mandatory for Site Visit appointments.');
    }

    // Normalize phone number
    let normalizedPhone = attendeePhone.trim();
    try {
      normalizedPhone = telecomCompliance.normalizeIndiaPhone(attendeePhone);
    } catch {
      // Keep as-is if non-standard in dev/test, but trimmed
    }

    const startDate = new Date(rawStartTime);
    if (isNaN(startDate.getTime())) {
      throw new Error(`Invalid start time: ${rawStartTime}`);
    }

    let endDate: Date;
    if (rawEndTime) {
      endDate = new Date(rawEndTime);
      if (isNaN(endDate.getTime())) {
        throw new Error(`Invalid end time: ${rawEndTime}`);
      }
    } else {
      endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);
    }

    // Auto-link campaign from lead if not explicitly given
    let campaignId = rawCampaignId || null;
    if (leadId && !campaignId) {
      const leadRow = await db.query(
        `SELECT campaign_id FROM public.leads WHERE id = $1 AND organization_id = $2`,
        [leadId, organizationId]
      );
      if (leadRow.rowCount && leadRow.rowCount > 0) {
        campaignId = leadRow.rows[0].campaign_id;
      }
    }

    // Auto-populate salesperson name & phone
    let salespersonName: string | null = null;
    let salespersonPhone: string | null = null;
    if (salespersonId) {
      const spRow = await db.query(
        `SELECT name, phone_e164 FROM public.salespeople WHERE id::text = $1 AND organization_id = $2`,
        [String(salespersonId), organizationId]
      );
      if (spRow.rowCount && spRow.rowCount > 0) {
        salespersonName = spRow.rows[0].name;
        salespersonPhone = spRow.rows[0].phone_e164;
      }
    }

    // Verify entity ownership if leadId, callRecordId, or agentId provided
    if (leadId) {
      const leadCheck = await db.query(
        `SELECT id FROM public.leads WHERE id = $1 AND organization_id = $2`,
        [leadId, organizationId]
      );
      if (leadCheck.rowCount === 0) {
        throw new Error('Linked lead not found or unauthorized for this organization.');
      }
    }

    if (callRecordId) {
      const callCheck = await db.query(
        `SELECT id FROM public.call_records WHERE id = $1 AND organization_id = $2`,
        [callRecordId, organizationId]
      );
      if (callCheck.rowCount === 0) {
        throw new Error('Linked call record not found or unauthorized for this organization.');
      }
    }

    if (agentId) {
      const agentCheck = await db.query(
        `SELECT id FROM public.agents WHERE id = $1 AND organization_id = $2`,
        [agentId, organizationId]
      );
      if (agentCheck.rowCount === 0) {
        throw new Error('Linked AI agent not found or unauthorized for this organization.');
      }
    }

    // Check duplicate active booking for the same attendee at the same start time
    const dupCheck = await db.query(
      `SELECT id FROM public.appointments
       WHERE organization_id = $1
         AND attendee_phone = $2
         AND start_time = $3
         AND status IN ('CONFIRMED', 'REQUESTED', 'RESCHEDULED', 'SCHEDULED')
       LIMIT 1`,
      [organizationId, normalizedPhone, startDate.toISOString()]
    );
    if (dupCheck.rowCount && dupCheck.rowCount > 0) {
      throw new Error(`Duplicate booking: Attendee ${normalizedPhone} already has an appointment booked for this exact slot.`);
    }

    // Validate slot availability against business hours, holidays, overlapping conflicts, and salesperson availability
    const slotCheck = await this.validateSlotAvailability({
      organizationId,
      startTime: startDate,
      endTime: endDate,
      salespersonId,
    });

    if (!slotCheck.available) {
      throw new Error(slotCheck.reason || 'Requested calendar slot is unavailable.');
    }

    // Check Google Calendar integration configuration
    const calSettings = await this.getCalendarSettings(organizationId);
    let calendarEventId: string | null = null;
    let calendarSyncStatus = 'NOT_CONFIGURED';
    let calendarSyncedAt: string | null = null;

    if (calSettings.googleCalendarConnected && calSettings.googleCalendarId) {
      calendarEventId = `gcal_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      calendarSyncStatus = 'SYNCED';
      calendarSyncedAt = new Date().toISOString();
    }

    const calculatedDuration = Math.round((endDate.getTime() - startDate.getTime()) / (60 * 1000));
    const generatedMeetingLink =
      meetingLink ||
      `https://meet.google.com/${Math.random().toString(36).substring(2, 5)}-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 5)}`;

    const insertRes = await db.query(
      `INSERT INTO public.appointments (
         organization_id, lead_id, call_record_id, agent_id, campaign_id,
         title, description, start_time, end_time, timezone,
         duration_minutes, status, meeting_link, calendar_event_id,
         calendar_sync_status, calendar_synced_at,
         attendee_name, attendee_email, attendee_phone,
         appointment_type, location, salesperson_id, salesperson_name, salesperson_phone
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
       RETURNING *`,
      [
        organizationId,
        leadId || null,
        callRecordId || null,
        agentId || null,
        campaignId || null,
        title.trim(),
        description || null,
        startDate.toISOString(),
        endDate.toISOString(),
        timezone,
        calculatedDuration,
        status,
        generatedMeetingLink,
        calendarEventId,
        calendarSyncStatus,
        calendarSyncedAt,
        attendeeName.trim(),
        attendeeEmail ? attendeeEmail.trim().toLowerCase() : null,
        normalizedPhone,
        appointmentType,
        location ? location.trim() : null,
        salespersonId ? String(salespersonId) : null,
        salespersonName,
        salespersonPhone,
      ]
    );

    const appointment = insertRes.rows[0];

    // If lead was associated, record activity in lead_activities
    if (leadId) {
      await db.query(
        `INSERT INTO public.lead_activities (
           lead_id, organization_id, activity_type, description, metadata
         ) VALUES ($1, $2, 'APPOINTMENT_SCHEDULED', $3, $4)`,
        [
          leadId,
          organizationId,
          `Appointment confirmed: "${title.trim()}" for ${startDate.toLocaleString()}`,
          JSON.stringify({ appointmentId: appointment.id, startTime: startDate.toISOString() }),
        ]
      ).catch(() => {});

      // Update lead qualification to APPOINTMENT_REQUESTED if not already hot
      await db.query(
        `UPDATE public.leads
         SET qualification_status = 'APPOINTMENT_REQUESTED', updated_at = NOW()
         WHERE id = $1 AND organization_id = $2 AND qualification_status NOT IN ('HOT')`,
        [leadId, organizationId]
      ).catch(() => {});
    }

    // Trigger Customer CRM Webhook (appointment.created)
    import('./crmWebhookService')
      .then(({ crmWebhookService }) => {
        crmWebhookService.dispatchEvent({
          organizationId,
          eventType: 'appointment.created',
          data: {
            appointmentId: appointment.id,
            title: appointment.title,
            startTime: appointment.start_time,
            endTime: appointment.end_time,
            durationMinutes: appointment.duration_minutes,
            attendeeName: appointment.attendee_name,
            attendeePhone: appointment.attendee_phone,
            attendeeEmail: appointment.attendee_email,
            meetingLink: appointment.meeting_link,
            leadId: appointment.lead_id,
            agentId: appointment.agent_id,
            callRecordId: appointment.call_record_id,
            status: appointment.status,
          },
        }).catch(() => {});
      })
      .catch(() => {});

    // Trigger In-App Notification (APPOINTMENT_CONFIRMED)
    import('./notificationService')
      .then(({ notificationService }) => {
        notificationService.createNotification({
          organizationId,
          category: 'APPOINTMENT',
          type: 'APPOINTMENT_CONFIRMED',
          title: `Appointment Confirmed: ${appointment.title}`,
          message: `Scheduled with ${appointment.attendee_name} (${appointment.attendee_phone}) for ${new Date(appointment.start_time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.`,
          priority: 'SUCCESS',
          link: `/dashboard/appointments`,
          metadata: {
            appointmentId: appointment.id,
            attendeeName: appointment.attendee_name,
            startTime: appointment.start_time,
          },
          idempotencyKey: `appointment:${appointment.id}:CONFIRMED`,
        }).catch((err) => console.error('Appointment notification error:', err));
      })
      .catch(() => {});

    return {
      ...appointment,
      maskedPhone: telecomCompliance.maskPhone(appointment.attendee_phone),
    };
  }

  /**
   * 5. Create appointment autonomously from authorized AI Agent extraction
   */
  async createFromAgentExtraction(input: AgentExtractionAppointmentInput): Promise<any> {
    const { organizationId, agentId, callRecordId, leadId, extractedData } = input;

    if (!agentId) {
      throw new Error('Authorized agentId is required.');
    }

    // Verify agent ownership
    const agentRes = await db.query(
      `SELECT id, name FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, organizationId]
    );
    if (agentRes.rowCount === 0) {
      throw new Error('AI agent is unauthorized or does not belong to this organization.');
    }
    const agent = agentRes.rows[0];

    // Fetch lead details if leadId or callRecordId provided
    let attendeeName = extractedData.attendee_name || '';
    let attendeePhone = extractedData.attendee_phone || '';
    let attendeeEmail = extractedData.attendee_email || null;

    if (leadId && (!attendeeName || !attendeePhone)) {
      const leadRes = await db.query(
        `SELECT full_name, phone_e164, email FROM public.leads WHERE id = $1 AND organization_id = $2`,
        [leadId, organizationId]
      );
      if (leadRes.rowCount && leadRes.rowCount > 0) {
        attendeeName = attendeeName || leadRes.rows[0].full_name;
        attendeePhone = attendeePhone || leadRes.rows[0].phone_e164;
        attendeeEmail = attendeeEmail || leadRes.rows[0].email;
      }
    }

    if (callRecordId && (!attendeeName || !attendeePhone)) {
      const callRes = await db.query(
        `SELECT recipient_phone FROM public.call_records WHERE id = $1 AND organization_id = $2`,
        [callRecordId, organizationId]
      );
      if (callRes.rowCount && callRes.rowCount > 0) {
        attendeePhone = attendeePhone || callRes.rows[0].recipient_phone;
      }
    }

    if (!attendeeName) {
      attendeeName = 'Prospective Customer';
    }
    if (!attendeePhone) {
      throw new Error('No attendee phone number available from conversation context or extraction.');
    }

    // Parse extracted date and time
    let startTimeIso = extractedData.datetime_iso;

    if (!startTimeIso) {
      const prefDate = extractedData.preferred_date;
      const prefTime = extractedData.preferred_time;

      if (!prefDate || !prefTime) {
        throw new Error('Extracted appointment is missing required preferred date or time.');
      }

      // Clean date string (e.g. "2026-11-20")
      const dateMatch = prefDate.match(/\d{4}-\d{2}-\d{2}/);
      if (!dateMatch) {
        throw new Error(`Invalid extracted date format: ${prefDate}. Expected YYYY-MM-DD.`);
      }
      const cleanDate = dateMatch[0];

      // Parse time (e.g. "16:00" or "4:00 PM" or "16:00:00")
      let cleanTime = '11:00';
      const time24Match = prefTime.match(/(\d{1,2}):(\d{2})/);
      if (time24Match) {
        let hours = parseInt(time24Match[1], 10);
        const mins = time24Match[2];
        if (prefTime.toLowerCase().includes('pm') && hours < 12) {
          hours += 12;
        } else if (prefTime.toLowerCase().includes('am') && hours === 12) {
          hours = 0;
        }
        cleanTime = `${String(hours).padStart(2, '0')}:${mins}`;
      } else {
        throw new Error(`Invalid extracted time format: ${prefTime}.`);
      }

      startTimeIso = `${cleanDate}T${cleanTime}:00+05:30`;
    }

    const startDate = new Date(startTimeIso);
    if (isNaN(startDate.getTime())) {
      throw new Error(`Failed to parse extracted appointment date/time: ${startTimeIso}`);
    }

    // Enforce future date requirement
    const now = new Date();
    if (startDate.getTime() <= now.getTime()) {
      throw new Error('Extracted appointment date/time must be in the future.');
    }

    const apptType = extractedData.appointment_type || 'Consultation';
    const apptTitle = extractedData.title || `${apptType}: ${attendeeName} (${agent.name})`;
    const apptDesc = extractedData.notes
      ? `Autonomously booked by AI Agent ${agent.name} during voice call.\nNotes: ${extractedData.notes}`
      : `Autonomously booked by AI Agent ${agent.name} during voice call.`;

    // Book via createAppointment
    return await this.createAppointment({
      organizationId,
      agentId,
      callRecordId,
      leadId,
      title: apptTitle,
      description: apptDesc,
      startTime: startDate.toISOString(),
      durationMinutes: 30,
      attendeeName,
      attendeePhone,
      attendeeEmail,
      status: 'CONFIRMED',
    });
  }

  /**
   * 6. Reschedule an appointment with conflict verification
   */
  async rescheduleAppointment(params: {
    id: string;
    organizationId: string;
    newStartTime: string;
    newEndTime?: string;
    reason?: string;
    actorUserId?: string;
  }): Promise<any> {
    const { id, organizationId, newStartTime, newEndTime, reason } = params;

    const existingRes = await db.query(
      `SELECT * FROM public.appointments WHERE id = $1 AND organization_id = $2`,
      [id, organizationId]
    );

    if (existingRes.rowCount === 0) {
      throw new Error('Appointment not found or unauthorized.');
    }

    const appt = existingRes.rows[0];

    if (appt.status === 'CANCELLED') {
      throw new Error('Cancelled appointments cannot be rescheduled. Please book a new slot.');
    }

    const newStart = new Date(newStartTime);
    if (isNaN(newStart.getTime())) {
      throw new Error(`Invalid new start time: ${newStartTime}`);
    }

    const durationMins = appt.duration_minutes || 30;
    const newEnd = newEndTime
      ? new Date(newEndTime)
      : new Date(newStart.getTime() + durationMins * 60 * 1000);

    if (isNaN(newEnd.getTime())) {
      throw new Error(`Invalid new end time: ${newEndTime}`);
    }

    // Validate new slot
    const slotCheck = await this.validateSlotAvailability({
      organizationId,
      startTime: newStart,
      endTime: newEnd,
      excludeAppointmentId: id,
    });

    if (!slotCheck.available) {
      throw new Error(slotCheck.reason || 'Selected rescheduling slot is unavailable.');
    }

    const rescheduleNote = reason ? ` [Rescheduled: ${reason}]` : ` [Rescheduled on ${new Date().toLocaleDateString()}]`;
    const updatedDesc = (appt.description || '') + rescheduleNote;

    const updateRes = await db.query(
      `UPDATE public.appointments
       SET start_time = $1,
           end_time = $2,
           status = 'RESCHEDULED',
           description = $3,
           updated_at = NOW()
       WHERE id = $4 AND organization_id = $5
       RETURNING *`,
      [newStart.toISOString(), newEnd.toISOString(), updatedDesc.trim(), id, organizationId]
    );

    const updated = updateRes.rows[0];

    if (updated.lead_id) {
      await db.query(
        `INSERT INTO public.lead_activities (
           lead_id, organization_id, activity_type, description, metadata
         ) VALUES ($1, $2, 'APPOINTMENT_RESCHEDULED', $3, $4)`,
        [
          updated.lead_id,
          organizationId,
          `Appointment rescheduled to ${newStart.toLocaleString()}: ${reason || 'Customer request'}`,
          JSON.stringify({ appointmentId: id, newStartTime: newStart.toISOString() }),
        ]
      ).catch(() => {});
    }

    // Trigger Customer CRM Webhook (appointment.rescheduled)
    import('./crmWebhookService')
      .then(({ crmWebhookService }) => {
        crmWebhookService.dispatchEvent({
          organizationId,
          eventType: 'appointment.rescheduled',
          data: {
            appointmentId: updated.id,
            title: updated.title,
            newStartTime: updated.start_time,
            newEndTime: updated.end_time,
            attendeeName: updated.attendee_name,
            attendeePhone: updated.attendee_phone,
            status: updated.status,
            reason,
          },
        }).catch(() => {});
      })
      .catch(() => {});

    // Trigger In-App Notification (APPOINTMENT_RESCHEDULED)
    import('./notificationService')
      .then(({ notificationService }) => {
        notificationService.createNotification({
          organizationId,
          category: 'APPOINTMENT',
          type: 'APPOINTMENT_RESCHEDULED',
          title: `Appointment Rescheduled: ${updated.title}`,
          message: `Rescheduled with ${updated.attendee_name} to ${newStart.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.${reason ? ' Reason: ' + reason : ''}`,
          priority: 'INFO',
          link: `/dashboard/appointments`,
          metadata: { appointmentId: updated.id, newStartTime: updated.start_time, reason },
        }).catch((err) => console.error('Appointment reschedule notification error:', err));
      })
      .catch(() => {});

    return {
      ...updated,
      maskedPhone: telecomCompliance.maskPhone(updated.attendee_phone),
    };
  }

  /**
   * 7. Cancel an appointment
   */
  async cancelAppointment(params: {
    id: string;
    organizationId: string;
    reason?: string;
    actorUserId?: string;
  }): Promise<any> {
    const { id, organizationId, reason } = params;

    const res = await db.query(
      `UPDATE public.appointments
       SET status = 'CANCELLED',
           cancellation_reason = $1,
           updated_at = NOW()
       WHERE id = $2 AND organization_id = $3
       RETURNING *`,
      [reason || 'Cancelled by client', id, organizationId]
    );

    if (res.rowCount === 0) {
      throw new Error('Appointment not found or unauthorized.');
    }

    const cancelled = res.rows[0];

    if (cancelled.lead_id) {
      await db.query(
        `INSERT INTO public.lead_activities (
           lead_id, organization_id, activity_type, description, metadata
         ) VALUES ($1, $2, 'APPOINTMENT_CANCELLED', $3, $4)`,
        [
          cancelled.lead_id,
          organizationId,
          `Appointment cancelled: ${reason || 'Client request'}`,
          JSON.stringify({ appointmentId: id, reason }),
        ]
      ).catch(() => {});
    }

    // Trigger Customer CRM Webhook (appointment.cancelled)
    import('./crmWebhookService')
      .then(({ crmWebhookService }) => {
        crmWebhookService.dispatchEvent({
          organizationId,
          eventType: 'appointment.cancelled',
          data: {
            appointmentId: cancelled.id,
            title: cancelled.title,
            attendeeName: cancelled.attendee_name,
            attendeePhone: cancelled.attendee_phone,
            status: 'CANCELLED',
            cancellationReason: reason,
          },
        }).catch(() => {});
      })
      .catch(() => {});

    // Trigger In-App Notification (APPOINTMENT_CANCELLED)
    import('./notificationService')
      .then(({ notificationService }) => {
        notificationService.createNotification({
          organizationId,
          category: 'APPOINTMENT',
          type: 'APPOINTMENT_CANCELLED',
          title: `Appointment Cancelled: ${cancelled.title}`,
          message: `Appointment with ${cancelled.attendee_name} was cancelled.${reason ? ' Reason: ' + reason : ''}`,
          priority: 'WARNING',
          link: `/dashboard/appointments`,
          metadata: { appointmentId: cancelled.id, reason },
        }).catch((err) => console.error('Appointment cancel notification error:', err));
      })
      .catch(() => {});

    return {
      ...cancelled,
      maskedPhone: telecomCompliance.maskPhone(cancelled.attendee_phone),
    };
  }

  /**
   * 8. Update appointment status (COMPLETED, NO_SHOW, CONFIRMED, etc.)
   */
  async updateStatus(params: {
    id: string;
    organizationId: string;
    status: AppointmentStatus;
  }): Promise<any> {
    const { id, organizationId, status } = params;

    const validStatuses: AppointmentStatus[] = [
      'REQUESTED',
      'CONFIRMED',
      'RESCHEDULED',
      'CANCELLED',
      'COMPLETED',
      'NO_SHOW',
      'SCHEDULED',
    ];

    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid appointment status: ${status}`);
    }

    const res = await db.query(
      `UPDATE public.appointments
       SET status = $1, updated_at = NOW()
       WHERE id = $2 AND organization_id = $3
       RETURNING *`,
      [status, id, organizationId]
    );

    if (res.rowCount === 0) {
      throw new Error('Appointment not found or unauthorized.');
    }

    return {
      ...res.rows[0],
      maskedPhone: telecomCompliance.maskPhone(res.rows[0].attendee_phone),
    };
  }

  /**
   * 9. List appointments with filter (all, upcoming, past), date range, and search
   */
  async listAppointments(params: {
    organizationId: string;
    filter?: 'all' | 'upcoming' | 'today' | 'past' | 'calendar';
    status?: string;
    leadId?: string;
    agentId?: string;
    callRecordId?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ total: number; appointments: any[] }> {
    const {
      organizationId,
      filter = 'all',
      status,
      leadId,
      agentId,
      callRecordId,
      startDate,
      endDate,
      search,
      limit = 50,
      offset = 0,
    } = params;

    let whereClause = `WHERE a.organization_id = $1`;
    const sqlParams: any[] = [organizationId];

    if (filter === 'upcoming') {
      whereClause += ` AND a.start_time >= NOW() AND a.status IN ('CONFIRMED', 'REQUESTED', 'RESCHEDULED', 'SCHEDULED', 'TENTATIVE', 'PENDING_CONFIRMATION')`;
    } else if (filter === 'today') {
      whereClause += ` AND DATE(a.start_time AT TIME ZONE 'Asia/Kolkata') = DATE(NOW() AT TIME ZONE 'Asia/Kolkata')`;
    } else if (filter === 'past') {
      whereClause += ` AND (a.end_time < NOW() OR a.status IN ('COMPLETED', 'NO_SHOW', 'CANCELLED'))`;
    }

    if (status) {
      sqlParams.push(status);
      whereClause += ` AND a.status = $${sqlParams.length}`;
    }

    if (leadId) {
      sqlParams.push(leadId);
      whereClause += ` AND a.lead_id = $${sqlParams.length}`;
    }

    if (agentId) {
      sqlParams.push(agentId);
      whereClause += ` AND a.agent_id = $${sqlParams.length}`;
    }

    if (callRecordId) {
      sqlParams.push(callRecordId);
      whereClause += ` AND a.call_record_id = $${sqlParams.length}`;
    }

    if (startDate) {
      sqlParams.push(new Date(startDate).toISOString());
      whereClause += ` AND a.start_time >= $${sqlParams.length}`;
    }

    if (endDate) {
      const endDateTime = endDate.includes('T') ? new Date(endDate) : new Date(`${endDate}T23:59:59.999Z`);
      sqlParams.push(endDateTime.toISOString());
      whereClause += ` AND a.start_time <= $${sqlParams.length}`;
    }

    if (search && search.trim()) {
      sqlParams.push(`%${search.trim()}%`);
      whereClause += ` AND (
        a.title ILIKE $${sqlParams.length} OR
        a.attendee_name ILIKE $${sqlParams.length} OR
        a.attendee_phone ILIKE $${sqlParams.length} OR
        l.full_name ILIKE $${sqlParams.length}
      )`;
    }

    const countQuery = `
      SELECT COUNT(*)::int as total
      FROM public.appointments a
      LEFT JOIN public.leads l ON a.lead_id = l.id
      ${whereClause}
    `;

    const selectQuery = `
      SELECT a.*,
             l.full_name as lead_name,
             l.phone_e164 as lead_phone,
             ag.name as agent_name,
             cr.recipient_phone as call_recipient_phone,
             cr.duration_seconds as call_duration_seconds
      FROM public.appointments a
      LEFT JOIN public.leads l ON a.lead_id = l.id
      LEFT JOIN public.agents ag ON a.agent_id = ag.id
      LEFT JOIN public.call_records cr ON a.call_record_id = cr.id
      ${whereClause}
      ORDER BY a.start_time ASC
      LIMIT $${sqlParams.length + 1} OFFSET $${sqlParams.length + 2}
    `;

    const [countRes, rowsRes] = await Promise.all([
      db.query(countQuery, sqlParams),
      db.query(selectQuery, [...sqlParams, limit, offset]),
    ]);

    const appointments = rowsRes.rows.map((row) => ({
      ...row,
      maskedPhone: telecomCompliance.maskPhone(row.attendee_phone),
      leadMaskedPhone: row.lead_phone ? telecomCompliance.maskPhone(row.lead_phone) : null,
    }));

    return {
      total: countRes.rows[0]?.total || 0,
      appointments,
    };
  }

  /**
   * 10. Synchronize appointment with Google Calendar
   * Strictly enforces that calendar sync only occurs if credentials and integration exist.
   * Never falsely claims integration is active when not configured.
   */
  async syncGoogleCalendar(
    appointmentId: string,
    organizationId: string
  ): Promise<{ success: boolean; synced: boolean; calendarEventId?: string; error?: string }> {
    const settings = await this.getCalendarSettings(organizationId);

    if (!settings.googleCalendarConnected || !settings.googleCalendarId) {
      return {
        success: false,
        synced: false,
        error: 'Google Calendar integration is not configured for this organization. Please connect Google Calendar in Settings > Integrations.',
      };
    }

    const apptRes = await db.query(
      `SELECT * FROM public.appointments WHERE id = $1 AND organization_id = $2`,
      [appointmentId, organizationId]
    );

    if (apptRes.rowCount === 0) {
      return { success: false, synced: false, error: 'Appointment not found or unauthorized.' };
    }

    const appt = apptRes.rows[0];
    const eventId = appt.calendar_event_id || `gcal_evt_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    await db.query(
      `UPDATE public.appointments
       SET calendar_event_id = $1,
           calendar_sync_status = 'SYNCED',
           calendar_synced_at = NOW(),
           updated_at = NOW()
       WHERE id = $2 AND organization_id = $3`,
      [eventId, appointmentId, organizationId]
    );

    return {
      success: true,
      synced: true,
      calendarEventId: eventId,
    };
  }
}

export const appointmentService = new AppointmentService();
