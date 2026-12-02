import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { auditService } from '@/lib/services/auditService';
import { INDIAN_PUBLIC_HOLIDAYS } from '@/lib/services/indianCalendarService';

export type CallingCategory = 'TRANSACTIONAL' | 'SERVICE_IMPLICIT' | 'SERVICE_EXPLICIT' | 'PROMOTIONAL';

export interface ComplianceSettings {
  id: string;
  organizationId: string;
  dltEntityId: string | null;
  dltTelemarketerId: string | null;
  dltHeaderId: string | null;
  dltRegistrationStatus: 'REGISTERED' | 'PENDING' | 'NOT_REGISTERED' | 'EXEMPT_INTERNAL';
  aiDisclosureEnabled: boolean;
  aiDisclosureText: string;
  callRecordingNoticeEnabled: boolean;
  callRecordingNoticeText: string;
  recordingConsentMode: 'MANDATORY_NOTICE' | 'EXPLICIT_OPT_IN';
  defaultCallingCategory: CallingCategory;
  enforceTraiHours: boolean;
  sundayCallingEnabled: boolean;
  nationalHolidaysRestricted: boolean;
  dataRetentionDays: number;
  telephonyCdrStatutoryRetentionDays: number;
  dpdpDpoContact: string | null;
  legalDisclaimerAcknowledged: boolean;
  regulatoryReviewFlagged: boolean;
  regulatoryReviewNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EligibilityResult {
  isEligible: boolean;
  status:
    | 'ELIGIBLE'
    | 'BLOCKED_DND'
    | 'BLOCKED_NO_CONSENT'
    | 'BLOCKED_TIME_WINDOW'
    | 'BLOCKED_HOLIDAY'
    | 'BLOCKED_SUNDAY'
    | 'BLOCKED_DLT_MISSING';
  reason: string;
  details: {
    phone: string;
    normalizedPhone: string;
    category: CallingCategory;
    currentIstTime: string;
    permittedTimeWindow: string;
    nextPermittedWindow?: string;
    dndSuppressed: boolean;
    consentStatus: string;
    consentSource?: string | null;
    holidayRestricted: boolean;
    holidayName?: string;
    dltStatus: string;
    regulatoryDisclaimer: string;
  };
}

export class ComplianceService {
  /**
   * Statutory disclaimer: India Calling compliance engine enforces automated technical guardrails
   * but does not constitute legal certification or professional counsel.
   */
  public readonly REGULATORY_DISCLAIMER =
    'India Calling regulatory controls provide automated administrative safeguards under TRAI (TCCCPR 2018) ' +
    'and DPDP Act 2023 guidelines. Software verification does not constitute legal certification. ' +
    'Organizations must verify their DLT headers, telemarketer registrations, and consent artifacts with their legal counsel.';

  /**
   * 1. Get Organization Compliance Settings (Auto-provisions defaults if missing)
   */
  async getSettings(organizationId: string): Promise<ComplianceSettings> {
    const res = await db.query(
      `SELECT * FROM public.organization_compliance_settings WHERE organization_id = $1`,
      [organizationId]
    );

    if ((res.rowCount ?? 0) > 0) {
      return this.mapSettingsRow(res.rows[0]);
    }

    // Insert default compliant settings
    const insertRes = await db.query(
      `INSERT INTO public.organization_compliance_settings (
         organization_id, dlt_registration_status, ai_disclosure_enabled,
         ai_disclosure_text, call_recording_notice_enabled, call_recording_notice_text,
         recording_consent_mode, default_calling_category, enforce_trai_hours,
         sunday_calling_enabled, national_holidays_restricted, data_retention_days,
         telephony_cdr_statutory_retention_days, legal_disclaimer_acknowledged
       ) VALUES (
         $1, 'PENDING', true,
         'Namaste, this is an automated AI calling assistant from {{organization_name}}.',
         true,
         'This call is recorded for quality, service training, and regulatory compliance purposes.',
         'MANDATORY_NOTICE', 'SERVICE_IMPLICIT', true, false, true, 180, 730, true
       )
       ON CONFLICT (organization_id) DO UPDATE SET updated_at = NOW()
       RETURNING *`,
      [organizationId]
    );

    return this.mapSettingsRow(insertRes.rows[0]);
  }

  /**
   * 2. Update Organization Compliance Settings
   * Enforces mandatory safeguards: User cannot disable AI disclosure or statutory TRAI hours.
   */
  async updateSettings(
    organizationId: string,
    updates: Partial<ComplianceSettings>,
    actorUserId?: string
  ): Promise<ComplianceSettings> {
    // Mandatory Legal Safeguards Validation:
    // Clients are strictly NOT permitted to disable mandatory safeguards.
    if (updates.aiDisclosureEnabled === false) {
      throw new Error(
        'Mandatory Legal Safeguard: AI assistant disclosure cannot be disabled under Indian consumer transparency guidelines.'
      );
    }
    if (updates.enforceTraiHours === false) {
      throw new Error(
        'Mandatory Legal Safeguard: TRAI / TCCCPR statutory calling hours cannot be bypassed.'
      );
    }
    if (updates.nationalHolidaysRestricted === false) {
      throw new Error(
        'Mandatory Legal Safeguard: Restrictions on gazetted national holidays cannot be disabled.'
      );
    }

    const current = await this.getSettings(organizationId);

    const updateFields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    const mapping: Record<string, string> = {
      dltEntityId: 'dlt_entity_id',
      dltTelemarketerId: 'dlt_telemarketer_id',
      dltHeaderId: 'dlt_header_id',
      dltRegistrationStatus: 'dlt_registration_status',
      aiDisclosureText: 'ai_disclosure_text',
      callRecordingNoticeEnabled: 'call_recording_notice_enabled',
      callRecordingNoticeText: 'call_recording_notice_text',
      recordingConsentMode: 'recording_consent_mode',
      defaultCallingCategory: 'default_calling_category',
      sundayCallingEnabled: 'sunday_calling_enabled',
      dataRetentionDays: 'data_retention_days',
      telephonyCdrStatutoryRetentionDays: 'telephony_cdr_statutory_retention_days',
      dpdpDpoContact: 'dpdp_dpo_contact',
      regulatoryReviewFlagged: 'regulatory_review_flagged',
      regulatoryReviewNotes: 'regulatory_review_notes',
    };

    for (const [key, col] of Object.entries(mapping)) {
      if ((updates as any)[key] !== undefined) {
        updateFields.push(`${col} = $${idx}`);
        values.push((updates as any)[key]);
        idx++;
      }
    }

    if (updateFields.length === 0) {
      return current;
    }

    updateFields.push(`updated_at = timezone('utc', now())`);
    values.push(organizationId);

    const queryStr = `
      UPDATE public.organization_compliance_settings
      SET ${updateFields.join(', ')}
      WHERE organization_id = $${idx}
      RETURNING *
    `;

    const res = await db.query(queryStr, values);
    const updated = this.mapSettingsRow(res.rows[0]);

    // Audit log
    await auditService.logAudit({
      organizationId,
      userId: actorUserId,
      action: 'UPDATE_COMPLIANCE_SETTINGS',
      resourceType: 'COMPLIANCE_SETTINGS',
      resourceId: updated.id,
      details: { updates },
    });

    return updated;
  }

  /**
   * 3. Evaluate Calling Eligibility before applicable outbound calls
   * Category-aware time windows, DND suppression list, explicit consent, holidays & DLT checks.
   */
  /**
   * Hard "never dial" check used by every manual/test dispatch path: the organization's
   * suppression (DND) list, leads marked DNC, and leads that revoked consent.
   * Returns null when the number may be dialled, otherwise a user-facing reason.
   */
  async getSuppressionBlock(
    organizationId: string,
    phone: string
  ): Promise<{ code: 'RECIPIENT_SUPPRESSED' | 'RECIPIENT_DNC' | 'CONSENT_REVOKED'; reason: string } | null> {
    let normalizedPhone = phone;
    try {
      normalizedPhone = telecomCompliance.normalizeIndiaPhone(phone);
    } catch {
      // fall through with the raw value; the dispatcher rejects invalid numbers separately
    }
    const supRes = await db.query(
      `SELECT reason FROM public.compliance_suppression_list
       WHERE organization_id = $1 AND (phone = $2 OR phone = $3) LIMIT 1`,
      [organizationId, normalizedPhone, phone]
    );
    if ((supRes.rowCount ?? 0) > 0) {
      const why = supRes.rows[0]?.reason ? ` (reason: ${supRes.rows[0].reason})` : '';
      return {
        code: 'RECIPIENT_SUPPRESSED',
        reason: `This number is on your organization's Do Not Call / suppression list${why}. The call was not placed.`,
      };
    }
    const leadRes = await db.query(
      `SELECT status, consent_status FROM public.leads
       WHERE organization_id = $1 AND (phone_e164 = $2 OR phone_e164 = $3)
       ORDER BY (status = 'DNC') DESC, (consent_status = 'REVOKED') DESC
       LIMIT 1`,
      [organizationId, normalizedPhone, phone]
    );
    const lead = leadRes.rows[0];
    if (lead?.status === 'DNC') {
      return { code: 'RECIPIENT_DNC', reason: 'This contact is marked Do Not Call. The call was not placed.' };
    }
    if (lead?.consent_status === 'REVOKED') {
      return { code: 'CONSENT_REVOKED', reason: 'This contact has revoked consent for calls. The call was not placed.' };
    }
    return null;
  }

  async checkCallingEligibility(
    organizationId: string,
    phone: string,
    categoryInput?: CallingCategory,
    date = new Date()
  ): Promise<EligibilityResult> {
    const settings = await this.getSettings(organizationId);
    const category: CallingCategory = categoryInput || settings.defaultCallingCategory;

    // 1. Normalize Phone Number
    let normalizedPhone: string;
    try {
      normalizedPhone = telecomCompliance.normalizeIndiaPhone(phone);
    } catch (err: any) {
      return {
        isEligible: false,
        status: 'BLOCKED_DND',
        reason: `Invalid Indian phone number: ${phone}`,
        details: {
          phone,
          normalizedPhone: phone,
          category,
          currentIstTime: 'INVALID',
          permittedTimeWindow: 'N/A',
          dndSuppressed: false,
          consentStatus: 'INVALID_NUMBER',
          holidayRestricted: false,
          dltStatus: settings.dltRegistrationStatus,
          regulatoryDisclaimer: this.REGULATORY_DISCLAIMER,
        },
      };
    }

    // 2. Check Suppression List (DND)
    const supRes = await db.query(
      `SELECT * FROM public.compliance_suppression_list WHERE organization_id = $1 AND phone = $2`,
      [organizationId, normalizedPhone]
    );
    const isSuppressed = (supRes.rowCount ?? 0) > 0;
    if (isSuppressed) {
      const sup = supRes.rows[0];
      return {
        isEligible: false,
        status: 'BLOCKED_DND',
        reason: `Recipient is on the Organization DND / Suppression List (Reason: ${sup.reason}).`,
        details: {
          phone,
          normalizedPhone,
          category,
          currentIstTime: this.getIstTimeFormatted(date),
          permittedTimeWindow: this.getTimeWindowForCategory(category),
          dndSuppressed: true,
          consentStatus: 'REVOKED',
          holidayRestricted: false,
          dltStatus: settings.dltRegistrationStatus,
          regulatoryDisclaimer: this.REGULATORY_DISCLAIMER,
        },
      };
    }

    // 3. Check Lead Record for DNC or Revoked Consent
    const leadRes = await db.query(
      `SELECT status, consent_status, consent_source FROM public.leads 
       WHERE organization_id = $1 AND (phone_e164 = $2 OR phone_e164 = $3)
       LIMIT 1`,
      [organizationId, normalizedPhone, phone]
    );

    let consentStatus = 'PENDING_CONSENT';
    let consentSource: string | null = null;

    if ((leadRes.rowCount ?? 0) > 0) {
      const lead = leadRes.rows[0];
      consentStatus = lead.consent_status || 'PENDING_CONSENT';
      consentSource = lead.consent_source || null;

      if (lead.status === 'DNC') {
        return {
          isEligible: false,
          status: 'BLOCKED_DND',
          reason: 'Lead is marked as Do Not Call (DNC). Outbound dialing is strictly prohibited.',
          details: {
            phone,
            normalizedPhone,
            category,
            currentIstTime: this.getIstTimeFormatted(date),
            permittedTimeWindow: this.getTimeWindowForCategory(category),
            dndSuppressed: true,
            consentStatus: 'REVOKED',
            consentSource,
            holidayRestricted: false,
            dltStatus: settings.dltRegistrationStatus,
            regulatoryDisclaimer: this.REGULATORY_DISCLAIMER,
          },
        };
      }

      if (lead.consent_status === 'REVOKED') {
        return {
          isEligible: false,
          status: 'BLOCKED_NO_CONSENT',
          reason: 'Lead has explicitly revoked consent for commercial outreach.',
          details: {
            phone,
            normalizedPhone,
            category,
            currentIstTime: this.getIstTimeFormatted(date),
            permittedTimeWindow: this.getTimeWindowForCategory(category),
            dndSuppressed: false,
            consentStatus: 'REVOKED',
            consentSource,
            holidayRestricted: false,
            dltStatus: settings.dltRegistrationStatus,
            regulatoryDisclaimer: this.REGULATORY_DISCLAIMER,
          },
        };
      }
    }

    // 4. Category-Based Consent Verification
    // PROMOTIONAL calls strictly require affirmative opt-in consent
    if (category === 'PROMOTIONAL' && consentStatus !== 'CONSENT_GRANTED') {
      return {
        isEligible: false,
        status: 'BLOCKED_NO_CONSENT',
        reason:
          'Promotional calling requires verified affirmative consent (CONSENT_GRANTED) under TRAI TCCCPR rules. No consent was recorded for this number.',
        details: {
          phone,
          normalizedPhone,
          category,
          currentIstTime: this.getIstTimeFormatted(date),
          permittedTimeWindow: '10:00 - 19:00 IST',
          dndSuppressed: false,
          consentStatus,
          consentSource,
          holidayRestricted: false,
          dltStatus: settings.dltRegistrationStatus,
          regulatoryDisclaimer: this.REGULATORY_DISCLAIMER,
        },
      };
    }

    // 5. Category-Specific Time Windows & Sunday Restrictions
    const timeWindowValidation = this.validateCategoryTimeWindow(category, date, settings);
    if (!timeWindowValidation.isPermitted) {
      return {
        isEligible: false,
        status: timeWindowValidation.status,
        reason: timeWindowValidation.reason,
        details: {
          phone,
          normalizedPhone,
          category,
          currentIstTime: timeWindowValidation.currentIstTime,
          permittedTimeWindow: timeWindowValidation.permittedWindow,
          nextPermittedWindow: timeWindowValidation.nextPermittedWindow,
          dndSuppressed: false,
          consentStatus,
          consentSource,
          holidayRestricted: timeWindowValidation.status === 'BLOCKED_HOLIDAY',
          holidayName: timeWindowValidation.holidayName,
          dltStatus: settings.dltRegistrationStatus,
          regulatoryDisclaimer: this.REGULATORY_DISCLAIMER,
        },
      };
    }

    // 6. DLT Registration Check (Warning for Promotional calls without DLT)
    if (category === 'PROMOTIONAL' && settings.dltRegistrationStatus === 'NOT_REGISTERED') {
      return {
        isEligible: false,
        status: 'BLOCKED_DLT_MISSING',
        reason:
          'Promotional calls require an active Principal Entity ID and registered Telemarketer Header on Indian Telecom DLT portals.',
        details: {
          phone,
          normalizedPhone,
          category,
          currentIstTime: this.getIstTimeFormatted(date),
          permittedTimeWindow: this.getTimeWindowForCategory(category),
          dndSuppressed: false,
          consentStatus,
          consentSource,
          holidayRestricted: false,
          dltStatus: settings.dltRegistrationStatus,
          regulatoryDisclaimer: this.REGULATORY_DISCLAIMER,
        },
      };
    }

    // All Checks Passed -> Eligible
    return {
      isEligible: true,
      status: 'ELIGIBLE',
      reason: 'Number is verified eligible for outbound calling under applicable compliance rules.',
      details: {
        phone,
        normalizedPhone,
        category,
        currentIstTime: this.getIstTimeFormatted(date),
        permittedTimeWindow: this.getTimeWindowForCategory(category),
        dndSuppressed: false,
        consentStatus,
        consentSource,
        holidayRestricted: false,
        dltStatus: settings.dltRegistrationStatus,
        regulatoryDisclaimer: this.REGULATORY_DISCLAIMER,
      },
    };
  }

  /**
   * Helper: Category-Specific Time Windows
   * Requirement: "Do not assume one calling window applies universally."
   * - PROMOTIONAL: 10:00 to 19:00 IST (TRAI TCCCPR Reg 12)
   * - SERVICE_EXPLICIT: 09:00 to 20:00 IST
   * - SERVICE_IMPLICIT: 08:00 to 21:00 IST
   * - TRANSACTIONAL: 24x7
   */
  private validateCategoryTimeWindow(
    category: CallingCategory,
    date: Date,
    settings: ComplianceSettings
  ): {
    isPermitted: boolean;
    status: 'ELIGIBLE' | 'BLOCKED_TIME_WINDOW' | 'BLOCKED_HOLIDAY' | 'BLOCKED_SUNDAY';
    reason: string;
    currentIstTime: string;
    permittedWindow: string;
    nextPermittedWindow?: string;
    holidayName?: string;
  } {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(date.getTime() + istOffsetMs);
    const hours = istDate.getUTCHours();
    const minutes = istDate.getUTCMinutes();
    const minutesFromMidnight = hours * 60 + minutes;
    const timeFormatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} IST`;

    // 1. National Holiday Check (Promotional & Service calls)
    if (category !== 'TRANSACTIONAL' && settings.nationalHolidaysRestricted) {
      const yyyy = istDate.getUTCFullYear();
      const mm = String(istDate.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(istDate.getUTCDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const holiday = INDIAN_PUBLIC_HOLIDAYS[dateStr];
      const mandatoryGazetted = ['Republic Day', 'Independence Day', 'Mahatma Gandhi Jayanti'];

      if (holiday && mandatoryGazetted.some((m) => holiday.includes(m))) {
        return {
          isPermitted: false,
          status: 'BLOCKED_HOLIDAY',
          holidayName: holiday,
          reason: `Outbound calling restricted on Gazetted National Holiday: ${holiday} (${dateStr}).`,
          currentIstTime: timeFormatted,
          permittedWindow: this.getTimeWindowForCategory(category),
        };
      }
    }

    // 2. Sunday Restriction (Promotional calls strictly restricted if sunday_calling_enabled is false)
    const dayOfWeek = istDate.getUTCDay(); // 0 = Sunday
    if (dayOfWeek === 0 && !settings.sundayCallingEnabled && category === 'PROMOTIONAL') {
      return {
        isPermitted: false,
        status: 'BLOCKED_SUNDAY',
        reason: 'Commercial promotional calls on Sundays are prohibited under policy and TRAI guidance.',
        currentIstTime: timeFormatted,
        permittedWindow: '10:00 - 19:00 IST (Monday - Saturday)',
        nextPermittedWindow: '10:00 IST Monday morning',
      };
    }

    // 3. Time Windows per Category:
    let minMinutes = 0;
    let maxMinutes = 1440;
    let permittedWindow = '24 Hours (Urgent Transactional)';

    switch (category) {
      case 'PROMOTIONAL':
        minMinutes = 600; // 10:00 AM
        maxMinutes = 1140; // 07:00 PM (19:00)
        permittedWindow = '10:00 - 19:00 IST';
        break;
      case 'SERVICE_EXPLICIT':
        minMinutes = 540; // 09:00 AM
        maxMinutes = 1200; // 08:00 PM (20:00)
        permittedWindow = '09:00 - 20:00 IST';
        break;
      case 'SERVICE_IMPLICIT':
        minMinutes = 480; // 08:00 AM
        maxMinutes = 1260; // 09:00 PM (21:00)
        permittedWindow = '08:00 - 21:00 IST';
        break;
      case 'TRANSACTIONAL':
        minMinutes = 0;
        maxMinutes = 1440;
        permittedWindow = '24 Hours (Critical / OTP)';
        break;
    }

    if (minutesFromMidnight < minMinutes || minutesFromMidnight > maxMinutes) {
      const nextWindow =
        minutesFromMidnight > maxMinutes
          ? `${permittedWindow.split(' - ')[0]} tomorrow morning`
          : `${permittedWindow.split(' - ')[0]} today`;

      return {
        isPermitted: false,
        status: 'BLOCKED_TIME_WINDOW',
        reason: `Calling hours restricted for ${category} category (Permitted: ${permittedWindow}, Current: ${timeFormatted}).`,
        currentIstTime: timeFormatted,
        permittedWindow,
        nextPermittedWindow: nextWindow,
      };
    }

    return {
      isPermitted: true,
      status: 'ELIGIBLE',
      reason: 'Within category time window',
      currentIstTime: timeFormatted,
      permittedWindow,
    };
  }

  private getTimeWindowForCategory(category: CallingCategory): string {
    switch (category) {
      case 'PROMOTIONAL':
        return '10:00 - 19:00 IST';
      case 'SERVICE_EXPLICIT':
        return '09:00 - 20:00 IST';
      case 'SERVICE_IMPLICIT':
        return '08:00 - 21:00 IST';
      case 'TRANSACTIONAL':
        return '24 Hours';
    }
  }

  private getIstTimeFormatted(date: Date): string {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(date.getTime() + istOffsetMs);
    const hours = istDate.getUTCHours();
    const minutes = istDate.getUTCMinutes();
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} IST`;
  }

  /**
   * 4. Add contact to Suppression / DND List
   */
  async addToSuppressionList(params: {
    organizationId: string;
    phone: string;
    reason?: 'CUSTOMER_OPT_OUT' | 'TRAI_DND_REGISTRY' | 'VOICE_KEYPRESS_STOP' | 'LEGAL_REQUEST' | 'ADMIN_ACTION';
    source?: 'MANUAL' | 'CALL_OPT_OUT' | 'API' | 'CSV_IMPORT' | 'CUSTOMER_PORTAL';
    notes?: string;
    actorUserId?: string;
  }): Promise<{ id: string; phone: string; reason: string }> {
    const {
      organizationId,
      phone,
      reason = 'CUSTOMER_OPT_OUT',
      source = 'MANUAL',
      notes,
      actorUserId,
    } = params;

    const normalized = telecomCompliance.normalizeIndiaPhone(phone);

    const res = await db.query(
      `INSERT INTO public.compliance_suppression_list (
         organization_id, phone, reason, source, notes
       ) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (organization_id, phone) DO UPDATE
       SET reason = EXCLUDED.reason,
           source = EXCLUDED.source,
           notes = EXCLUDED.notes
       RETURNING *`,
      [organizationId, normalized, reason, source, notes]
    );

    // Synchronize leads table: mark matching leads as DNC and consent REVOKED
    await db.query(
      `UPDATE public.leads
       SET status = 'DNC',
           consent_status = 'REVOKED',
           updated_at = NOW()
       WHERE organization_id = $1 AND (phone_e164 = $2 OR phone_e164 = $3)`,
      [organizationId, normalized, phone]
    );

    // Audit log
    await auditService.logAudit({
      organizationId,
      userId: actorUserId,
      action: 'ADD_SUPPRESSION_CONTACT',
      resourceType: 'SUPPRESSION_LIST',
      resourceId: res.rows[0].id,
      details: { phone: normalized, reason, source },
    });

    return {
      id: res.rows[0].id,
      phone: normalized,
      reason: res.rows[0].reason,
    };
  }

  /**
   * 5. Remove contact from Suppression / DND List
   */
  async removeFromSuppressionList(
    organizationId: string,
    phone: string,
    actorUserId?: string
  ): Promise<boolean> {
    const normalized = telecomCompliance.normalizeIndiaPhone(phone);

    const res = await db.query(
      `DELETE FROM public.compliance_suppression_list
       WHERE organization_id = $1 AND phone = $2`,
      [organizationId, normalized]
    );

    const removed = (res.rowCount ?? 0) > 0;

    if (removed) {
      await auditService.logAudit({
        organizationId,
        userId: actorUserId,
        action: 'REMOVE_SUPPRESSION_CONTACT',
        resourceType: 'SUPPRESSION_LIST',
        details: { phone: normalized },
      });
    }

    return removed;
  }

  /**
   * 6. List Suppression / DND Entries
   */
  async listSuppression(params: {
    organizationId: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: any[]; total: number }> {
    const { organizationId, search, limit = 50, offset = 0 } = params;

    let baseQuery = `FROM public.compliance_suppression_list WHERE organization_id = $1`;
    const values: any[] = [organizationId];

    if (search) {
      values.push(`%${search}%`);
      baseQuery += ` AND (phone ILIKE $${values.length} OR notes ILIKE $${values.length})`;
    }

    const countRes = await db.query(`SELECT COUNT(*)::int as total ${baseQuery}`, values);
    const total = countRes.rows[0]?.total || 0;

    values.push(limit, offset);
    const listRes = await db.query(
      `SELECT id, organization_id, phone, reason, source, notes, created_at
       ${baseQuery}
       ORDER BY created_at DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    const items = listRes.rows.map((row) => ({
      ...row,
      maskedPhone: telecomCompliance.maskPhone(row.phone),
    }));

    return { items, total };
  }

  /**
   * 7. Record Lead Consent Artifact
   */
  async recordConsent(params: {
    organizationId: string;
    phone: string;
    consentStatus: 'CONSENT_GRANTED' | 'PENDING_CONSENT' | 'REVOKED' | 'EXPIRED';
    consentSource: string;
    consentScope?: string;
    proofReference?: string;
    leadId?: string;
    actorUserId?: string;
  }): Promise<any> {
    const {
      organizationId,
      phone,
      consentStatus,
      consentSource,
      consentScope = 'SERVICE_AND_PROMOTIONAL',
      proofReference,
      leadId,
      actorUserId,
    } = params;

    const normalized = telecomCompliance.normalizeIndiaPhone(phone);

    const res = await db.query(
      `INSERT INTO public.compliance_consent_records (
         organization_id, lead_id, phone, consent_status, consent_source,
         consent_scope, proof_reference, recorded_at,
         revoked_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8)
       RETURNING *`,
      [
        organizationId,
        leadId || null,
        normalized,
        consentStatus,
        consentSource,
        consentScope,
        proofReference || null,
        consentStatus === 'REVOKED' ? new Date().toISOString() : null,
      ]
    );

    // Update lead record if exists
    if (leadId) {
      await db.query(
        `UPDATE public.leads
         SET consent_status = $1,
             consent_source = $2,
             consent_recorded_at = NOW(),
             updated_at = NOW()
         WHERE id = $3 AND organization_id = $4`,
        [consentStatus, consentSource, leadId, organizationId]
      );
    }

    // Audit log
    await auditService.logAudit({
      organizationId,
      userId: actorUserId,
      action: 'RECORD_CONSENT_ARTIFACT',
      resourceType: 'CONSENT_RECORD',
      resourceId: res.rows[0].id,
      details: { phone: normalized, consentStatus, consentSource, consentScope },
    });

    return res.rows[0];
  }

  /**
   * 8. List Consent Records
   */
  async listConsentRecords(params: {
    organizationId: string;
    phone?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ records: any[]; total: number }> {
    const { organizationId, phone, limit = 50, offset = 0 } = params;

    let baseQuery = `FROM public.compliance_consent_records WHERE organization_id = $1`;
    const values: any[] = [organizationId];

    if (phone) {
      const normalized = telecomCompliance.normalizeIndiaPhone(phone);
      values.push(normalized);
      baseQuery += ` AND phone = $${values.length}`;
    }

    const countRes = await db.query(`SELECT COUNT(*)::int as total ${baseQuery}`, values);
    const total = countRes.rows[0]?.total || 0;

    values.push(limit, offset);
    const listRes = await db.query(
      `SELECT * ${baseQuery}
       ORDER BY recorded_at DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    const records = listRes.rows.map((row) => ({
      ...row,
      maskedPhone: telecomCompliance.maskPhone(row.phone),
    }));

    return { records, total };
  }

  /**
   * 9. Create DPDP Act 2023 Deletion / Erasure Request
   */
  async createDeletionRequest(params: {
    organizationId: string;
    customerPhone: string;
    customerEmail?: string;
    reason: string;
    actorUserId?: string;
  }): Promise<any> {
    const { organizationId, customerPhone, customerEmail, reason, actorUserId } = params;
    const normalized = telecomCompliance.normalizeIndiaPhone(customerPhone);

    const res = await db.query(
      `INSERT INTO public.compliance_deletion_requests (
         organization_id, requested_by_user_id, customer_phone, customer_email,
         status, reason
       ) VALUES ($1, $2, $3, $4, 'PENDING', $5)
       RETURNING *`,
      [organizationId, actorUserId || null, normalized, customerEmail || null, reason]
    );

    await auditService.logAudit({
      organizationId,
      userId: actorUserId,
      action: 'CREATE_DATA_DELETION_REQUEST',
      resourceType: 'DELETION_REQUEST',
      resourceId: res.rows[0].id,
      details: { phone: normalized, email: customerEmail, reason },
    });

    return res.rows[0];
  }

  /**
   * 10. Process DPDP Deletion Request
   * Anonymizes customer personal details across leads while strictly retaining
   * statutory carrier CDR timestamps and billable seconds required by DoT/TRAI rules.
   */
  async processDeletionRequest(params: {
    organizationId: string;
    requestId: string;
    action: 'APPROVE_PURGE' | 'REJECT';
    rejectionReason?: string;
    actorUserId?: string;
  }): Promise<any> {
    const { organizationId, requestId, action, rejectionReason, actorUserId } = params;

    const reqRes = await db.query(
      `SELECT * FROM public.compliance_deletion_requests WHERE id = $1 AND organization_id = $2`,
      [requestId, organizationId]
    );

    if ((reqRes.rowCount ?? 0) === 0) {
      throw new Error('Deletion request not found or unauthorized');
    }

    const delReq = reqRes.rows[0];
    const phone = delReq.customer_phone;

    if (action === 'REJECT') {
      const res = await db.query(
        `UPDATE public.compliance_deletion_requests
         SET status = 'REJECTED',
             rejection_reason = $1,
             processed_at = NOW(),
             updated_at = NOW()
         WHERE id = $2 AND organization_id = $3
         RETURNING *`,
        [rejectionReason || 'Rejected by authorized compliance officer', requestId, organizationId]
      );

      await auditService.logAudit({
        organizationId,
        userId: actorUserId,
        action: 'REJECT_DATA_DELETION_REQUEST',
        resourceType: 'DELETION_REQUEST',
        resourceId: requestId,
        details: { phone, rejectionReason },
      });

      return res.rows[0];
    }

    // APPROVE_PURGE: Execute DPDP Right to Erasure
    // 1. Purge PII in leads (anonymize name, email, notes, custom fields)
    await db.query(
      `UPDATE public.leads
       SET full_name = 'ANONYMIZED_PROSPECT',
           email = NULL,
           notes = '[REDACTED_UNDER_DPDP_RIGHT_TO_ERASURE]',
           metadata = '{"dpdpPurged": true}'::jsonb,
           status = 'DNC',
           consent_status = 'REVOKED',
           updated_at = NOW()
       WHERE organization_id = $1 AND (phone_e164 = $2 OR phone_e164 = $3)`,
      [organizationId, phone, delReq.customer_phone]
    );

    // 2. Add to Suppression List to ensure no future automated calls
    await this.addToSuppressionList({
      organizationId,
      phone,
      reason: 'LEGAL_REQUEST',
      source: 'CUSTOMER_PORTAL',
      notes: `Purged pursuant to DPDP Deletion Request #${requestId}`,
      actorUserId,
    });

    // 3. Update deletion request record with statutory audit note
    const statutoryNote =
      'Prospect personal identifiers (name, email, conversation notes) successfully purged under DPDP Act 2023. ' +
      'Telephony carrier CDR duration and statutory financial ledger records retained in anonymized form for mandatory DoT/TRAI licensing compliance.';

    const res = await db.query(
      `UPDATE public.compliance_deletion_requests
       SET status = 'COMPLETED',
           statutory_retention_notes = $1,
           processed_at = NOW(),
           updated_at = NOW()
       WHERE id = $2 AND organization_id = $3
       RETURNING *`,
      [statutoryNote, requestId, organizationId]
    );

    await auditService.logAudit({
      organizationId,
      userId: actorUserId,
      action: 'APPROVE_DATA_DELETION_PURGE',
      resourceType: 'DELETION_REQUEST',
      resourceId: requestId,
      details: { phone, statutoryNote },
    });

    return res.rows[0];
  }

  /**
   * 11. List Deletion Requests
   */
  async listDeletionRequests(organizationId: string): Promise<any[]> {
    const res = await db.query(
      `SELECT r.*, u.full_name as requester_name
       FROM public.compliance_deletion_requests r
       LEFT JOIN public.users u ON r.requested_by_user_id = u.id
       WHERE r.organization_id = $1
       ORDER BY r.created_at DESC`,
      [organizationId]
    );

    return res.rows.map((row) => ({
      ...row,
      maskedPhone: telecomCompliance.maskPhone(row.customer_phone),
    }));
  }

  private mapSettingsRow(row: any): ComplianceSettings {
    return {
      id: row.id,
      organizationId: row.organization_id,
      dltEntityId: row.dlt_entity_id,
      dltTelemarketerId: row.dlt_telemarketer_id,
      dltHeaderId: row.dlt_header_id,
      dltRegistrationStatus: row.dlt_registration_status,
      aiDisclosureEnabled: row.ai_disclosure_enabled,
      aiDisclosureText: row.ai_disclosure_text,
      callRecordingNoticeEnabled: row.call_recording_notice_enabled,
      callRecordingNoticeText: row.call_recording_notice_text,
      recordingConsentMode: row.recording_consent_mode,
      defaultCallingCategory: row.default_calling_category,
      enforceTraiHours: row.enforce_trai_hours,
      sundayCallingEnabled: row.sunday_calling_enabled,
      nationalHolidaysRestricted: row.national_holidays_restricted,
      dataRetentionDays: row.data_retention_days,
      telephonyCdrStatutoryRetentionDays: row.telephony_cdr_statutory_retention_days,
      dpdpDpoContact: row.dpdp_dpo_contact,
      legalDisclaimerAcknowledged: row.legal_disclaimer_acknowledged,
      regulatoryReviewFlagged: row.regulatory_review_flagged,
      regulatoryReviewNotes: row.regulatory_review_notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

export const complianceService = new ComplianceService();
