/**
 * India Calling — Call Data Synchronization Service
 * 
 * Handles complete call execution synchronization from Bolna AI:
 * - Real-time webhook processing
 * - Direct execution retrieval (GET /executions/:id)
 * - Idempotent billing settlement
 * - Full transcript, recording URL, timestamps, and provider metadata persistence
 * - Lead extraction & deduplication
 * - Manual on-demand sync for authorized users
 */

import { db } from '../db/db';
import { bolnaService } from './bolnaService';
import { extractionService } from './extractionService';
import { telecomCompliance } from '../compliance/telecomCompliance';

export interface SyncExecutionResult {
  success: boolean;
  callId?: string;
  executionId: string;
  status: string;
  syncStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  durationSeconds: number;
  billableAmountInr: number;
  recordingUrl?: string | null;
  transcriptText?: string | null;
  summary?: string | null;
  extractionData?: Record<string, any>;
  isDuplicate?: boolean;
  message?: string;
  error?: string;
}

export class CallSyncService {
  /**
   * Synchronizes an execution by ID, optionally merging incoming webhook payload
   */
  async syncExecution(
    executionId: string,
    webhookPayload?: any,
    options: { requestedByUserId?: string; organizationId?: string } = {}
  ): Promise<SyncExecutionResult> {
    if (!executionId) {
      return {
        success: false,
        executionId: '',
        status: 'UNKNOWN',
        syncStatus: 'FAILED',
        durationSeconds: 0,
        billableAmountInr: 0,
        error: 'Execution ID is required',
      };
    }

    // 1. Fetch Call Record
    let callRes = await db.query(
      `SELECT * FROM public.call_records WHERE bolna_execution_id = $1`,
      [executionId]
    );

    // If call record not immediately found, wait 300ms and retry once (for race conditions on fast webhooks)
    if (callRes.rowCount === 0) {
      await new Promise((r) => setTimeout(r, 300));
      callRes = await db.query(
        `SELECT * FROM public.call_records WHERE bolna_execution_id = $1`,
        [executionId]
      );
    }

    let call = callRes.rows[0];

    // If still not found and webhook payload has user_data / organization_id, provision placeholder
    if (!call && webhookPayload?.user_data?.organization_id) {
      const orgId = webhookPayload.user_data.organization_id;
      const agentId = webhookPayload.user_data.agent_id || null;
      const leadId = webhookPayload.user_data.lead_id || null;
      const phone = webhookPayload.user_number || webhookPayload.recipient_phone_number || '+910000000000';

      const insertRes = await db.query(
        `INSERT INTO public.call_records (
           organization_id, agent_id, lead_id, bolna_execution_id,
           direction, call_type, status, sync_status, recipient_phone,
           caller_phone, start_time
         ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'DIRECT', 'INITIATED', 'PENDING', $5, '+91-INDIACALLING', NOW())
         RETURNING *`,
        [orgId, agentId, leadId, executionId, phone]
      );
      call = insertRes.rows[0];
    }

    if (!call) {
      return {
        success: false,
        executionId,
        status: 'UNINDEXED',
        syncStatus: 'FAILED',
        durationSeconds: 0,
        billableAmountInr: 0,
        error: 'Call record not found in India Calling database',
      };
    }

    // Tenant boundary check if organizationId was supplied
    if (options.organizationId && call.organization_id !== options.organizationId) {
      return {
        success: false,
        executionId,
        status: 'FORBIDDEN',
        syncStatus: 'FAILED',
        durationSeconds: 0,
        billableAmountInr: 0,
        error: 'Cross-tenant call synchronization is strictly prohibited',
      };
    }

    // 2. Fetch latest execution details from Bolna if webhook payload is missing crucial data
    let fullExecution = webhookPayload || {};
    const rawStatus = (fullExecution.status || '').toLowerCase();
    const needsBolnaFetch =
      !webhookPayload ||
      (!fullExecution.transcript && !fullExecution.messages) ||
      (!fullExecution.recording_url && !fullExecution.audio_url && !fullExecution.telephony_data?.recording_url) ||
      (rawStatus === 'completed' && !fullExecution.conversation_duration && !fullExecution.telephony_data?.duration);

    if (needsBolnaFetch && bolnaService.isLive) {
      try {
        const liveExec = await bolnaService.getExecution(executionId);
        if (liveExec) {
          fullExecution = { ...liveExec, ...fullExecution };
        }
      } catch (err: any) {
        console.warn(`[CallSyncService] Could not fetch live execution from Bolna (${executionId}):`, err.message);
      }
    }

    // 3. Map status & detect lifecycle state
    const bolnaStatus = (fullExecution.status || call.status || 'INITIATED').toLowerCase();
    let normalizedStatus: string = 'INITIATED';
    let isTerminal = false;

    if (bolnaStatus === 'completed') {
      normalizedStatus = 'COMPLETED';
      isTerminal = true;
    } else if (bolnaStatus === 'failed') {
      normalizedStatus = 'FAILED';
      isTerminal = true;
    } else if (bolnaStatus === 'busy') {
      normalizedStatus = 'BUSY';
      isTerminal = true;
    } else if (bolnaStatus === 'no-answer' || bolnaStatus === 'no_answer') {
      normalizedStatus = 'NO_ANSWER';
      isTerminal = true;
    } else if (bolnaStatus === 'cancelled' || bolnaStatus === 'canceled') {
      normalizedStatus = 'CANCELLED';
      isTerminal = true;
    } else if (bolnaStatus === 'rejected') {
      normalizedStatus = 'REJECTED';
      isTerminal = true;
    } else if (bolnaStatus === 'in-progress' || bolnaStatus === 'in_progress' || bolnaStatus === 'connected') {
      normalizedStatus = 'IN_PROGRESS';
    } else if (bolnaStatus === 'ringing') {
      normalizedStatus = 'RINGING';
    } else if (bolnaStatus === 'call-disconnected') {
      // Disconnected: line dropped, but post-processing (transcript & recording) is pending
      normalizedStatus = 'COMPLETED';
      isTerminal = false; // Post-processing still pending
    }

    // Protect against out-of-order events:
    // If call is already in a terminal state and incoming event is non-terminal, retain terminal status
    const TERMINAL_CALL_STATUSES = new Set(['COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER', 'CANCELLED', 'REJECTED']);
    if (TERMINAL_CALL_STATUSES.has(call.status) && !isTerminal) {
      normalizedStatus = call.status;
      isTerminal = true;
    }

    // 4. Extract Call Timestamps, Duration & Termination
    const durationSeconds = Math.max(
      0,
      parseInt(
        String(
          fullExecution.conversation_duration ??
          fullExecution.telephony_data?.duration ??
          fullExecution.duration ??
          fullExecution.conversation_time ??
          call.duration_seconds ??
          0
        ),
        10
      )
    );

    const terminationReason =
      fullExecution.termination_reason ||
      fullExecution.telephony_data?.hangup_reason ||
      fullExecution.telephony_data?.hangup_by ||
      call.termination_reason ||
      (isTerminal ? 'normal_clearing' : null);

    // 5. Extract Recording URL & Transcripts
    const recordingUrl =
      fullExecution.recording_url ||
      fullExecution.audio_url ||
      fullExecution.telephony_data?.recording_url ||
      call.recording_url ||
      null;

    const transcriptText =
      fullExecution.transcript ||
      (Array.isArray(fullExecution.messages)
        ? fullExecution.messages.map((m: any) => `${m.role}: ${m.content}`).join('\n')
        : call.transcript_text || null);

    const transcriptJson = Array.isArray(fullExecution.messages)
      ? fullExecution.messages
      : call.transcript_json || [];

    // 6. Extract Provider Metadata & Costs
    const providerMetadata = {
      telephony_data: fullExecution.telephony_data || {},
      cost_breakdown: fullExecution.cost_breakdown || {},
      latency_data: fullExecution.latency_data || {},
      carrier: fullExecution.telephony_data?.to_number_carrier || null,
      provider: fullExecution.telephony_data?.provider || 'plivo',
      bolna_agent_id: fullExecution.agent_id || null,
      call_type: fullExecution.telephony_data?.call_type || call.call_type || 'OUTBOUND',
    };

    const providerCost = parseFloat(
      String(fullExecution.total_cost ?? fullExecution.cost ?? call.provider_cost ?? 0)
    );

    // 7. Extract Summary
    const summary =
      fullExecution.extracted_data?.General?.['Call Summary']?.subjective ||
      fullExecution.summary ||
      fullExecution.call_summary ||
      call.summary ||
      null;

    // 8. Fetch Organization Details for Industry & Telephony Rate
    const orgRes = await db.query(
      `SELECT id, name, industry, business_category, telephony_rate_per_min, balance_inr, unbilled_usage_inr
       FROM public.organizations WHERE id = $1`,
      [call.organization_id]
    );
    const org = orgRes.rows[0] || {};
    const orgRate = parseFloat(org.telephony_rate_per_min || '3.50');

    // 9. Lead & Conversation Extraction (TASK 2)
    const extractionResult = extractionService.processExtraction({
      transcript: transcriptText || '',
      organizationIndustry: org.industry || org.business_category,
      bolnaExtraction: fullExecution.extracted_data || {},
    });

    const extractionData = {
      ...extractionResult.fields,
      ...(fullExecution.extracted_data || {}),
      summary,
    };

    const qualificationStatus = extractionResult.classification;
    const evidenceCitations = extractionResult.classificationEvidence;
    const sentiment = fullExecution.sentiment || (qualificationStatus === 'HOT' ? 'POSITIVE' : 'NEUTRAL');
    const intent = fullExecution.intent || extractionResult.fields.product_or_service_requirement || 'INQUIRY';

    // 10. Billing Calculation (Part 8 & Task 1 Idempotency Rules)
    const isConnected = normalizedStatus === 'COMPLETED' && durationSeconds > 0;
    const chargeInfo = telecomCompliance.calculateCustomerCharge(durationSeconds, isConnected, orgRate);

    // 11. Determine Sync Completion Status
    let syncStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' = 'PENDING';
    if (bolnaStatus === 'call-disconnected') {
      syncStatus = 'PENDING';
    } else if (!isTerminal) {
      syncStatus = 'IN_PROGRESS';
    } else {
      // Terminal state: mark COMPLETED if recording or transcript is available,
      // or if call failed/busy with zero duration where media will not be generated
      if (recordingUrl || transcriptText || ['FAILED', 'BUSY', 'NO_ANSWER', 'REJECTED', 'CANCELLED'].includes(normalizedStatus)) {
        syncStatus = 'COMPLETED';
      } else {
        // Delayed Bolna post-processing (recording/transcript still compiling)
        syncStatus = 'PENDING';
      }
    }

    // 12. ACID Transaction for Idempotent Persistence & Billing
    let isDuplicateBilling = false;

    await db.transaction(async (client) => {
      // Check if billing already settled for this call
      const existingTx = await client.query(
        `SELECT id FROM public.credit_transactions
         WHERE organization_id = $1 AND call_record_id = $2 AND type = 'SETTLEMENT'`,
        [call.organization_id, call.id]
      );

      if (existingTx.rowCount && existingTx.rowCount > 0) {
        isDuplicateBilling = true;
      }

      // Update call record
      await client.query(
        `UPDATE public.call_records
         SET status = $1,
             sync_status = $2,
             duration_seconds = $3,
             billable_seconds = $4,
             billable_amount_inr = $5,
             provider_cost = $6,
             recording_url = COALESCE($7, recording_url),
             transcript_text = COALESCE($8, transcript_text),
             transcript_json = COALESCE($9::jsonb, transcript_json),
             summary = COALESCE($10, summary),
             extraction_data = $11::jsonb,
             qualification_status = $12,
             evidence_citations = $13::jsonb,
             provider_metadata = $14::jsonb,
             sentiment = $15,
             intent = $16,
             termination_reason = COALESCE($17, termination_reason),
             end_time = CASE WHEN $18 THEN COALESCE(end_time, NOW()) ELSE end_time END,
             updated_at = NOW()
         WHERE id = $19`,
        [
          normalizedStatus,
          syncStatus,
          chargeInfo.durationSeconds,
          chargeInfo.billableSeconds,
          chargeInfo.customerCharge,
          providerCost,
          recordingUrl,
          transcriptText,
          JSON.stringify(transcriptJson),
          summary,
          JSON.stringify(extractionData),
          qualificationStatus,
          JSON.stringify(evidenceCitations),
          JSON.stringify(providerMetadata),
          sentiment,
          intent,
          terminationReason,
          isTerminal,
          call.id,
        ]
      );

      // Postpaid Billing Settlement (Strictly Idempotent)
      if (isTerminal && chargeInfo.customerCharge > 0 && !isDuplicateBilling) {
        const updateOrg = await client.query(
          `UPDATE public.organizations
           SET unbilled_usage_inr = COALESCE(unbilled_usage_inr, 0) + $1,
               updated_at = NOW()
           WHERE id = $2
           RETURNING unbilled_usage_inr, balance_inr`,
          [chargeInfo.customerCharge, call.organization_id]
        );

        const currentUnbilled = parseFloat(updateOrg.rows[0]?.unbilled_usage_inr || '0');
        const balance = parseFloat(updateOrg.rows[0]?.balance_inr || '0');

        await client.query(
          `INSERT INTO public.credit_transactions (
             organization_id, call_record_id, type, amount_inr,
             balance_after_inr, reference_id, description, metadata
           ) VALUES ($1, $2, 'SETTLEMENT', $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [
            call.organization_id,
            call.id,
            chargeInfo.customerCharge,
            balance,
            executionId,
            `Call execution billing: ${chargeInfo.durationSeconds}s (${chargeInfo.billedMinutes} min at ₹${orgRate.toFixed(2)}/min). Execution: ${executionId}`,
            JSON.stringify({
              executionId,
              durationSeconds: chargeInfo.durationSeconds,
              billedMinutes: chargeInfo.billedMinutes,
              ratePerMinute: orgRate,
              billingMode: 'POSTPAID',
              unbilledUsageInr: currentUnbilled,
            }),
          ]
        );

        await client.query(
          `UPDATE public.call_records SET billing_status = 'UNBILLED' WHERE id = $1`,
          [call.id]
        );
      }

      // Lead Management & Deduplication
      const extractedPhone = extractionData.phone_number || call.recipient_phone;
      const extractedName = extractionData.customer_name || 'Prospect';

      let leadId = call.lead_id;

      if (!leadId && extractedPhone) {
        // Check if lead already exists for this tenant
        const leadLookup = await client.query(
          `SELECT id FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2`,
          [call.organization_id, extractedPhone]
        );

        if (leadLookup.rowCount && leadLookup.rowCount > 0) {
          leadId = leadLookup.rows[0].id;
        } else if (extractedName && extractedName !== 'Prospect') {
          // Create new lead without duplicates
          const newLead = await client.query(
            `INSERT INTO public.leads (
               organization_id, full_name, phone_e164, status, metadata
             ) VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [
              call.organization_id,
              extractedName,
              extractedPhone,
              qualificationStatus === 'HOT' ? 'QUALIFIED' : 'CONTACTED',
              JSON.stringify({
                source: 'VOICE_CALL_EXTRACTION',
                callId: call.id,
                executionId,
              }),
            ]
          );
          leadId = newLead.rows[0].id;
        }

        if (leadId) {
          await client.query(
            `UPDATE public.call_records SET lead_id = $1 WHERE id = $2`,
            [leadId, call.id]
          );
        }
      }

      // Update lead status and last call metadata
      if (leadId) {
        let newLeadStatus = 'CONTACTED';
        if (qualificationStatus === 'HOT') newLeadStatus = 'QUALIFIED';
        else if (qualificationStatus === 'WARM') newLeadStatus = 'INTERESTED';
        else if (qualificationStatus === 'NOT_INTERESTED') newLeadStatus = 'NOT_INTERESTED';

        await client.query(
          `UPDATE public.leads
           SET status = $1,
               metadata = jsonb_set(
                 COALESCE(metadata, '{}'::jsonb),
                 '{lastCall}',
                 $2::jsonb
               ),
               updated_at = NOW()
           WHERE id = $3`,
          [
            newLeadStatus,
            JSON.stringify({
              callId: call.id,
              executionId,
              qualification: qualificationStatus,
              durationSeconds,
              summary,
            }),
            leadId,
          ]
        );
      }
    });

    // 13. Audit Log
    await db.query(
      `INSERT INTO public.audit_logs (
         organization_id, user_id, action, resource_type, resource_id, details
       ) VALUES ($1, $2, 'BOLNA_CALL_SYNCED', 'CALL', $3, $4)`,
      [
        call.organization_id,
        options.requestedByUserId || null,
        call.id,
        JSON.stringify({
          executionId,
          status: normalizedStatus,
          syncStatus,
          durationSeconds,
          chargeInr: chargeInfo.customerCharge,
          isDuplicateBilling,
          hasRecording: Boolean(recordingUrl),
          hasTranscript: Boolean(transcriptText),
          callType: call.call_type || 'OUTBOUND',
        }),
      ]
    );

    // 14. Customer CRM Webhook Notification (call.completed)
    if (normalizedStatus === 'COMPLETED') {
      import('./crmWebhookService')
        .then(({ crmWebhookService }) => {
          crmWebhookService.dispatchEvent({
            organizationId: call.organization_id,
            eventType: 'call.completed',
            data: {
              callId: call.id,
              executionId,
              status: normalizedStatus,
              recipientPhone: call.recipient_phone,
              durationSeconds,
              billableAmountInr: chargeInfo.customerCharge,
              recordingUrl,
              summary,
              qualificationStatus,
              extractionData,
            },
          }).catch(() => {});
        })
        .catch(() => {});

      // 15. In-App Notification (CALL_COMPLETED / CALL_QUALIFIED)
      if (durationSeconds > 0 || qualificationStatus === 'HOT' || qualificationStatus === 'WARM') {
        const isQualified = qualificationStatus === 'HOT' || qualificationStatus === 'WARM';
        import('./notificationService')
          .then(({ notificationService }) => {
            notificationService.createNotification({
              organizationId: call.organization_id,
              category: 'CALL',
              type: isQualified ? 'CALL_QUALIFIED' : 'CALL_COMPLETED',
              title: isQualified
                ? `Qualified Lead: ${(extractionData as any)?.customer_name || 'Prospect'} (${qualificationStatus})`
                : `Call Completed: ${call.recipient_phone}`,
              message: summary || `Call duration: ${durationSeconds}s. Outcome: ${normalizedStatus}.`,
              priority: isQualified ? 'SUCCESS' : 'INFO',
              link: `/dashboard/calls`,
              metadata: {
                callId: call.id,
                recipientPhone: call.recipient_phone,
                durationSeconds,
                qualificationStatus,
              },
              idempotencyKey: `call:${call.id}:COMPLETED`,
            }).catch((err) => console.error('Call notification error:', err));
          })
          .catch(() => {});
      }
    }

    return {
      success: true,
      callId: call.id,
      executionId,
      status: normalizedStatus,
      syncStatus,
      durationSeconds,
      billableAmountInr: chargeInfo.customerCharge,
      recordingUrl,
      transcriptText,
      summary,
      extractionData,
      isDuplicate: isDuplicateBilling,
      message: 'Call execution synchronized successfully',
    };
  }
}

export const callSyncService = new CallSyncService();
