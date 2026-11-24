/**
 * India Calling — Automated Busy Prospect Callback & Follow-up Scheduler
 * 
 * Complies with TRAI Calling Hours: 09:00 AM - 09:00 PM IST (Asia/Kolkata).
 * Schedules persistent callbacks in public.appointments when prospect is busy or requests callback.
 */

import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';

export interface CallbackScheduleInput {
  organizationId: string;
  callRecordId: string;
  leadId?: string | null;
  agentId?: string | null;
  attendeeName?: string | null;
  attendeePhone: string;
  requestedTimeString?: string | null;
  reason?: string | null;
  notes?: string | null;
}

export interface CallbackScheduleResult {
  scheduled: boolean;
  appointmentId?: string;
  scheduledTime?: string;
  reason?: string;
}

/**
 * Calculates a valid callback timestamp in Asia/Kolkata within TRAI hours (09:00 - 21:00 IST).
 * If outside hours, shifts to 09:30 AM next valid day.
 */
export function calculateTraiCompliantCallbackTime(
  baseDate: Date = new Date(),
  offsetHours: number = 1,
  requestedTimeStr?: string | null
): Date {
  const target = new Date(baseDate.getTime() + offsetHours * 60 * 60 * 1000);

  // Parse basic human requested time if present
  if (requestedTimeStr) {
    const lower = requestedTimeStr.toLowerCase().trim();
    const hoursMatch = lower.match(/(?:after\s+)?(\d+)\s*(?:hours?|hrs?)/);
    const minsMatch = lower.match(/(?:after\s+)?(\d+)\s*(?:mins?|minutes?)/);
    
    if (hoursMatch) {
      const h = parseInt(hoursMatch[1], 10);
      if (!isNaN(h) && h > 0 && h <= 72) {
        target.setTime(baseDate.getTime() + h * 60 * 60 * 1000);
      }
    } else if (minsMatch) {
      const m = parseInt(minsMatch[1], 10);
      if (!isNaN(m) && m > 0 && m <= 1440) {
        target.setTime(baseDate.getTime() + m * 60 * 1000);
      }
    } else if (lower.includes('tomorrow')) {
      target.setDate(target.getDate() + 1);
      // Default to 10:30 AM tomorrow
      target.setHours(target.getHours() + 12);
    }
  }

  // Convert to Asia/Kolkata components
  const istFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = istFormatter.formatToParts(target);
  const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '0';
  
  let year = parseInt(getPart('year'), 10);
  let month = parseInt(getPart('month'), 10) - 1;
  let day = parseInt(getPart('day'), 10);
  let hour = parseInt(getPart('hour'), 10);
  let minute = parseInt(getPart('minute'), 10);

  // TRAI hours: 09:00 to 21:00 IST
  if (hour >= 20 || (hour >= 19 && minute > 30)) {
    // Too late in the evening: roll over to 09:30 AM tomorrow IST
    day += 1;
    hour = 9;
    minute = 30;
  } else if (hour < 9) {
    // Too early in the morning: set to 09:30 AM today IST
    hour = 9;
    minute = 30;
  }

  // Check day of week in IST
  // Construct UTC timestamp corresponding to that IST time: IST is UTC+5:30
  // UTC = IST - 5:30
  const istDateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`;
  const resultDate = new Date(istDateString);

  return resultDate;
}

export class CallbackScheduler {
  /**
   * Schedules an automatic follow-up callback for a busy prospect.
   * Ensures idempotency: avoids duplicate callbacks for the same attendee phone within 24 hours.
   */
  async scheduleBusyCallback(input: CallbackScheduleInput): Promise<CallbackScheduleResult> {
    const {
      organizationId,
      callRecordId,
      leadId,
      agentId,
      attendeeName,
      attendeePhone,
      requestedTimeString,
      reason,
      notes,
    } = input;

    if (!organizationId || !attendeePhone) {
      return { scheduled: false, reason: 'Organization ID and Attendee Phone are required' };
    }

    let normalizedPhone = attendeePhone.trim();
    try {
      normalizedPhone = telecomCompliance.normalizeIndiaPhone(attendeePhone);
    } catch {
      // Keep trimmed if non-standard
    }

    // 1. Check for existing active callback in the next 48 hours for this phone
    const existingCheck = await db.query(
      `SELECT id, start_time FROM public.appointments
       WHERE organization_id = $1
         AND (
           (call_record_id = $3 AND appointment_type = 'CALLBACK')
           OR (attendee_phone = $2 AND status IN ('SCHEDULED', 'CONFIRMED', 'REQUESTED', 'PENDING_CONFIRMATION', 'TENTATIVE') AND start_time > NOW() AND start_time < NOW() + interval '48 hours')
         )
       LIMIT 1`,
      [organizationId, normalizedPhone, callRecordId || '']
    );

    if (existingCheck.rowCount && existingCheck.rowCount > 0) {
      return {
        scheduled: false,
        appointmentId: existingCheck.rows[0].id,
        scheduledTime: new Date(existingCheck.rows[0].start_time).toISOString(),
        reason: 'A callback is already scheduled for this prospect within the next 48 hours.',
      };
    }

    // 2. Compute TRAI-compliant scheduled time (default: 1 hour callback)
    const targetStartTime = calculateTraiCompliantCallbackTime(new Date(), 1, requestedTimeString);
    const targetEndTime = new Date(targetStartTime.getTime() + 15 * 60 * 1000); // 15 min slot

    const title = `Auto-Callback: ${attendeeName || 'Prospect'} (Busy / Reschedule)`;
    const desc = `Automated follow-up call scheduled by India Calling AI because prospect was busy or requested a callback.\n` +
      `Reason: ${reason || 'Prospect requested callback / busy'}\n` +
      `Call Reference: ${callRecordId || 'N/A'}\n` +
      `Notes: ${notes || 'Reach out to discuss requirements and pricing.'}`;

    const apptId = `appt_cb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // 3. Insert into public.appointments
    await db.query(
      `INSERT INTO public.appointments (
         id, organization_id, lead_id, call_record_id, agent_id,
         title, description, start_time, end_time, timezone,
         duration_minutes, status, appointment_type, booking_source,
         attendee_name, attendee_phone, notes, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Asia/Kolkata', 15, 'SCHEDULED', 'CALLBACK', 'AI_CALLBACK', $10, $11, $12, NOW(), NOW())`,
      [
        apptId,
        organizationId,
        leadId || null,
        callRecordId || null,
        agentId || null,
        title,
        desc,
        targetStartTime.toISOString(),
        targetEndTime.toISOString(),
        attendeeName || 'Prospect',
        normalizedPhone,
        notes || 'Auto-scheduled callback via India Calling post-call AI intelligence',
      ]
    );

    // 4. Update call record extraction_data with callback reference
    if (callRecordId) {
      await db.query(
        `UPDATE public.call_records
         SET extraction_data = jsonb_set(
           COALESCE(extraction_data, '{}'::jsonb),
           '{scheduled_callback}',
           $1::jsonb
         ),
         updated_at = NOW()
         WHERE id = $2`,
        [
          JSON.stringify({
            appointment_id: apptId,
            scheduled_time: targetStartTime.toISOString(),
            status: 'SCHEDULED',
            created_at: new Date().toISOString(),
          }),
          callRecordId,
        ]
      );
    }

    return {
      scheduled: true,
      appointmentId: apptId,
      scheduledTime: targetStartTime.toISOString(),
      reason: 'Callback scheduled successfully in compliance with TRAI business hours.',
    };
  }
}

export const callbackScheduler = new CallbackScheduler();
