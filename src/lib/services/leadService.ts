import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { bolnaService } from '@/lib/services/bolnaService';
import { billingService } from '@/lib/billing/billingService';
import * as XLSX from 'xlsx';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export type QualificationStatus =
  | 'HOT'
  | 'WARM'
  | 'COLD'
  | 'CALLBACK_REQUESTED'
  | 'APPOINTMENT_REQUESTED'
  | 'NOT_INTERESTED'
  | 'UNQUALIFIED'
  | 'NEEDS_REVIEW';

export type ConsentStatus =
  | 'CONSENT_GRANTED'
  | 'PENDING_CONSENT'
  | 'REVOKED'
  | 'EXEMPT';

export interface CreateLeadInput {
  organizationId: string;
  fullName: string;
  phone: string;
  email?: string | null;
  company?: string | null;
  location?: string | null;
  campaignId?: string | null;
  status?: string;
  qualificationStatus?: QualificationStatus;
  consentStatus?: ConsentStatus;
  consentSource?: string | null;
  source?: string;
  notes?: string | null;
  customMessage?: string | null;
  dynamicVariables?: Record<string, any>;
  metadata?: Record<string, any>;
  actorUserId?: string | null;
  allowDuplicate?: boolean;
  reuseExisting?: boolean;
}

export interface UpdateLeadInput {
  fullName?: string;
  phone?: string;
  email?: string | null;
  campaignId?: string | null;
  status?: string;
  qualificationStatus?: QualificationStatus;
  consentStatus?: ConsentStatus;
  consentSource?: string | null;
  source?: string;
  notes?: string | null;
  dynamicVariables?: Record<string, any>;
  metadata?: Record<string, any>;
  actorUserId?: string | null;
}

export interface ListLeadsFilter {
  organizationId: string;
  status?: string | null;
  qualificationStatus?: string | null;
  temperature?: string | null;
  campaignId?: string | null;
  agentId?: string | null;
  consentStatus?: string | null;
  search?: string | null;
  limit?: number;
  offset?: number;
}

export interface CsvImportOptions {
  campaignId?: string | null;
  confirmConsent?: boolean;
  consentSource?: string;
  skipDuplicates?: boolean;
  source?: string;
}

export interface CsvImportResult {
  totalRows: number;
  importedCount: number;
  reusedCount: number;
  duplicateCount: number;
  failedCount: number;
  errors: Array<{
    row: number;
    name?: string;
    phone?: string;
    error: string;
  }>;
  leads: any[];
}

export class LeadService {
  /**
   * Validates and normalizes phone number to strict E.164 (+91XXXXXXXXXX)
   */
  normalizePhone(phone: string): string {
    return telecomCompliance.normalizeIndiaPhone(phone);
  }

  /**
   * Check if a contact phone already exists for the given organization
   */
  async checkDuplicate(organizationId: string, phone: string): Promise<any | null> {
    try {
      const normalized = this.normalizePhone(phone);
      const res = await db.query(
        `SELECT id, full_name, phone_e164, status, qualification_status, campaign_id, created_at 
         FROM public.leads 
         WHERE organization_id = $1 AND phone_e164 = $2 
         LIMIT 1`,
        [organizationId, normalized]
      );
      return res.rows[0] || null;
    } catch {
      return null;
    }
  }

  /**
   * Log lead activity in public.lead_activities
   */
  async logLeadActivity(input: {
    leadId: string;
    organizationId: string;
    activityType: string;
    description: string;
    performedBy?: string | null;
    metadata?: Record<string, any>;
  }): Promise<void> {
    try {
      const performedByUuid =
        input.performedBy &&
        input.performedBy !== 'system' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.performedBy)
          ? input.performedBy
          : null;

      await db.query(
        `INSERT INTO public.lead_activities (
           lead_id, organization_id, activity_type, description, performed_by, metadata
         ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          input.leadId,
          input.organizationId,
          input.activityType,
          input.description,
          performedByUuid,
          JSON.stringify(input.metadata || {}),
        ]
      );
    } catch (err) {
      console.error('Failed to log lead activity:', err);
    }
  }

  /**
   * Create a single lead with phone normalization, duplicate detection, and activity tracking
   */
  async createLead(input: CreateLeadInput): Promise<any> {
    if (!input.organizationId) throw new Error('organizationId is required');
    if (!input.fullName || !input.fullName.trim()) throw new Error('fullName is required');
    if (!input.phone || !input.phone.trim()) throw new Error('phone is required');

    const normalizedPhone = this.normalizePhone(input.phone);

    // Duplicate contact check within organization
    if (!input.allowDuplicate) {
      const duplicate = await this.checkDuplicate(input.organizationId, normalizedPhone);
      if (duplicate) {
        if (input.reuseExisting || input.campaignId) {
          // Re-use existing contact: associate with campaign and update notes/messages
          let campName = '';
          if (input.campaignId) {
            const campRes = await db.query(
              `SELECT name FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
              [input.campaignId, input.organizationId]
            );
            campName = campRes.rows[0]?.name || input.campaignId;
          }

          const dynamicVarsJson = JSON.stringify(input.dynamicVariables || {});
          const reuseRes = await db.query(
            `UPDATE public.leads 
             SET call_attempts = CASE WHEN $1::varchar IS NOT NULL AND campaign_id IS DISTINCT FROM $1 THEN 0 ELSE call_attempts END,
                 last_dispatched_at = CASE WHEN $1::varchar IS NOT NULL AND campaign_id IS DISTINCT FROM $1 THEN NULL ELSE last_dispatched_at END,
                 campaign_id = COALESCE($1, campaign_id),
                 status = CASE WHEN $1::varchar IS NOT NULL AND status = 'NEW' THEN 'QUEUED' ELSE status END,
                 notes = COALESCE($2, notes),
                 custom_message = COALESCE($3, custom_message),
                 company = COALESCE($4, company),
                 location = COALESCE($5, location),
                 dynamic_variables = CASE 
                   WHEN $6::jsonb <> '{}'::jsonb THEN dynamic_variables || $6::jsonb 
                   ELSE dynamic_variables 
                 END,
                 updated_at = NOW() 
             WHERE id = $7 AND organization_id = $8
             RETURNING *`,
            [
              input.campaignId || null,
              input.notes ? input.notes.trim() : null,
              input.customMessage ? input.customMessage.trim() : null,
              input.company ? input.company.trim() : null,
              input.location ? input.location.trim() : null,
              dynamicVarsJson,
              duplicate.id,
              input.organizationId,
            ]
          );

          if (input.campaignId) {
            await db.query(
              `UPDATE public.campaigns 
               SET total_leads = (SELECT COUNT(*)::int FROM public.leads WHERE campaign_id = $1),
                   updated_at = NOW() 
               WHERE id = $1`,
              [input.campaignId]
            );
          }

          await this.logLeadActivity({
            leadId: duplicate.id,
            organizationId: input.organizationId,
            activityType: 'CAMPAIGN_ASSIGNED',
            description: input.campaignId
              ? `Existing contact reused and associated with campaign "${campName}"`
              : `Existing contact reused`,
            performedBy: input.actorUserId,
          });

          const reusedLead = reuseRes.rows[0] || duplicate;
          return {
            ...reusedLead,
            reused: true,
            maskedPhone: telecomCompliance.maskPhone(reusedLead.phone_e164),
          };
        }

        throw new Error(
          `Duplicate contact: A lead with phone ${telecomCompliance.maskPhone(
            normalizedPhone
          )} already exists ("${duplicate.full_name}", ID: ${duplicate.id}).`
        );
      }
    }

    const consentStatus = input.consentStatus || 'PENDING_CONSENT';
    const consentRecordedAt =
      consentStatus === 'CONSENT_GRANTED' ? new Date().toISOString() : null;

    const res = await db.query(
      `INSERT INTO public.leads (
         organization_id, campaign_id, full_name, phone_e164, email,
         company, location,
         status, qualification_status, consent_status, consent_recorded_at, consent_source,
         source, notes, custom_message, dynamic_variables, metadata
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       RETURNING *`,
      [
        input.organizationId,
        input.campaignId || null,
        input.fullName.trim(),
        normalizedPhone,
        input.email ? input.email.trim() : null,
        input.company ? input.company.trim() : null,
        input.location ? input.location.trim() : null,
        input.status || (input.campaignId ? 'QUEUED' : 'NEW'),
        input.qualificationStatus || 'UNQUALIFIED',
        consentStatus,
        consentRecordedAt,
        input.consentSource || (consentStatus === 'CONSENT_GRANTED' ? 'DIRECT_EXPLICIT' : null),
        input.source || 'MANUAL',
        input.notes ? input.notes.trim() : null,
        input.customMessage ? input.customMessage.trim() : null,
        JSON.stringify(input.dynamicVariables || {}),
        JSON.stringify(input.metadata || {}),
      ]
    );

    const lead = res.rows[0];

    // If campaign assigned on creation, update total_leads
    if (input.campaignId) {
      await db.query(
        `UPDATE public.campaigns 
         SET total_leads = (SELECT COUNT(*)::int FROM public.leads WHERE campaign_id = $1),
             updated_at = NOW() 
         WHERE id = $1`,
        [input.campaignId]
      );
    }

    // Log creation activity
    await this.logLeadActivity({
      leadId: lead.id,
      organizationId: input.organizationId,
      activityType: 'CREATED',
      description: `Lead created (${lead.full_name}, ${telecomCompliance.maskPhone(normalizedPhone)}) via ${input.source || 'MANUAL'}`,
      performedBy: input.actorUserId,
      metadata: { source: input.source || 'MANUAL', consentStatus },
    });

    // If an initial note was supplied, create a lead note record as well
    if (input.notes && input.notes.trim()) {
      await this.addLeadNote(lead.id, input.organizationId, input.notes.trim(), input.actorUserId);
    }

    // Trigger Customer CRM Webhook (lead.created)
    import('./crmWebhookService')
      .then(({ crmWebhookService }) => {
        crmWebhookService.dispatchEvent({
          organizationId: input.organizationId,
          eventType: 'lead.created',
          data: {
            leadId: lead.id,
            fullName: lead.full_name,
            phone: lead.phone_e164,
            email: lead.email,
            company: lead.company,
            qualificationStatus: lead.qualification_status,
            source: lead.source,
            consentStatus: lead.consent_status,
            createdAt: lead.created_at,
          },
        }).catch(() => {});
      })
      .catch(() => {});

    return {
      ...lead,
      maskedPhone: telecomCompliance.maskPhone(lead.phone_e164),
    };
  }

  /**
   * Update lead details, qualification status, campaign, or consent
   */
  async updateLead(
    leadId: string,
    organizationId: string,
    updates: UpdateLeadInput
  ): Promise<any> {
    const existingRes = await db.query(
      `SELECT * FROM public.leads WHERE id = $1 AND organization_id = $2`,
      [leadId, organizationId]
    );

    if (existingRes.rowCount === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    const current = existingRes.rows[0];
    const sqlUpdates: string[] = [];
    const values: any[] = [];
    const changedFields: string[] = [];

    if (updates.fullName !== undefined && updates.fullName.trim() !== current.full_name) {
      values.push(updates.fullName.trim());
      sqlUpdates.push(`full_name = $${values.length}`);
      changedFields.push('fullName');
    }

    if (updates.phone !== undefined) {
      const normalized = this.normalizePhone(updates.phone);
      if (normalized !== current.phone_e164) {
        // check duplicate
        const dup = await this.checkDuplicate(organizationId, normalized);
        if (dup && dup.id !== leadId) {
          throw new Error(`Phone number ${telecomCompliance.maskPhone(normalized)} already belongs to another lead (${dup.full_name}).`);
        }
        values.push(normalized);
        sqlUpdates.push(`phone_e164 = $${values.length}`);
        changedFields.push('phone');
      }
    }

    if (updates.email !== undefined && updates.email !== current.email) {
      values.push(updates.email ? updates.email.trim() : null);
      sqlUpdates.push(`email = $${values.length}`);
      changedFields.push('email');
    }

    if (updates.campaignId !== undefined && updates.campaignId !== current.campaign_id) {
      values.push(updates.campaignId || null);
      sqlUpdates.push(`campaign_id = $${values.length}`);
      changedFields.push('campaignId');
    }

    if (updates.status !== undefined && updates.status !== current.status) {
      values.push(updates.status);
      sqlUpdates.push(`status = $${values.length}`);
      changedFields.push('status');
    }

    if (
      updates.qualificationStatus !== undefined &&
      updates.qualificationStatus !== current.qualification_status
    ) {
      values.push(updates.qualificationStatus);
      sqlUpdates.push(`qualification_status = $${values.length}`);
      changedFields.push('qualificationStatus');
    }

    if (updates.consentStatus !== undefined && updates.consentStatus !== current.consent_status) {
      values.push(updates.consentStatus);
      sqlUpdates.push(`consent_status = $${values.length}`);
      if (updates.consentStatus === 'CONSENT_GRANTED') {
        sqlUpdates.push(`consent_recorded_at = NOW()`);
      }
      if (updates.consentSource !== undefined) {
        values.push(updates.consentSource);
        sqlUpdates.push(`consent_source = $${values.length}`);
      }
      changedFields.push('consentStatus');
    }

    if (updates.source !== undefined && updates.source !== current.source) {
      values.push(updates.source);
      sqlUpdates.push(`source = $${values.length}`);
      changedFields.push('source');
    }

    if (updates.notes !== undefined && updates.notes !== current.notes) {
      values.push(updates.notes ? updates.notes.trim() : null);
      sqlUpdates.push(`notes = $${values.length}`);
      changedFields.push('notes');
    }

    if (updates.dynamicVariables !== undefined) {
      values.push(JSON.stringify(updates.dynamicVariables));
      sqlUpdates.push(`dynamic_variables = $${values.length}`);
      changedFields.push('dynamicVariables');
    }

    if (updates.metadata !== undefined) {
      values.push(JSON.stringify(updates.metadata));
      sqlUpdates.push(`metadata = $${values.length}`);
      changedFields.push('metadata');
    }

    if (sqlUpdates.length === 0) {
      return {
        ...current,
        maskedPhone: telecomCompliance.maskPhone(current.phone_e164),
      };
    }

    values.push(leadId, organizationId);
    const query = `
      UPDATE public.leads
      SET ${sqlUpdates.join(', ')}, updated_at = NOW()
      WHERE id = $${values.length - 1} AND organization_id = $${values.length}
      RETURNING *
    `;

    const res = await db.query(query, values);
    const updated = res.rows[0];

    // Log corresponding activity
    if (updates.qualificationStatus && updates.qualificationStatus !== current.qualification_status) {
      await this.logLeadActivity({
        leadId,
        organizationId,
        activityType: 'QUALIFICATION_CHANGED',
        description: `Qualification status updated from ${current.qualification_status || 'UNQUALIFIED'} to ${updates.qualificationStatus}`,
        performedBy: updates.actorUserId,
        metadata: { from: current.qualification_status, to: updates.qualificationStatus },
      });
    }

    if (changedFields.length > 0 && !changedFields.every((f) => f === 'qualificationStatus')) {
      await this.logLeadActivity({
        leadId,
        organizationId,
        activityType: 'UPDATED',
        description: `Lead details updated (${changedFields.join(', ')})`,
        performedBy: updates.actorUserId,
        metadata: { changedFields },
      });
    }

    return {
      ...updated,
      maskedPhone: telecomCompliance.maskPhone(updated.phone_e164),
    };
  }

  /**
   * Get full lead profile including activity history, notes, call records, and appointments
   */
  async getLeadById(leadId: string, organizationId: string): Promise<any> {
    const leadRes = await db.query(
      `SELECT l.*, c.name as campaign_name
       FROM public.leads l
       LEFT JOIN public.campaigns c ON l.campaign_id = c.id
       WHERE l.id = $1 AND l.organization_id = $2`,
      [leadId, organizationId]
    );

    if (leadRes.rowCount === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    const lead = leadRes.rows[0];

    // Fetch linked call records (Deduplicated by execution / id to prevent duplicate transcripts)
    const callsRes = await db.query(
      `SELECT * FROM (
         SELECT DISTINCT ON (COALESCE(cr.bolna_execution_id, cr.id))
                cr.id, cr.agent_id, cr.direction, cr.call_type, cr.status,
                cr.duration_seconds, cr.billable_amount_inr, cr.recording_url,
                cr.transcript_text as transcript, cr.transcript_json, cr.summary, cr.qualification_status, cr.sentiment,
                cr.start_time, cr.end_time, cr.call_started_at, cr.call_ended_at, cr.created_at,
                a.name as agent_name
         FROM public.call_records cr
         LEFT JOIN public.agents a ON cr.agent_id = a.id
         WHERE cr.lead_id = $1 AND cr.organization_id = $2
         ORDER BY COALESCE(cr.bolna_execution_id, cr.id), cr.created_at DESC
       ) sub
       ORDER BY sub.created_at DESC
       LIMIT 20`,
      [leadId, organizationId]
    );

    // Fetch linked Call Intelligence (transcript_lead_analyses)
    const analysesRes = await db.query(
      `SELECT tla.id, tla.call_id, tla.lead_qualified, tla.lead_temperature, tla.confidence,
              tla.customer, tla.interest, tla.conversation_analysis, tla.sales, tla.structured_output,
              tla.analyzed_at, tla.created_at,
              cr.duration_seconds, cr.sentiment, cr.summary as call_summary, cr.created_at as call_created_at
       FROM public.transcript_lead_analyses tla
       LEFT JOIN public.call_records cr ON tla.call_id = cr.id
       WHERE tla.lead_id = $1 AND tla.organization_id = $2
       ORDER BY tla.created_at DESC
       LIMIT 10`,
      [leadId, organizationId]
    );

    // Fetch linked appointments
    const appointmentsRes = await db.query(
      `SELECT app.id, app.title, app.description, app.start_time, app.end_time,
              app.status, app.meeting_link, app.appointment_type, app.location,
              app.salesperson_id, app.salesperson_name, app.salesperson_phone, app.created_at
       FROM public.appointments app
       WHERE app.lead_id = $1 AND app.organization_id = $2
       ORDER BY app.start_time DESC
       LIMIT 20`,
      [leadId, organizationId]
    );

    // Fetch salesperson assignments (handoff history)
    const assignmentsRes = await db.query(
      `SELECT * FROM public.salesperson_assignments
       WHERE lead_id = $1 AND organization_id = $2
       ORDER BY created_at DESC`,
      [leadId, organizationId]
    );

    // Fetch lead notes
    const notesRes = await db.query(
      `SELECT n.id, n.content, n.created_at, n.updated_at,
              u.full_name as author_name
       FROM public.lead_notes n
       LEFT JOIN public.users u ON n.created_by = u.id
       WHERE n.lead_id = $1 AND n.organization_id = $2
       ORDER BY n.created_at DESC`,
      [leadId, organizationId]
    );

    // Fetch activity history
    const activitiesRes = await db.query(
      `SELECT a.id, a.activity_type, a.description, a.metadata, a.created_at,
              u.full_name as author_name
       FROM public.lead_activities a
       LEFT JOIN public.users u ON a.performed_by = u.id
       WHERE a.lead_id = $1 AND a.organization_id = $2
       ORDER BY a.created_at DESC
       LIMIT 50`,
      [leadId, organizationId]
    );

    return {
      ...lead,
      maskedPhone: telecomCompliance.maskPhone(lead.phone_e164),
      calls: callsRes.rows.map((c) => ({
        ...c,
        billableAmountInr: parseFloat(c.billable_amount_inr || '0'),
      })),
      appointments: appointmentsRes.rows,
      callIntelligence: analysesRes.rows,
      assignments: assignmentsRes.rows,
      notesList: notesRes.rows,
      activities: activitiesRes.rows,
    };
  }

  /**
   * List and filter leads with multi-tenant isolation, pagination, search, and qualification filters
   */
  async listLeads(filter: ListLeadsFilter): Promise<{ leads: any[]; total: number; counts?: Record<string, number> }> {
    const {
      organizationId,
      status,
      qualificationStatus,
      temperature,
      campaignId,
      agentId,
      consentStatus,
      search,
      limit = 50,
      offset = 0,
    } = filter;

    let baseQuery = `
      FROM public.leads l
      LEFT JOIN public.campaigns c ON l.campaign_id = c.id
      WHERE l.organization_id = $1
    `;
    const params: any[] = [organizationId];

    if (status) {
      params.push(status);
      baseQuery += ` AND l.status = $${params.length}`;
    }

    if (qualificationStatus) {
      params.push(qualificationStatus);
      baseQuery += ` AND l.qualification_status = $${params.length}`;
    }

    if (temperature && temperature.toUpperCase() !== 'ALL') {
      params.push(temperature.toUpperCase());
      baseQuery += ` AND (UPPER(l.lead_temperature) = $${params.length} OR UPPER(l.qualification_status) = $${params.length})`;
    }

    if (campaignId) {
      params.push(campaignId);
      baseQuery += ` AND l.campaign_id = $${params.length}`;
    }

    if (agentId) {
      params.push(agentId);
      baseQuery += ` AND (l.campaign_id IN (SELECT id FROM public.campaigns WHERE agent_id = $${params.length}) OR EXISTS (SELECT 1 FROM public.call_records cr WHERE cr.lead_id = l.id AND cr.agent_id = $${params.length}))`;
    }

    if (consentStatus) {
      params.push(consentStatus);
      baseQuery += ` AND l.consent_status = $${params.length}`;
    }

    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      baseQuery += ` AND (l.full_name ILIKE $${params.length} OR l.phone_e164 ILIKE $${params.length} OR l.email ILIKE $${params.length})`;
    }

    const countQuery = `SELECT COUNT(*)::int as total ` + baseQuery;

    const selectQuery =
      `SELECT l.id, l.organization_id, l.campaign_id, l.full_name, l.phone_e164,
              l.email, l.status, l.qualification_status, l.consent_status, l.source,
              l.notes, l.custom_message, l.call_attempts, l.last_dispatched_at,
              l.dynamic_variables, l.metadata, l.created_at, l.updated_at,
              l.assigned_salesperson_id, l.assigned_sales_rep, l.salesperson_phone,
              l.handoff_status, l.handoff_date, l.handoff_notes,
              l.lead_temperature, l.ai_analysis, l.score, l.location, l.company,
              c.name as campaign_name ` +
      baseQuery +
      ` ORDER BY l.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;

    const countsQuery = `SELECT 
        COUNT(*)::int as all_count,
        COUNT(*) FILTER (WHERE UPPER(lead_temperature) = 'HOT' OR UPPER(qualification_status) = 'HOT')::int as hot_count,
        COUNT(*) FILTER (WHERE UPPER(lead_temperature) = 'WARM' OR UPPER(qualification_status) = 'WARM')::int as warm_count,
        COUNT(*) FILTER (WHERE UPPER(lead_temperature) = 'COLD' OR UPPER(qualification_status) = 'COLD')::int as cold_count,
        COUNT(*) FILTER (WHERE UPPER(qualification_status) = 'UNQUALIFIED' OR (lead_temperature IS NULL AND qualification_status IS NULL))::int as unqualified_count
       FROM public.leads
       WHERE organization_id = $1`;

    // Execute count, paginated rows, and qualification aggregates in parallel
    const [countRes, listRes, countsRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(selectQuery, [...params, limit, offset]),
      db.query(countsQuery, [organizationId]),
    ]);

    const total = countRes.rows[0]?.total || 0;

    return {
      total,
      counts: countsRes.rows[0] || {
        all_count: total,
        hot_count: 0,
        warm_count: 0,
        cold_count: 0,
        unqualified_count: 0,
      },
      leads: listRes.rows.map((row) => ({
        ...row,
        maskedPhone: telecomCompliance.maskPhone(row.phone_e164),
      })),
    };
  }

  /**
   * Add a follow-up note to a lead
   */
  async addLeadNote(
    leadId: string,
    organizationId: string,
    content: string,
    actorUserId?: string | null
  ): Promise<any> {
    if (!content || !content.trim()) throw new Error('Note content cannot be empty');

    const leadRes = await db.query(
      `SELECT id, full_name FROM public.leads WHERE id = $1 AND organization_id = $2`,
      [leadId, organizationId]
    );

    if (leadRes.rowCount === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    const performedByUuid =
      actorUserId &&
      actorUserId !== 'system' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(actorUserId)
        ? actorUserId
        : null;

    const res = await db.query(
      `INSERT INTO public.lead_notes (
         lead_id, organization_id, content, created_by
       ) VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [leadId, organizationId, content.trim(), performedByUuid]
    );

    await this.logLeadActivity({
      leadId,
      organizationId,
      activityType: 'NOTE_ADDED',
      description: `Note added: "${content.trim().slice(0, 80)}${content.trim().length > 80 ? '...' : ''}"`,
      performedBy: actorUserId,
    });

    return res.rows[0];
  }

  /**
   * Delete lead with organization boundary enforcement
   */
  async deleteLead(leadId: string, organizationId: string, actorUserId?: string | null): Promise<boolean> {
    const res = await db.query(
      `DELETE FROM public.leads WHERE id = $1 AND organization_id = $2 RETURNING id, full_name`,
      [leadId, organizationId]
    );

    if (res.rowCount === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    return true;
  }

  /**
   * Import leads from CSV with header recognition, phone normalization, duplicate detection,
   * explicit consent verification, and detailed row error reporting.
   */
  async importLeadsFromCsv(
    organizationId: string,
    csvContent: string,
    options: CsvImportOptions = {},
    actorUserId?: string | null
  ): Promise<CsvImportResult> {
    if (!csvContent || !csvContent.trim()) {
      throw new Error('CSV content cannot be empty');
    }

    const lines = csvContent
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      throw new Error('CSV must contain a header row and at least one lead data row');
    }

    // Helper to parse a CSV row handling quotes and embedded commas
    const parseCsvRow = (row: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (char === '"' || char === "'") {
          if (inQuotes && row[i + 1] === char) {
            current += char;
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    // Verify campaign ownership if campaignId provided
    let campaignName = '';
    if (options.campaignId) {
      const campCheck = await db.query(
        `SELECT id, name FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
        [options.campaignId, organizationId]
      );
      if (campCheck.rowCount === 0) {
        throw new Error(`Campaign not found or unauthorized: ${options.campaignId}`);
      }
      campaignName = campCheck.rows[0].name;
    }

    // Parse header
    const rawHeaders = parseCsvRow(lines[0]).map((h) => h.replace(/^["']|["']$/g, '').trim());
    const lowerHeaders = rawHeaders.map((h) => h.toLowerCase().replace(/[\s_-]+/g, ''));

    const nameIdx = lowerHeaders.findIndex((h) =>
      ['fullname', 'name', 'contactname', 'customername', 'prospect', 'customer', 'leadname', 'client', 'person', 'caller', 'party'].includes(h)
    );
    const phoneIdx = lowerHeaders.findIndex((h) =>
      ['phone', 'mobile', 'phonenumber', 'contactnumber', 'cell', 'tele', 'contact', 'mobilenumber', 'phonee164', 'telephone', 'number', 'whatsapp'].includes(h)
    );
    const emailIdx = lowerHeaders.findIndex((h) => ['email', 'mail', 'emailaddress', 'emailid'].includes(h));
    const companyIdx = lowerHeaders.findIndex((h) => ['company', 'organization', 'org', 'firm', 'business', 'companyname'].includes(h));
    const locationIdx = lowerHeaders.findIndex((h) => ['location', 'city', 'address', 'state', 'town'].includes(h));
    const qualificationIdx = lowerHeaders.findIndex((h) =>
      ['qualification', 'qualificationstatus', 'priority', 'leadquality'].includes(h)
    );
    const notesIdx = lowerHeaders.findIndex((h) =>
      ['notes', 'note', 'comment', 'remarks', 'description', 'requirement', 'requirements'].includes(h)
    );
    const messageIdx = lowerHeaders.findIndex((h) =>
      ['message', 'msg', 'custommessage', 'leadmessage', 'smsmessage', 'text', 'personalizedmessage', 'prompt', 'instructions'].includes(h)
    );

    if (phoneIdx === -1) {
      throw new Error(
        'CSV must contain a column for phone number (e.g., "phone", "mobile", or "contact_number")'
      );
    }

    const importedLeads: any[] = [];
    const errors: Array<{ row: number; name?: string; phone?: string; error: string }> = [];
    let newImportedCount = 0;
    let reusedCount = 0;
    let duplicateCount = 0;
    const processedPhonesInBatch = new Set<string>();

    const consentStatus: ConsentStatus = options.confirmConsent ? 'CONSENT_GRANTED' : 'PENDING_CONSENT';
    const consentSource = options.confirmConsent
      ? options.consentSource || 'CSV_IMPORT_EXPLICIT_CONFIRMATION'
      : null;

    for (let i = 1; i < lines.length; i++) {
      const rowNum = i + 1; // 1-indexed for user readability
      const rowLine = lines[i];

      const cols = parseCsvRow(rowLine).map((c) => c.replace(/^["']|["']$/g, '').trim());

      const rawPhone = cols[phoneIdx];
      const rawName = nameIdx >= 0 && cols[nameIdx] ? cols[nameIdx] : 'Prospect';
      const rawEmail = emailIdx >= 0 && cols[emailIdx] ? cols[emailIdx] : null;
      const rawCompany = companyIdx >= 0 && cols[companyIdx] ? cols[companyIdx] : null;
      const rawLocation = locationIdx >= 0 && cols[locationIdx] ? cols[locationIdx] : null;
      const rawQualification =
        qualificationIdx >= 0 && cols[qualificationIdx]
          ? (cols[qualificationIdx].toUpperCase().replace(/\s+/g, '_') as QualificationStatus)
          : 'UNQUALIFIED';
      const rawNotes = notesIdx >= 0 && cols[notesIdx] ? cols[notesIdx] : null;
      const rawMessage = messageIdx >= 0 && cols[messageIdx] ? cols[messageIdx] : null;

      if (!rawPhone) {
        errors.push({ row: rowNum, name: rawName, error: 'Phone number is empty' });
        continue;
      }

      // 1. Phone validation & normalization
      let normalizedPhone = '';
      try {
        normalizedPhone = this.normalizePhone(rawPhone);
      } catch (err: any) {
        errors.push({
          row: rowNum,
          name: rawName,
          phone: rawPhone,
          error: err.message || 'Invalid Indian phone number',
        });
        continue;
      }

      // 2. Intra-batch duplicate check
      if (processedPhonesInBatch.has(normalizedPhone)) {
        duplicateCount++;
        errors.push({
          row: rowNum,
          name: rawName,
          phone: telecomCompliance.maskPhone(normalizedPhone),
          error: `Duplicate contact in the same CSV file (row ${rowNum})`,
        });
        continue;
      }

      // Dynamic variables: any columns other than standard ones
      const dynamicVars: Record<string, string> = {};
      rawHeaders.forEach((header, idx) => {
        if (
          idx !== nameIdx &&
          idx !== phoneIdx &&
          idx !== emailIdx &&
          idx !== qualificationIdx &&
          idx !== notesIdx &&
          idx !== messageIdx &&
          cols[idx]
        ) {
          dynamicVars[header] = cols[idx];
        }
      });
      if (rawMessage) {
        dynamicVars['message'] = rawMessage;
        dynamicVars['custom_message'] = rawMessage;
      }

      // 3. Organization duplicate check & reuse
      const existing = await this.checkDuplicate(organizationId, normalizedPhone);
      if (existing) {
        reusedCount++;
        if (options.campaignId) {
          const dynamicVarsJson = JSON.stringify(dynamicVars);
          await db.query(
            `UPDATE public.leads 
             SET campaign_id = $1,
                 status = CASE WHEN status = 'NEW' THEN 'QUEUED' ELSE status END,
                 notes = COALESCE($2, notes),
                 custom_message = COALESCE($3, custom_message),
                 dynamic_variables = CASE 
                   WHEN $4::jsonb <> '{}'::jsonb THEN dynamic_variables || $4::jsonb 
                   ELSE dynamic_variables 
                 END,
                 updated_at = NOW() 
             WHERE id = $5 AND organization_id = $6`,
            [
              options.campaignId,
              rawNotes,
              rawMessage,
              dynamicVarsJson,
              existing.id,
              organizationId,
            ]
          );

          await this.logLeadActivity({
            leadId: existing.id,
            organizationId,
            activityType: 'CAMPAIGN_ASSIGNED',
            description: `Existing contact reused and associated with campaign "${campaignName}"`,
            performedBy: actorUserId,
          });
        }

        processedPhonesInBatch.add(normalizedPhone);
        importedLeads.push({
          ...existing,
          reused: true,
          campaign_id: options.campaignId || existing.campaign_id,
          custom_message: rawMessage || existing.custom_message,
          notes: rawNotes || existing.notes,
          maskedPhone: telecomCompliance.maskPhone(normalizedPhone),
        });
        continue;
      }

      // 4. Create new lead
      try {
        const lead = await this.createLead({
          organizationId,
          fullName: rawName,
          phone: normalizedPhone,
          email: rawEmail,
          company: rawCompany,
          location: rawLocation,
          campaignId: options.campaignId || null,
          status: options.campaignId ? 'QUEUED' : 'NEW',
          qualificationStatus: [
            'HOT',
            'WARM',
            'COLD',
            'CALLBACK_REQUESTED',
            'APPOINTMENT_REQUESTED',
            'NOT_INTERESTED',
          ].includes(rawQualification)
            ? rawQualification
            : 'UNQUALIFIED',
          consentStatus,
          consentSource,
          source: options.source || 'CSV_IMPORT',
          notes: rawNotes,
          customMessage: rawMessage,
          dynamicVariables: dynamicVars,
          actorUserId,
          allowDuplicate: true, // Pre-checked above
        });

        processedPhonesInBatch.add(normalizedPhone);
        importedLeads.push(lead);
        newImportedCount++;
      } catch (err: any) {
        errors.push({
          row: rowNum,
          name: rawName,
          phone: telecomCompliance.maskPhone(normalizedPhone),
          error: err.message || 'Failed to save lead',
        });
      }
    }

    // Update campaign total_leads counter if campaignId specified
    if (options.campaignId) {
      await db.query(
        `UPDATE public.campaigns 
         SET total_leads = (SELECT COUNT(*)::int FROM public.leads WHERE campaign_id = $1),
             updated_at = NOW() 
         WHERE id = $1`,
        [options.campaignId]
      );
    }

    return {
      totalRows: lines.length - 1,
      importedCount: newImportedCount,
      reusedCount,
      duplicateCount,
      failedCount: errors.length,
      errors,
      leads: importedLeads,
    };
  }

  /**
   * Imports leads from Excel (.xlsx, .xls) workbook or raw buffer/base64 string.
   * Converts the first sheet to standard CSV, extracting all columns and dynamic variables,
   * verifying consent, and assigning to campaign or creating new contacts.
   */
  async importLeadsFromWorkbook(
    organizationId: string,
    fileBufferOrBase64: Buffer | string,
    options: CsvImportOptions = {},
    actorUserId?: string | null
  ): Promise<CsvImportResult> {
    if (!fileBufferOrBase64) {
      throw new Error('Workbook content cannot be empty');
    }

    let buffer: Buffer;
    if (Buffer.isBuffer(fileBufferOrBase64)) {
      buffer = fileBufferOrBase64;
    } else if (typeof fileBufferOrBase64 === 'string') {
      // Strip any data:application/...;base64, prefix if passed from file reader
      const cleanBase64 = fileBufferOrBase64.replace(/^data:[^;]+;base64,/, '').trim();
      buffer = Buffer.from(cleanBase64, 'base64');
    } else {
      throw new Error('Invalid workbook file format: expected Buffer or Base64 string');
    }

    if (buffer.length === 0) {
      throw new Error('Workbook file buffer is empty');
    }

    let workbook: XLSX.WorkBook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer' });
    } catch (parseErr: any) {
      throw new Error(`Failed to parse Excel workbook: ${parseErr.message}`);
    }

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new Error('Excel workbook contains no sheets');
    }

    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    if (!sheet) {
      throw new Error(`Worksheet "${firstSheetName}" is empty`);
    }

    // Convert sheet to CSV format
    const csvContent = XLSX.utils.sheet_to_csv(sheet);
    if (!csvContent || !csvContent.trim()) {
      throw new Error(`Worksheet "${firstSheetName}" has no readable rows`);
    }

    // Run through the robust CSV import engine (handles dynamic variables, consent, duplicates, campaign assignment)
    return await this.importLeadsFromCsv(
      organizationId,
      csvContent,
      {
        ...options,
        source: options.source || 'EXCEL_IMPORT',
      },
      actorUserId
    );
  }

  /**
   * Authorized single call dispatch to a lead
   */
  async dispatchCallToLead(options: {
    leadId: string;
    organizationId: string;
    agentId?: string | null;
    actorUserId?: string | null;
    bypassCallingHours?: boolean;
  }): Promise<any> {
    const { leadId, organizationId, agentId, actorUserId, bypassCallingHours } = options;

    // 1. Fetch lead
    const leadRes = await db.query(
      `SELECT * FROM public.leads WHERE id = $1 AND organization_id = $2`,
      [leadId, organizationId]
    );

    if (leadRes.rowCount === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    const lead = leadRes.rows[0];

    // 2. Strict Consent & DNC Checks
    if (lead.status === 'DNC') {
      throw new Error('Cannot initiate call: Lead is on the Do Not Call (DNC) list.');
    }

    if (lead.consent_status === 'REVOKED') {
      throw new Error('Cannot initiate call: Lead has explicitly revoked consent.');
    }

    // Check Organization Suppression / DND list
    const supRes = await db.query(
      `SELECT reason FROM public.compliance_suppression_list WHERE organization_id = $1 AND phone = $2`,
      [organizationId, lead.phone_e164]
    );
    if ((supRes.rowCount ?? 0) > 0) {
      throw new Error(`Cannot initiate call: Recipient is on the organization suppression list (${supRes.rows[0].reason}).`);
    }

    // 3. Resolve calling agent
    let targetAgentId = agentId;
    if (!targetAgentId) {
      // Find the first active agent for this organization
      const agentRes = await db.query(
        `SELECT id, name, bolna_agent_id FROM public.agents 
         WHERE organization_id = $1 AND is_active = TRUE
         ORDER BY created_at ASC LIMIT 1`,
        [organizationId]
      );
      if (agentRes.rowCount === 0) {
        throw new Error('No active AI calling agent available. Please create or activate an agent first.');
      }
      targetAgentId = agentRes.rows[0].id;
    }

    const agentDetailRes = await db.query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [targetAgentId, organizationId]
    );

    if (agentDetailRes.rowCount === 0) {
      throw new Error('Calling agent not found');
    }

    const agent = agentDetailRes.rows[0];

    // 4. Verify Calling Access via Billing Service
    const access = await billingService.verifyCallingAccess(organizationId);
    if (!access.allowed) {
      throw new Error(access.reason || 'Calling access suspended due to overdue invoice');
    }

    // 5. Statutory Calling Hours Check
    const orgRes = await db.query(
      `SELECT name, display_name, industry FROM public.organizations WHERE id = $1`,
      [organizationId]
    );
    const org = orgRes.rows[0];

    const scheduleValidation = telecomCompliance.validateDispatchSchedule({
      callCategory: 'PROMOTIONAL',
      organizationSettings: org,
      allowDevBypass: bypassCallingHours || process.env.ALLOW_DEV_TEST_CALLS === 'true',
    });

    if (!scheduleValidation.isPermitted) {
      await this.logLeadActivity({
        leadId,
        organizationId,
        activityType: 'CALL_DISPATCH_BLOCKED',
        description: `Call dispatch blocked outside TRAI hours (Current: ${scheduleValidation.currentIstTime})`,
        performedBy: actorUserId,
      });

      throw new Error(
        scheduleValidation.reason || 'Outbound calling is prohibited outside statutory TRAI hours (09:00 - 21:00 IST).'
      );
    }

    // 6. Voice agent check
    const bolnaAgentId = agent.bolna_agent_id;
    if (!bolnaAgentId) {
      throw new Error('Selected agent is not synchronized with the voice calling engine yet');
    }

    // 7. Dispatch call via voice engine
    const dispatchRes = await bolnaService.dispatchCall({
      agentId: bolnaAgentId,
      recipientPhone: lead.phone_e164,
      leadName: lead.full_name,
      userData: {
        lead_id: lead.id,
        lead_name: lead.full_name,
        email: lead.email,
        ...lead.dynamic_variables,
      },
      organizationId,
      bypassCallingHours: bypassCallingHours || process.env.ALLOW_DEV_TEST_CALLS === 'true',
    });

    // 8. Insert call record
    const callRes = await db.query(
      `INSERT INTO public.call_records (
         organization_id, agent_id, lead_id, provider_execution_id, bolna_execution_id,
         direction, call_type, status, sync_status, recipient_phone, caller_phone, start_time,
         dispatch_requested_at, provider_request_started_at, dispatch_accepted_at, billing_status, rate_per_minute
       ) VALUES ($1, $2, $3, $4, $4, 'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', $5, '+91-INDIACALLING', NOW(), NOW(), NOW(), NOW(), 'IN_PROGRESS', ${CUSTOMER_RATE_PER_MIN})
       RETURNING *`,
      [
        organizationId,
        agent.id,
        lead.id,
        dispatchRes.executionId,
        lead.phone_e164,
      ]
    );

    // 9. Update lead status to CONTACTED if it was NEW
    if (lead.status === 'NEW' || lead.status === 'QUEUED') {
      await db.query(
        `UPDATE public.leads SET status = 'CONTACTED', updated_at = NOW() WHERE id = $1`,
        [lead.id]
      );
    }

    // 10. Log activity
    await this.logLeadActivity({
      leadId,
      organizationId,
      activityType: 'CALL_DISPATCHED',
      description: `Outbound AI call dispatched with agent "${agent.name}" (Execution: ${dispatchRes.executionId})`,
      performedBy: actorUserId,
      metadata: {
        agentId: agent.id,
        executionId: dispatchRes.executionId,
        callRecordId: callRes.rows[0].id,
      },
    });

    return {
      success: true,
      message: 'Call dispatched successfully',
      callRecord: callRes.rows[0],
      executionId: dispatchRes.executionId,
      agentName: agent.name,
    };
  }
}

export const leadService = new LeadService();
