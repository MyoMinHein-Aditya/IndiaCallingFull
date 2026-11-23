import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';

export interface LeadRecoveryReport {
  totalCallsInspected: number;
  callsAlreadyLinked: number;
  missingLeadsIdentified: number;
  leadsRecovered: number;
  callsPendingAnalysis: number;
  failedRecoveries: number;
  details: Array<{
    callId: string;
    organizationId: string;
    phone: string;
    status: string;
    action: 'LINKED_EXISTING' | 'CREATED_AND_LINKED' | 'FAILED';
    leadId?: string;
    reason?: string;
  }>;
}

export class LeadRecoveryService {
  /**
   * Scans all historical call records in PostgreSQL that have no linked lead (lead_id IS NULL).
   * Idempotently resolves or creates the associated Lead record, preserving all metadata,
   * caller information, and timestamps, and links call_records.lead_id.
   */
  async recoverMissingLeads(organizationId?: string): Promise<LeadRecoveryReport> {
    const report: LeadRecoveryReport = {
      totalCallsInspected: 0,
      callsAlreadyLinked: 0,
      missingLeadsIdentified: 0,
      leadsRecovered: 0,
      callsPendingAnalysis: 0,
      failedRecoveries: 0,
      details: [],
    };

    // 1. Get total calls count
    let countQuery = `SELECT count(*)::int as total, count(*) filter (where lead_id is not null)::int as linked FROM public.call_records`;
    const countParams: any[] = [];
    if (organizationId) {
      countQuery += ` WHERE organization_id = $1`;
      countParams.push(organizationId);
    }
    const countRes = await db.query(countQuery, countParams);
    report.totalCallsInspected = countRes.rows[0]?.total || 0;
    report.callsAlreadyLinked = countRes.rows[0]?.linked || 0;

    // 2. Fetch calls with missing lead_id
    let unlinkedQuery = `
      SELECT cr.id, cr.organization_id, cr.campaign_id, cr.agent_id,
             cr.recipient_phone, cr.status, cr.qualification_status,
             cr.call_type, cr.summary, cr.transcript_text, cr.duration_seconds,
             cr.created_at, cr.bolna_execution_id
      FROM public.call_records cr
      WHERE cr.lead_id IS NULL
    `;
    const unlinkedParams: any[] = [];
    if (organizationId) {
      unlinkedQuery += ` AND cr.organization_id = $1`;
      unlinkedParams.push(organizationId);
    }
    unlinkedQuery += ` ORDER BY cr.created_at ASC`;

    const unlinkedRes = await db.query(unlinkedQuery, unlinkedParams);
    report.missingLeadsIdentified = unlinkedRes.rowCount || 0;

    for (const call of unlinkedRes.rows) {
      try {
        let normalizedPhone: string;
        try {
          normalizedPhone = telecomCompliance.normalizeIndiaPhone(call.recipient_phone);
        } catch {
          normalizedPhone = (call.recipient_phone || '').trim();
        }

        if (!normalizedPhone) {
          report.failedRecoveries++;
          report.details.push({
            callId: call.id,
            organizationId: call.organization_id,
            phone: call.recipient_phone || 'UNKNOWN',
            status: call.status,
            action: 'FAILED',
            reason: 'Missing or unparseable phone number',
          });
          continue;
        }

        // Check if an existing lead exists for this organization and phone
        let leadId: string | null = null;
        let actionTaken: 'LINKED_EXISTING' | 'CREATED_AND_LINKED' = 'LINKED_EXISTING';

        const leadLookup = await db.query(
          `SELECT id, campaign_id, qualification_status, lead_temperature
           FROM public.leads
           WHERE organization_id = $1 AND phone_e164 = $2
           ORDER BY created_at ASC
           LIMIT 1`,
          [call.organization_id, normalizedPhone]
        );

        if (leadLookup.rowCount && leadLookup.rowCount > 0) {
          leadId = leadLookup.rows[0].id;
          actionTaken = 'LINKED_EXISTING';

          // If lead has no campaign and call has campaign, backfill campaign_id
          if (!leadLookup.rows[0].campaign_id && call.campaign_id) {
            await db.query(
              `UPDATE public.leads SET campaign_id = $1, updated_at = NOW() WHERE id = $2`,
              [call.campaign_id, leadId]
            );
          }
        } else {
          // Create new lead record without duplicates
          const prospectName = `Prospect (${normalizedPhone.slice(-4)})`;

          const qualStatus = (call.qualification_status && ['HOT', 'WARM', 'COLD', 'CALLBACK_REQUESTED', 'APPOINTMENT_REQUESTED', 'NOT_INTERESTED', 'NEEDS_REVIEW'].includes(call.qualification_status))
            ? call.qualification_status
            : 'UNQUALIFIED';

          const leadTemp = (qualStatus === 'HOT' || qualStatus === 'WARM' || qualStatus === 'COLD')
            ? qualStatus
            : (call.status === 'COMPLETED' ? 'WARM' : 'UNCLASSIFIED');

          const leadStatus = qualStatus === 'HOT'
            ? 'QUALIFIED'
            : qualStatus === 'WARM'
            ? 'INTERESTED'
            : qualStatus === 'NOT_INTERESTED'
            ? 'NOT_INTERESTED'
            : 'CONTACTED';

          const newLead = await db.query(
            `INSERT INTO public.leads (
               organization_id, campaign_id, full_name, phone_e164, status,
               qualification_status, lead_temperature, source, notes, metadata, created_at, updated_at
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
             RETURNING id`,
            [
              call.organization_id,
              call.campaign_id || null,
              prospectName,
              normalizedPhone,
              leadStatus,
              qualStatus,
              leadTemp,
              call.call_type || 'CALL_HISTORY_RECOVERY',
              call.summary || null,
              JSON.stringify({
                recoveredFromCallId: call.id,
                executionId: call.bolna_execution_id,
                callType: call.call_type,
                durationSeconds: call.duration_seconds || 0,
              }),
              call.created_at || new Date().toISOString(),
            ]
          );

          leadId = newLead.rows[0]?.id || null;
          actionTaken = 'CREATED_AND_LINKED';
        }

        if (leadId) {
          await db.query(
            `UPDATE public.call_records SET lead_id = $1, updated_at = NOW() WHERE id = $2`,
            [leadId, call.id]
          );

          report.leadsRecovered++;
          report.details.push({
            callId: call.id,
            organizationId: call.organization_id,
            phone: normalizedPhone,
            status: call.status,
            action: actionTaken,
            leadId,
          });

          // Check if transcript is present but pending AI analysis
          if (call.transcript_text && call.transcript_text.trim().length >= 25) {
            const analysisCheck = await db.query(
              `SELECT id FROM public.transcript_lead_analyses WHERE call_id = $1 LIMIT 1`,
              [call.id]
            );
            if (!analysisCheck.rowCount || analysisCheck.rowCount === 0) {
              report.callsPendingAnalysis++;
            }
          }
        } else {
          report.failedRecoveries++;
          report.details.push({
            callId: call.id,
            organizationId: call.organization_id,
            phone: normalizedPhone,
            status: call.status,
            action: 'FAILED',
            reason: 'Database insertion did not return lead ID',
          });
        }
      } catch (callErr: any) {
        report.failedRecoveries++;
        report.details.push({
          callId: call.id,
          organizationId: call.organization_id,
          phone: call.recipient_phone || 'UNKNOWN',
          status: call.status,
          action: 'FAILED',
          reason: callErr.message || 'Unknown database error',
        });
      }
    }

    return report;
  }
}

export const leadRecoveryService = new LeadRecoveryService();
