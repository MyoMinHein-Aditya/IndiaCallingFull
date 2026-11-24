import { db } from '@/lib/db/db';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { leadScoringService } from '@/lib/services/leadScoringService';
import { aiLeadAnalysisService } from '@/lib/services/aiLeadAnalysisService';

export interface LeadRecoveryReport {
  totalCallsInspected: number;
  callsAlreadyLinked: number;
  uniqueCustomersIdentified: number;
  leadsCreated: number;
  leadsUpdated: number;
  callsLinked: number;
  callsPendingAnalysis: number;
  duplicatesPrevented: number;
  failedRecoveries: number;
  details: Array<{
    callId: string;
    organizationId: string;
    phone: string;
    customerName: string;
    status: string;
    action: 'LINKED_EXISTING' | 'CREATED_AND_LINKED' | 'UPDATED_AND_LINKED' | 'FAILED';
    leadId?: string;
    reason?: string;
  }>;
}

export class LeadRecoveryService {
  /**
   * Scans historical call records and reconciles them into the Leads pipeline.
   * Ensures every eligible call with identifiable contact information is linked to a canonical Lead record.
   * Multiple calls from the same customer phone are consolidated into ONE lead card.
   * Configured scoring rules and AI requirement extractions are applied.
   */
  async recoverMissingLeads(organizationId?: string): Promise<LeadRecoveryReport> {
    const report: LeadRecoveryReport = {
      totalCallsInspected: 0,
      callsAlreadyLinked: 0,
      uniqueCustomersIdentified: 0,
      leadsCreated: 0,
      leadsUpdated: 0,
      callsLinked: 0,
      callsPendingAnalysis: 0,
      duplicatesPrevented: 0,
      failedRecoveries: 0,
      details: [],
    };

    // 1. Get total calls count
    let countQuery = `
      SELECT 
        count(*)::int as total, 
        count(*) filter (where lead_id is not null)::int as linked,
        count(*) filter (where lead_id is null)::int as unlinked
      FROM public.call_records
    `;
    const countParams: any[] = [];
    if (organizationId) {
      countQuery += ` WHERE organization_id = $1`;
      countParams.push(organizationId);
    }
    const countRes = await db.query(countQuery, countParams);
    report.totalCallsInspected = countRes.rows[0]?.total || 0;
    report.callsAlreadyLinked = countRes.rows[0]?.linked || 0;

    // 2. Fetch all calls that need reconciliation (lead_id IS NULL or lead metadata needs sync)
    let unlinkedQuery = `
      SELECT cr.id, cr.organization_id, cr.campaign_id, cr.agent_id,
             cr.recipient_phone, cr.status, cr.qualification_status,
             cr.call_type, cr.summary, cr.transcript_text, cr.duration_seconds,
             cr.extraction_data, cr.created_at, cr.bolna_execution_id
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

    // Group calls by unique customer phone per organization
    const customerPhoneMap = new Map<string, any[]>();
    for (const call of unlinkedRes.rows) {
      let normalizedPhone: string;
      try {
        normalizedPhone = telecomCompliance.normalizeIndiaPhone(call.recipient_phone);
      } catch {
        normalizedPhone = (call.recipient_phone || '').trim();
      }

      if (!normalizedPhone || normalizedPhone.length < 5) {
        report.failedRecoveries++;
        report.details.push({
          callId: call.id,
          organizationId: call.organization_id,
          phone: call.recipient_phone || 'UNKNOWN',
          customerName: 'Unknown',
          status: call.status,
          action: 'FAILED',
          reason: 'Missing or unparseable phone number',
        });
        continue;
      }

      const mapKey = `${call.organization_id}:::${normalizedPhone}`;
      if (!customerPhoneMap.has(mapKey)) {
        customerPhoneMap.set(mapKey, []);
      }
      customerPhoneMap.get(mapKey)!.push({ ...call, normalizedPhone });
    }

    report.uniqueCustomersIdentified = customerPhoneMap.size;

    // Process each unique customer phone group
    for (const [mapKey, calls] of customerPhoneMap.entries()) {
      const [orgId, normalizedPhone] = mapKey.split(':::');

      try {
        // Resolve best customer name across all calls in this group
        let detectedName: string | null = null;
        let bestSummary: string | null = null;
        let bestCampaignId: string | null = null;
        let bestCallType: string | null = null;
        let totalAttempts = calls.length;

        for (const call of calls) {
          if (!bestCampaignId && call.campaign_id) bestCampaignId = call.campaign_id;
          if (!bestSummary && call.summary) bestSummary = call.summary;
          if (!bestCallType && call.call_type) bestCallType = call.call_type;

          const ext = call.extraction_data || {};
          if (ext.customer_name && typeof ext.customer_name === 'string' && ext.customer_name.trim()) {
            detectedName = ext.customer_name.trim();
          } else if (ext.name && typeof ext.name === 'string' && ext.name.trim()) {
            detectedName = ext.name.trim();
          } else if (ext.full_name && typeof ext.full_name === 'string' && ext.full_name.trim()) {
            detectedName = ext.full_name.trim();
          } else if (ext.customer?.name && typeof ext.customer.name === 'string' && ext.customer.name.trim()) {
            detectedName = ext.customer.name.trim();
          }

          // Check if transcript contains an explicit name match
          if (!detectedName && call.transcript_text) {
            const t = call.transcript_text;
            const match = t.match(/(?:kya\s+meri\s+baat|speaking\s+with|am\s+i\s+talking\s+to|is\s+this)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i)
              || t.match(/(?:User|Customer|Caller):\s*(?:Haan,?\s*)?(?:main\s+|mera naam\s+|I am\s+|this is\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)/i);
            if (match?.[1]) {
              detectedName = match[1].replace(/\s+(ji|sir|madam|bol\s+raha|speaking|here).*$/i, '').trim();
            }
          }
        }

        // Check campaign_leads if still not found
        if (!detectedName && bestCampaignId) {
          const campLead = await db.query(
            `SELECT full_name FROM public.campaign_leads WHERE campaign_id = $1 AND phone_e164 = $2 LIMIT 1`,
            [bestCampaignId, normalizedPhone]
          );
          if (campLead.rows[0]?.full_name) {
            detectedName = campLead.rows[0].full_name;
          }
        }

        // Check if an existing lead exists for this organization and phone
        let leadId: string | null = null;
        let actionTaken: 'LINKED_EXISTING' | 'CREATED_AND_LINKED' | 'UPDATED_AND_LINKED' = 'LINKED_EXISTING';

        const leadLookup = await db.query(
          `SELECT id, full_name, campaign_id, qualification_status, lead_temperature, source
           FROM public.leads
           WHERE organization_id = $1 AND phone_e164 = $2
           ORDER BY created_at ASC
           LIMIT 1`,
          [orgId, normalizedPhone]
        );

        const prospectFallback = `Contact (${normalizedPhone.slice(-4)})`;
        const resolvedName = detectedName || prospectFallback;

        if (leadLookup.rowCount && leadLookup.rowCount > 0) {
          leadId = leadLookup.rows[0].id;
          const currentLeadName = leadLookup.rows[0].full_name || '';

          // If current lead has generic placeholder name and we found a real name, update it
          if (
            detectedName &&
            (currentLeadName.startsWith('Prospect') || currentLeadName.startsWith('Contact') || currentLeadName === 'Direct Contact')
          ) {
            await db.query(
              `UPDATE public.leads SET full_name = $1, updated_at = NOW() WHERE id = $2`,
              [detectedName, leadId]
            );
            actionTaken = 'UPDATED_AND_LINKED';
            report.leadsUpdated++;
          } else {
            actionTaken = 'LINKED_EXISTING';
          }

          // If lead has no campaign and call has campaign, backfill campaign_id
          if (!leadLookup.rows[0].campaign_id && bestCampaignId) {
            await db.query(
              `UPDATE public.leads SET campaign_id = $1, updated_at = NOW() WHERE id = $2`,
              [bestCampaignId, leadId]
            );
          }

          // Count duplicate calls consolidated
          if (calls.length > 1) {
            report.duplicatesPrevented += (calls.length - 1);
          }
        } else {
          // Determine canonical source
          const source = bestCallType === 'TEST'
            ? 'TEST'
            : bestCallType === 'CAMPAIGN'
            ? 'CAMPAIGN'
            : bestCallType === 'DIRECT' || bestCallType === 'SINGLE_CUSTOMER'
            ? 'SINGLE_CUSTOMER'
            : 'CALL_HISTORY';

          const primaryCall = calls[0];
          const newLead = await db.query(
            `INSERT INTO public.leads (
               organization_id, campaign_id, full_name, phone_e164, status,
               qualification_status, lead_temperature, source, notes, call_attempts, metadata, created_at, updated_at
             ) VALUES ($1, $2, $3, $4, 'CONTACTED', 'UNQUALIFIED', 'UNCLASSIFIED', $5, $6, $7, $8, $9, NOW())
             RETURNING id`,
            [
              orgId,
              bestCampaignId || null,
              resolvedName,
              normalizedPhone,
              source,
              bestSummary || null,
              totalAttempts,
              JSON.stringify({
                reconciledFromCallIds: calls.map((c: any) => c.id),
                primaryExecutionId: primaryCall.bolna_execution_id,
                callType: bestCallType,
              }),
              primaryCall.created_at || new Date().toISOString(),
            ]
          );

          leadId = newLead.rows[0]?.id || null;
          actionTaken = 'CREATED_AND_LINKED';
          report.leadsCreated++;

          if (calls.length > 1) {
            report.duplicatesPrevented += (calls.length - 1);
          }
        }

        if (leadId) {
          // Link ALL calls in this group to this single lead ID
          for (const call of calls) {
            await db.query(
              `UPDATE public.call_records SET lead_id = $1, updated_at = NOW() WHERE id = $2`,
              [leadId, call.id]
            );
            report.callsLinked++;

            report.details.push({
              callId: call.id,
              organizationId: orgId,
              phone: normalizedPhone,
              customerName: resolvedName,
              status: call.status,
              action: actionTaken,
              leadId,
            });

            // If call has a transcript and hasn't been analyzed by AI yet, analyze it
            if (call.transcript_text && call.transcript_text.trim().length >= 25) {
              const analysisCheck = await db.query(
                `SELECT id FROM public.transcript_lead_analyses WHERE call_id = $1 LIMIT 1`,
                [call.id]
              );
              if (!analysisCheck.rowCount || analysisCheck.rowCount === 0) {
                try {
                  report.callsPendingAnalysis++;
                  await aiLeadAnalysisService.analyzeCallTranscript(call.id);
                } catch {
                  // Non-blocking fallback
                }
              }
            }
          }
        } else {
          report.failedRecoveries += calls.length;
          for (const call of calls) {
            report.details.push({
              callId: call.id,
              organizationId: orgId,
              phone: normalizedPhone,
              customerName: resolvedName,
              status: call.status,
              action: 'FAILED',
              reason: 'Database insertion did not return lead ID',
            });
          }
        }
      } catch (groupErr: any) {
        report.failedRecoveries += calls.length;
        for (const call of calls) {
          report.details.push({
            callId: call.id,
            organizationId: orgId,
            phone: normalizedPhone,
            customerName: 'Error',
            status: call.status,
            action: 'FAILED',
            reason: groupErr.message || 'Database error during customer reconciliation',
          });
        }
      }
    }

    // 3. Recalculate leads scoring and temperature consistency
    if (organizationId) {
      try {
        await leadScoringService.recalculateLeads(organizationId);
      } catch {
        // Safe fallback
      }
    }

    return report;
  }
}

export const leadRecoveryService = new LeadRecoveryService();
