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
import { billingService } from '../billing/billingService';
import { leadScoringService } from './leadScoringService';

export interface SyncExecutionResult {
  success: boolean;
  callId?: string;
  executionId: string;
  status: string;
  syncStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'SYNCED';
  durationSeconds: number;
  billableAmountInr: number;
  recordingUrl?: string | null;
  transcriptText?: string | null;
  summary?: string | null;
  extractionData?: Record<string, any>;
  transferStatus?: string | null;
  transferDestination?: string | null;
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
           caller_phone, start_time, rate_per_minute, billing_status
         ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'DIRECT', 'INITIATED', 'PENDING', $5, '+91-INDIACALLING', NOW(), 5.0000, 'UNBILLED')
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
    let fullExecution = webhookPayload ? { ...webhookPayload } : {};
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
          fullExecution = {
            ...liveExec,
            ...fullExecution,
            transcript: liveExec.transcript || fullExecution.transcript,
            summary: liveExec.summary || fullExecution.summary,
            telephony_data: {
              ...(liveExec.telephony_data || {}),
              ...(fullExecution.telephony_data || {}),
            },
            recording_url: liveExec.telephony_data?.recording_url || liveExec.recording_url || fullExecution.recording_url,
            total_cost: liveExec.total_cost ?? fullExecution.total_cost,
            extracted_data: {
              ...(liveExec.extracted_data || {}),
              ...(fullExecution.extracted_data || {}),
            },
            termination_reason: liveExec.termination_reason || liveExec.telephony_data?.hangup_reason || fullExecution.termination_reason,
          };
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
    const isAlreadyTerminal = TERMINAL_CALL_STATUSES.has(call.status);
    if (isAlreadyTerminal && !isTerminal) {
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

    let transcriptJson = Array.isArray(fullExecution.messages)
      ? fullExecution.messages
      : (Array.isArray(fullExecution.conversation_history)
        ? fullExecution.conversation_history
        : call.transcript_json || []);

    if ((!transcriptJson || transcriptJson.length === 0) && transcriptText) {
      const lines = transcriptText.split('\n');
      const turns: Array<{ role: string; content: string }> = [];
      for (const line of lines) {
        const match = line.match(/^(assistant|user|agent|caller|system):\s*(.*)$/i);
        if (match) {
          const rawRole = match[1].toLowerCase();
          const role = (rawRole === 'agent' || rawRole === 'assistant') ? 'assistant' : 'user';
          turns.push({ role, content: match[2].trim() });
        } else if (line.trim() && turns.length > 0) {
          turns[turns.length - 1].content += ' ' + line.trim();
        }
      }
      if (turns.length > 0) {
        transcriptJson = turns;
      }
    }

    // 6. Extract Provider Metadata & Costs
    // 6b. Live Call Transfer Resolution & Lifecycle State Machine
    const transferCallData = fullExecution.transfer_call_data || fullExecution.telephony_data?.transfer_call_data || null;
    const toolCallLogs = Array.isArray(fullExecution.tool_call_logs) ? fullExecution.tool_call_logs : [];
    const hasTransferToolCall =
      toolCallLogs.some((t: any) =>
        t.tool_name === 'transfer_call' ||
        t.name === 'transfer_call' ||
        (typeof t.tool_name === 'string' && t.tool_name.startsWith('transfer_call')) ||
        (typeof t.name === 'string' && t.name.startsWith('transfer_call'))
      ) ||
      Boolean(fullExecution.extracted_data?.transfer_call) ||
      (Array.isArray(fullExecution.tools_called) && fullExecution.tools_called.includes('transfer_call')) ||
      (Array.isArray(fullExecution.tool_calls) && fullExecution.tool_calls.some((t: any) => t.name === 'transfer_call' || t.tool_name === 'transfer_call'));

    // Extract destination phone from transfer data or call record
    const resolvedTransferDestination =
      transferCallData?.to_number ||
      transferCallData?.destination ||
      call.transfer_destination ||
      null;

    // Terminal transfer states
    const TERMINAL_TRANSFER_STATUSES = new Set(['TRANSFERRED', 'FAILED', 'BUSY', 'NO_ANSWER', 'REJECTED']);
    const isCurrentTransferTerminal = call.transfer_status && TERMINAL_TRANSFER_STATUSES.has(call.transfer_status);

    let resolvedTransferStatus: string | null = call.transfer_status || null;

    if (!isCurrentTransferTerminal) {
      const rawTransferStatus = (transferCallData?.status || '').toLowerCase();
      const rawTermReason = (terminationReason || '').toLowerCase();

      // Check Stage 3: Actual Transfer Completion (provider confirmed destination answered)
      if (
        rawTransferStatus === 'completed' ||
        rawTermReason === 'destination_hung_up' ||
        rawTermReason === 'call_transferred' ||
        rawTermReason === 'transfer_completed'
      ) {
        resolvedTransferStatus = 'TRANSFERRED';
      }
      // Check Stage 3 Failures:
      else if (
        rawTransferStatus === 'busy' ||
        rawTermReason === 'destination_busy' ||
        rawTermReason === 'transfer_busy'
      ) {
        resolvedTransferStatus = 'BUSY';
      } else if (
        rawTransferStatus === 'no-answer' ||
        rawTransferStatus === 'no_answer' ||
        rawTermReason === 'destination_no_answer' ||
        rawTermReason === 'transfer_no_answer'
      ) {
        resolvedTransferStatus = 'NO_ANSWER';
      } else if (
        rawTransferStatus === 'failed' ||
        rawTransferStatus === 'rejected' ||
        rawTermReason === 'transfer_failed' ||
        rawTermReason === 'transfer_rejected'
      ) {
        resolvedTransferStatus = 'FAILED';
      }
      // Check Stage 2: Provider Transfer Acceptance / In-Progress
      else if (
        rawTransferStatus === 'in-progress' ||
        rawTransferStatus === 'in_progress' ||
        rawTransferStatus === 'initiated' ||
        (transferCallData && transferCallData.provider_call_id)
      ) {
        resolvedTransferStatus = 'INITIATED';
      }
      // Check Stage 1: AI Transfer Request
      else if (hasTransferToolCall) {
        resolvedTransferStatus = 'REQUESTED';
      }
      // Check if conversation transcript shows AI initiated pre-transfer announcement
      else if (
        transcriptText &&
        (transcriptText.includes('कॉल कनेक्ट करवा रही हूँ') ||
         transcriptText.includes('कॉल ट्रांसफर') ||
         transcriptText.includes('transfer the call for you'))
      ) {
        resolvedTransferStatus = 'REQUESTED';
      }
    }

    const providerMetadata = {
      telephony_data: fullExecution.telephony_data || {},
      cost_breakdown: fullExecution.cost_breakdown || {},
      latency_data: fullExecution.latency_data || {},
      carrier: fullExecution.telephony_data?.to_number_carrier || null,
      provider: fullExecution.telephony_data?.provider || 'plivo',
      bolna_agent_id: fullExecution.agent_id || null,
      call_type: fullExecution.telephony_data?.call_type || call.call_type || 'OUTBOUND',
      transfer_call_data: transferCallData,
      tool_call_logs: toolCallLogs,
      transfer_status: resolvedTransferStatus,
      transfer_destination: resolvedTransferDestination,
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
    // Requirement 1 & 2: Authoritative global rate is ₹5.00/min for all new calls.
    // Preserve historical rate only for calls created before 2026-11-18T18:00:00+05:30.
    const isHistorical = call.created_at && new Date(call.created_at) < new Date('2026-11-18T18:00:00+05:30');
    const applicableRate = isHistorical ? (parseFloat(call.rate_per_minute) || 3.50) : 5.00;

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
    const isAttempted = normalizedStatus !== 'REJECTED';
    const isConnected = normalizedStatus === 'COMPLETED' && durationSeconds > 0;
    const isNoAnswer = normalizedStatus === 'NO_ANSWER';
    const isEligible = isAttempted && (isConnected || isNoAnswer || ['BUSY', 'FAILED', 'CANCELLED'].includes(normalizedStatus));
    const chargeInfo = telecomCompliance.calculateCustomerCharge(durationSeconds, isEligible, applicableRate);

    // 11. Determine Sync Completion Status
    let syncStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'SYNCED' = 'PENDING';
    if (bolnaStatus === 'call-disconnected') {
      syncStatus = 'PENDING';
    } else if (!isTerminal) {
      syncStatus = 'IN_PROGRESS';
    } else {
      // Terminal state: mark COMPLETED if transcript is available or if no-answer/failed/busy
      if (transcriptText || ['FAILED', 'BUSY', 'NO_ANSWER', 'REJECTED', 'CANCELLED'].includes(normalizedStatus)) {
        syncStatus = 'COMPLETED';
      } else {
        // Delayed Bolna post-processing (transcript still compiling)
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
             billing_stopped_at = CASE WHEN $18 OR $20 THEN COALESCE(billing_stopped_at, NOW()) ELSE billing_stopped_at END,
             call_ended_at = CASE WHEN $18 OR $20 THEN COALESCE(call_ended_at, NOW()) ELSE call_ended_at END,
             bolna_duration_seconds = CASE WHEN $21 > 0 THEN $21 ELSE bolna_duration_seconds END,
             transfer_status = COALESCE($22, transfer_status),
             transfer_destination = COALESCE($23, transfer_destination),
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
          bolnaStatus === 'call-disconnected',
          durationSeconds,
          resolvedTransferStatus,
          resolvedTransferDestination,
        ]
      );

      // Lead Management & Deduplication
      let rawPhone = extractionData.phone_number || call.recipient_phone;
      let extractedPhone = rawPhone;
      try {
        if (rawPhone) extractedPhone = telecomCompliance.normalizeIndiaPhone(rawPhone);
      } catch {
        extractedPhone = (rawPhone || '').trim();
      }
      const extractedName = extractionData.customer_name || 'Prospect';

      let leadId = call.lead_id;

      if (!leadId && extractedPhone) {
        // Check if lead already exists for this tenant
        const leadLookup = await client.query(
          `SELECT id, campaign_id FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2 LIMIT 1`,
          [call.organization_id, extractedPhone]
        );

        if (leadLookup.rowCount && leadLookup.rowCount > 0) {
          leadId = leadLookup.rows[0].id;
          if (!leadLookup.rows[0].campaign_id && call.campaign_id) {
            await client.query(
              `UPDATE public.leads SET campaign_id = $1, updated_at = NOW() WHERE id = $2`,
              [call.campaign_id, leadId]
            );
          }
        } else {
          // Create new lead without duplicates - ensure prospect always has a friendly identifier
          const prospectName = (extractedName && extractedName !== 'Prospect')
            ? extractedName
            : (call.recipient_name || `Prospect (${extractedPhone.slice(-4)})`);

          const resolvedQualStatus = ['HOT', 'WARM', 'COLD', 'CALLBACK_REQUESTED', 'APPOINTMENT_REQUESTED', 'NOT_INTERESTED', 'NEEDS_REVIEW'].includes(qualificationStatus)
            ? qualificationStatus
            : 'UNQUALIFIED';

          const newLead = await client.query(
            `INSERT INTO public.leads (
               organization_id, campaign_id, full_name, phone_e164, status, qualification_status, lead_temperature, score, metadata
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING id`,
            [
              call.organization_id,
              call.campaign_id || null,
              prospectName,
              extractedPhone,
              resolvedQualStatus === 'HOT' ? 'QUALIFIED' : resolvedQualStatus === 'WARM' ? 'INTERESTED' : resolvedQualStatus === 'NOT_INTERESTED' ? 'NOT_INTERESTED' : 'CONTACTED',
              resolvedQualStatus,
              resolvedQualStatus === 'HOT' ? 'HOT' : resolvedQualStatus === 'WARM' ? 'WARM' : resolvedQualStatus === 'COLD' ? 'COLD' : 'UNCLASSIFIED',
              resolvedQualStatus === 'HOT' ? 85 : resolvedQualStatus === 'WARM' ? 50 : 20,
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

      // Update lead status, dynamic score, and last call metadata
      if (leadId) {
        let newLeadStatus = 'CONTACTED';
        if (qualificationStatus === 'HOT') newLeadStatus = 'QUALIFIED';
        else if (qualificationStatus === 'WARM') newLeadStatus = 'INTERESTED';
        else if (qualificationStatus === 'NOT_INTERESTED') newLeadStatus = 'NOT_INTERESTED';

        let evaluatedScore = qualificationStatus === 'HOT' ? 85 : qualificationStatus === 'WARM' ? 50 : 20;
        let scoreBreakdown: any[] = [];
        let scoreReasoning = '';

        try {
          const scoringConfig = await leadScoringService.getConfig(call.organization_id);
          const evalResult = leadScoringService.evaluateScore({
            config: scoringConfig,
            transcript: transcriptText || '',
            bolnaExtraction: extractionData,
            sentiment: sentiment || extractionData.sentiment,
            durationSeconds,
            summary,
          });
          evaluatedScore = evalResult.score;
          scoreBreakdown = evalResult.matchedCriteria;
          scoreReasoning = evalResult.reasoning;
        } catch (scoreErr) {
          // Graceful fallback to default heuristic
        }

        const resolvedTemp = qualificationStatus || (evaluatedScore >= 70 ? 'HOT' : evaluatedScore >= 40 ? 'WARM' : 'COLD');
        const resolvedQual = ['HOT', 'WARM', 'COLD', 'CALLBACK_REQUESTED', 'APPOINTMENT_REQUESTED', 'NOT_INTERESTED', 'NEEDS_REVIEW'].includes(resolvedTemp)
          ? resolvedTemp
          : 'UNQUALIFIED';

        await client.query(
          `UPDATE public.leads
           SET status = $1,
               score = COALESCE($2, score, 0),
               lead_temperature = COALESCE($3, lead_temperature),
               qualification_status = COALESCE($4, qualification_status, 'UNQUALIFIED'),
               campaign_id = COALESCE(campaign_id, $5),
               metadata = jsonb_set(
                 jsonb_set(
                   COALESCE(metadata, '{}'::jsonb),
                   '{lastCall}',
                   $6::jsonb
                 ),
                 '{score_breakdown}',
                 $7::jsonb
               ),
               updated_at = NOW()
           WHERE id = $8`,
          [
            newLeadStatus,
            evaluatedScore,
            resolvedTemp,
            resolvedQual,
            call.campaign_id || null,
            JSON.stringify({
              callId: call.id,
              executionId,
              qualification: qualificationStatus,
              durationSeconds,
              summary,
              scoreReasoning,
            }),
            JSON.stringify(scoreBreakdown),
            leadId,
          ]
        );

        // Ensure call_records.lead_id is strictly in sync
        await client.query(
          `UPDATE public.call_records SET lead_id = $1 WHERE id = $2 AND (lead_id IS NULL OR lead_id <> $1)`,
          [leadId, call.id]
        );
      }
    });

    // Postpaid Billing Settlement via Independent Billing Engine (Strictly Idempotent)
    if (isTerminal) {
      try {
        const hasTranscript = Boolean(transcriptText);
        const providerCreated = fullExecution.created_at ? new Date(fullExecution.created_at) : null;
        const providerUpdated = fullExecution.updated_at ? new Date(fullExecution.updated_at) : null;
        const providerInitiated = fullExecution.initiated_at ? new Date(fullExecution.initiated_at) : null;

        const billingRes = await billingService.finalizeCallBilling({
          callRecordId: call.id,
          executionId,
          organizationId: call.organization_id,
          terminalStatus: normalizedStatus,
          terminalTimestamp: providerUpdated || call.end_time || new Date(),
          actualProviderCost: providerCost,
          bolnaDurationSeconds: durationSeconds,
          userId: options.requestedByUserId || call.user_id,
          callType: call.call_type || 'OUTBOUND',
          transcriptAvailableAt: hasTranscript ? (providerUpdated || new Date()) : null,
          transcriptReceivedAt: hasTranscript ? new Date() : null,
          transcriptText: transcriptText || null,
          isAttempted,
          dispatchAcceptedAt: call.dispatch_accepted_at ? new Date(call.dispatch_accepted_at) : providerCreated,
          callStartedAt: call.call_started_at ? new Date(call.call_started_at) : (providerInitiated || call.start_time),
          callEndedAt: call.call_ended_at ? new Date(call.call_ended_at) : providerUpdated,
        });
        isDuplicateBilling = billingRes.isDuplicate;
      } catch (billingErr: any) {
        console.error('[CallSyncService] Billing finalization warning:', billingErr.message);
      }
    }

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

    // 16. Downstream AI Lead Generation (Module 2) - Durable Execution
    if (transcriptText) {
      try {
        const { aiLeadAnalysisService } = await import('./aiLeadAnalysisService');
        await aiLeadAnalysisService.analyzeCallTranscript(call.id);
      } catch (analysisErr: any) {
        console.warn('[CallSyncService] Downstream AI Lead Analysis warning:', analysisErr?.message);
      }
    }

    // 17. Strict Sequential Campaign Queue Continuation (One Call at a Time)
    // Only triggered when this call has reached a terminal state and its final result is saved in PostgreSQL.
    // Must NOT run if the call was already in a terminal state before this sync execution (duplicate webhook protection)!
    if (call.campaign_id && isTerminal && !isAlreadyTerminal) {
      try {
        const { campaignSequentialQueueService } = await import('./campaignSequentialQueueService');
        await campaignSequentialQueueService.handleCallCompletion({
          callRecordId: call.id,
          campaignId: call.campaign_id,
          organizationId: call.organization_id,
          terminalStatus: normalizedStatus,
        });
      } catch (err: any) {
        console.warn('[CallSyncService] Sequential queue continuation notice:', err.message);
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
      transferStatus: resolvedTransferStatus,
      transferDestination: resolvedTransferDestination,
      isDuplicate: isAlreadyTerminal || isDuplicateBilling,
      message: 'Call execution synchronized successfully',
    };
  }

  /**
   * Reconciles incomplete, pending, or stale calls directly from Bolna Cloud.
   * Ensures missed or delayed webhooks are recovered and settled idempotently.
   */
  async reconcileIncompleteCalls(organizationId?: string): Promise<{
    scanned: number;
    reconciled: number;
    failed: number;
    details: Array<{ callId: string; executionId: string; status: string; chargeInr: number }>;
  }> {
    let queryText = `
      SELECT id, bolna_execution_id, organization_id, status, sync_status, created_at
      FROM public.call_records
      WHERE bolna_execution_id IS NOT NULL
        AND (
          sync_status IN ('PENDING', 'IN_PROGRESS')
          OR (status NOT IN ('COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER', 'CANCELLED', 'REJECTED') AND created_at < NOW() - INTERVAL '2 minutes')
        )
    `;
    const params: any[] = [];
    if (organizationId) {
      queryText += ` AND organization_id = $1`;
      params.push(organizationId);
    }
    queryText += ` ORDER BY created_at DESC LIMIT 50`;

    const res = await db.query(queryText, params);
    let reconciledCount = 0;
    let failedCount = 0;
    const details: Array<{ callId: string; executionId: string; status: string; chargeInr: number }> = [];

    for (const row of res.rows) {
      try {
        const syncRes = await this.syncExecution(row.bolna_execution_id, undefined, {
          organizationId: row.organization_id,
        });
        if (syncRes.success) {
          reconciledCount++;
          details.push({
            callId: row.id,
            executionId: row.bolna_execution_id,
            status: syncRes.status,
            chargeInr: syncRes.billableAmountInr,
          });
        } else {
          failedCount++;
        }
      } catch {
        failedCount++;
      }
    }

    return {
      scanned: res.rowCount || 0,
      reconciled: reconciledCount,
      failed: failedCount,
      details,
    };
  }

  /**
   * Explicitly fetches and ingests complete call execution data from Bolna Cloud:
   * GET /executions/:id
   * Ingests transcript_text, transcript_json, recording_url, summary,
   * extraction_data, duration, provider cost, and termination reason.
   */
  async syncCallExecution(
    callId: string,
    bolnaExecutionId: string,
    options: { organizationId?: string } = {}
  ): Promise<SyncExecutionResult> {
    if (!bolnaExecutionId) {
      throw new Error('Bolna execution ID is required');
    }

    let bolnaData: any = null;
    if (bolnaService.isLive) {
      try {
        bolnaData = await bolnaService.getExecution(bolnaExecutionId);
      } catch (err: any) {
        console.warn(`[CallSyncService] Fetch execution failed for ${bolnaExecutionId}:`, err.message);
      }
    }

    return this.syncExecution(bolnaExecutionId, bolnaData, {
      organizationId: options.organizationId,
    });
  }

  /**
   * Reconciles all pending calls where execution data or transcript is incomplete.
   */
  async reconcilePendingCalls(organizationId?: string): Promise<{
    scanned: number;
    reconciled: number;
    failed: number;
    details: Array<{ callId: string; executionId: string; status: string; chargeInr: number }>;
  }> {
    let queryText = `
      SELECT id, bolna_execution_id, organization_id, status, sync_status, created_at, transcript_text
      FROM public.call_records
      WHERE bolna_execution_id IS NOT NULL
        AND (
          sync_status IN ('PENDING', 'IN_PROGRESS')
          OR transcript_text IS NULL
          OR lead_id IS NULL
          OR (status NOT IN ('COMPLETED', 'FAILED', 'BUSY', 'NO_ANSWER', 'CANCELLED', 'REJECTED') AND created_at < NOW() - INTERVAL '1 minute')
        )
    `;
    const params: any[] = [];
    if (organizationId) {
      queryText += ` AND organization_id = $1`;
      params.push(organizationId);
    }
    queryText += ` ORDER BY created_at DESC LIMIT 50`;

    const res = await db.query(queryText, params);
    let reconciledCount = 0;
    let failedCount = 0;
    const details: Array<{ callId: string; executionId: string; status: string; chargeInr: number }> = [];

    for (const row of res.rows) {
      try {
        const syncRes = await this.syncCallExecution(row.id, row.bolna_execution_id, {
          organizationId: row.organization_id,
        });
        if (syncRes.success) {
          reconciledCount++;
          details.push({
            callId: row.id,
            executionId: row.bolna_execution_id,
            status: syncRes.status,
            chargeInr: syncRes.billableAmountInr,
          });
        } else {
          failedCount++;
        }
      } catch (err: any) {
        console.warn(`[CallSyncService] Reconcile pending call ${row.id} failed:`, err.message);
        failedCount++;
      }
    }

    return {
      scanned: res.rowCount || 0,
      reconciled: reconciledCount,
      failed: failedCount,
      details,
    };
  }
}

export const callSyncService = new CallSyncService();
