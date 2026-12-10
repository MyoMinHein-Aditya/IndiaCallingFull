import { db } from '@/lib/db/db';
import { bolnaService } from '@/lib/services/bolnaService';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { billingService } from '@/lib/billing/billingService';
import { leadService } from '@/lib/services/leadService';
import { notificationService } from '@/lib/services/notificationService';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

/**
 * A call that has not reported a result within this window is treated as lost
 * (for example the provider's result callback never reached this server) and no longer
 * blocks the queue. Without this, one unfinished call, including an old test call,
 * silently freezes a campaign forever.
 */
const STALE_IN_FLIGHT_MINUTES = 30;


export interface SequentialDispatchResult {
  success: boolean;
  action:
    | 'DISPATCHED'
    | 'ALREADY_ACTIVE'
    | 'QUEUE_EMPTY'
    | 'COMPLETED'
    | 'PAUSED'
    | 'RESTRICTED'
    | 'FAILED';
  campaignStatus: string;
  activeCallId?: string;
  leadId?: string;
  executionId?: string;
  recipientPhone?: string;
  message: string;
  queueStats?: {
    totalContacts: number;
    completedContacts: number;
    inFlightContacts: number;
    pendingContacts: number;
    failedContacts: number;
  };
}

export class CampaignSequentialQueueService {
  /**
   * Maximum allowed contacts per campaign.
   */
  readonly MAX_CAMPAIGN_CONTACTS = 100;

  /**
   * Terminal call statuses in India Calling.
   */
  readonly TERMINAL_STATUSES = new Set([
    'COMPLETED',
    'FAILED',
    'NO_ANSWER',
    'BUSY',
    'REJECTED',
    'CANCELLED',
  ]);

  /**
   * Start or resume a campaign's sequential queue.
   * Activates the campaign to RUNNING and dispatches the first contact if no call is currently active.
   */
  async startOrResumeCampaign(options: {
    campaignId: string;
    organizationId: string;
    bypassCallingHours?: boolean;
    actorUserId?: string | null;
  }): Promise<SequentialDispatchResult> {
    const { campaignId, organizationId, bypassCallingHours, actorUserId } = options;

    // 1. Fetch Campaign and verify ownership
    const campRes = await db.query(
      `SELECT c.*, a.bolna_agent_id, a.name as agent_name, a.agent_mode,
              a.prompt_canvas, a.primary_language, a.voice_provider, a.voice_id,
              a.llm_provider, a.llm_model, a.canonical_config, a.objective
       FROM public.campaigns c
       JOIN public.agents a ON c.agent_id = a.id
       WHERE c.id = $1 AND c.organization_id = $2`,
      [campaignId, organizationId]
    );

    if (campRes.rowCount === 0) {
      throw new Error('Campaign not found or unauthorized');
    }

    const campaign = campRes.rows[0];

    // 2. Postpaid Calling Access Verification
    const access = await billingService.verifyCallingAccess(organizationId);
    if (!access.allowed) {
      throw new Error(access.reason || 'Calling access suspended due to overdue invoice');
    }

    // 3. Regulatory and Campaign Schedule Check
    if (!bypassCallingHours && process.env.ALLOW_DEV_TEST_CALLS !== 'true') {
      const callingHours = telecomCompliance.isWithinCallingHours();
      if (!callingHours.isPermitted) {
        return {
          success: false,
          action: 'RESTRICTED',
          campaignStatus: campaign.status,
          message: callingHours.reason || 'Calling is restricted outside statutory TRAI hours (09:00 - 21:00 IST)',
        };
      }
    }

    // 4. Ensure voice engine Agent exists and is synchronized
    let bolnaAgentId = campaign.bolna_agent_id;
    if (!bolnaAgentId || bolnaAgentId.startsWith('mock-') || bolnaAgentId.startsWith('local-')) {
      const orgRes = await db.query(
        `SELECT id, name, display_name, industry FROM public.organizations WHERE id = $1`,
        [organizationId]
      );
      const org = orgRes.rows[0];

      const syncResult = await bolnaService.syncAgent(
        {
          name: campaign.agent_name,
          agentMode: campaign.agent_mode,
          objective: campaign.objective,
          promptCanvas: campaign.prompt_canvas,
          primaryLanguage: campaign.primary_language,
          voiceProvider: campaign.voice_provider,
          voiceId: campaign.voice_id,
          llmProvider: campaign.llm_provider,
          llmModel: campaign.llm_model,
          canonicalConfig: campaign.canonical_config,
        },
        {
          id: organizationId,
          name: org.name,
          displayName: org.display_name,
          industry: org.industry,
        }
      );

      if (syncResult.success && syncResult.bolnaAgentId) {
        bolnaAgentId = syncResult.bolnaAgentId;
        await db.query(
          `UPDATE public.agents SET bolna_agent_id = $1, sync_status = $2 WHERE id = $3`,
          [bolnaAgentId, syncResult.syncStatus, campaign.agent_id]
        );
      } else {
        throw new Error(`Cannot run campaign: Agent synchronization failed (${syncResult.error})`);
      }
    }

    // 5. Update campaign status to RUNNING
    await db.query(
      `UPDATE public.campaigns SET status = 'RUNNING', updated_at = NOW() WHERE id = $1`,
      [campaignId]
    );

    if (campaign.status !== 'RUNNING') {
      notificationService.createNotification({
        organizationId,
        category: 'CAMPAIGN',
        type: 'CAMPAIGN_STARTED',
        title: `Campaign "${campaign.name}" Started`,
        message: 'Sequential campaign queue is now actively processing one call at a time.',
        priority: 'INFO',
        link: `/dashboard/campaigns`,
        metadata: { campaignId, campaignName: campaign.name },
        idempotencyKey: `campaign:${campaignId}:RUNNING`,
      }).catch((err) => console.error('Campaign started notification error:', err));
    }

    // 6. Atomically dispatch the next lead in the sequential queue
    return this.dispatchNextSequentialLead(campaignId, organizationId, {
      bypassCallingHours,
      actorUserId,
    });
  }

  /**
   * Atomically claims and dispatches exactly ONE eligible contact for a campaign.
   * Guarantees that no dispatch occurs if a call is already active.
   *
   * Architecture:
   * Phase 1: Ultra-fast atomic claim inside a transaction with row-level locks
   *          (checks active calls, claims 1 lead, commits in < 5ms).
   * Phase 2: Dispatch outside the transaction (phone normalization, bolna API call).
   * Phase 3: Persistence (insert call_records, update lead & campaign, log activity).
   */
  async dispatchNextSequentialLead(
    campaignId: string,
    organizationId: string,
    options?: {
      bypassCallingHours?: boolean;
      actorUserId?: string | null;
    }
  ): Promise<SequentialDispatchResult> {
    const bypassCallingHours = Boolean(options?.bypassCallingHours);
    const actorUserId = options?.actorUserId || null;

    // Check calling hours first (if not bypass)
    if (!bypassCallingHours && process.env.ALLOW_DEV_TEST_CALLS !== 'true') {
      const callingHours = telecomCompliance.isWithinCallingHours();
      if (!callingHours.isPermitted) {
        return {
          success: false,
          action: 'RESTRICTED',
          campaignStatus: 'RUNNING',
          message: callingHours.reason || 'Outside permitted TRAI calling hours',
        };
      }
    }

    // PHASE 1: Short atomic transaction to verify campaign state, active calls, and claim 1 lead
    type ClaimResult =
      | { status: 'NOT_FOUND' }
      | { status: 'PAUSED'; campaign: any }
      | { status: 'ALREADY_ACTIVE'; campaign: any; activeCall: any }
      | { status: 'ALL_COMPLETED'; campaign: any }
      | { status: 'QUEUE_EMPTY'; campaign: any; detail: string }
      | { status: 'CLAIMED'; campaign: any; lead: any };

    const claimResult: ClaimResult = await db.transaction(async (client) => {
      // 1. Lock the campaign row
      const campRes = await client.query(
        `SELECT c.*, a.bolna_agent_id, a.name as agent_name
         FROM public.campaigns c
         JOIN public.agents a ON c.agent_id = a.id
         WHERE c.id = $1 AND c.organization_id = $2
         FOR UPDATE`,
        [campaignId, organizationId]
      );

      if (campRes.rowCount === 0) {
        return { status: 'NOT_FOUND' };
      }

      const campaign = campRes.rows[0];

      // If campaign is paused or not running, do not dispatch
      if (campaign.status !== 'RUNNING') {
        return { status: 'PAUSED', campaign };
      }

      // 2. STRICT CHECK: Is there ANY active call currently in-flight for this campaign?
      // Active states: INITIATED, RINGING, IN_PROGRESS
      const activeCallRes = await client.query(
        `SELECT cr.id, cr.lead_id, cr.recipient_phone, cr.bolna_execution_id, cr.status, cr.start_time
         FROM public.call_records cr
         WHERE cr.campaign_id = $1 AND cr.organization_id = $2
           AND cr.status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')
           AND cr.created_at > NOW() - INTERVAL '${STALE_IN_FLIGHT_MINUTES} minutes'
         ORDER BY cr.created_at DESC
         LIMIT 1`,
        [campaignId, organizationId]
      );

      if (activeCallRes.rowCount && activeCallRes.rowCount > 0) {
        return {
          status: 'ALREADY_ACTIVE',
          campaign,
          activeCall: activeCallRes.rows[0],
        };
      }

      // 3. Atomically query and lock the SINGLE next eligible contact
      const retryDelay = campaign.retry_delay_minutes || 60;
      const maxAttempts = campaign.max_attempts_per_lead || 2;

      const candidateLeadRes = await client.query(
        `SELECT l.*
         FROM public.leads l
         WHERE l.campaign_id = $1
           AND l.organization_id = $2
           AND l.status != 'DNC'
           AND l.consent_status != 'REVOKED'
           AND NOT EXISTS (
             SELECT 1 FROM public.compliance_suppression_list s
             WHERE s.organization_id = l.organization_id AND s.phone = l.phone_e164
           )
           AND l.call_attempts < $3
           AND NOT EXISTS (
             SELECT 1 FROM public.call_records cr
             WHERE cr.lead_id = l.id
               AND cr.campaign_id = l.campaign_id
               AND (
                 (cr.status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')
                   AND cr.created_at > NOW() - INTERVAL '${STALE_IN_FLIGHT_MINUTES} minutes')
                 OR cr.status = 'COMPLETED'
               )
           )
           AND (
             l.call_attempts = 0
             OR l.last_dispatched_at IS NULL
             OR l.last_dispatched_at < (NOW() - ($4 || ' minutes')::interval)
           )
         ORDER BY l.call_attempts ASC, l.created_at ASC, l.id ASC
         LIMIT 1
         FOR UPDATE SKIP LOCKED`,
        [campaignId, organizationId, maxAttempts, retryDelay]
      );

      // If no candidate lead found:
      if (candidateLeadRes.rowCount === 0) {
        // Check if all leads are completed or exhausted
        const remainingUnfinishedRes = await client.query(
          `SELECT COUNT(*)::int as count 
           FROM public.leads l
           WHERE l.campaign_id = $1 AND l.organization_id = $2
             AND l.status != 'DNC'
             AND l.consent_status != 'REVOKED'
             AND l.call_attempts < $3
             AND NOT EXISTS (
               SELECT 1 FROM public.call_records cr
               WHERE cr.lead_id = l.id AND cr.campaign_id = l.campaign_id AND cr.status = 'COMPLETED'
             )`,
          [campaignId, organizationId, maxAttempts]
        );
        const remainingUnfinished = remainingUnfinishedRes.rows[0]?.count || 0;

        if (remainingUnfinished === 0) {
          // All contacts have finished
          await client.query(
            `UPDATE public.campaigns SET status = 'COMPLETED', updated_at = NOW() WHERE id = $1`,
            [campaignId]
          );
          return { status: 'ALL_COMPLETED', campaign };
        }

        // Explain WHY nothing can be dialed instead of a generic message.
        const whyRes = await client.query(
          `SELECT
             COUNT(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM public.call_records cr
               WHERE cr.lead_id = l.id
                 AND cr.status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')
                 AND cr.created_at > NOW() - INTERVAL '${STALE_IN_FLIGHT_MINUTES} minutes'
             ))::int AS on_a_call,
             COUNT(*) FILTER (WHERE l.call_attempts > 0
               AND l.last_dispatched_at >= NOW() - ($3 || ' minutes')::interval)::int AS waiting_retry
           FROM public.leads l
           WHERE l.campaign_id = $1 AND l.organization_id = $2
             AND l.status != 'DNC' AND l.consent_status != 'REVOKED'
             AND l.call_attempts < $4
             AND NOT EXISTS (SELECT 1 FROM public.call_records cr WHERE cr.lead_id = l.id AND cr.campaign_id = l.campaign_id AND cr.status = 'COMPLETED')`,
          [campaignId, organizationId, retryDelay, maxAttempts]
        );
        const why = whyRes.rows[0] || {};
        const parts: string[] = [];
        if (why.on_a_call) parts.push(`${why.on_a_call} contact(s) already on a call`);
        if (why.waiting_retry) parts.push(`${why.waiting_retry} waiting for the ${retryDelay}-minute retry delay`);
        const detail = parts.length
          ? parts.join(', ')
          : `${remainingUnfinished} contact(s) are not currently eligible`;
        return { status: 'QUEUE_EMPTY', campaign, detail };
      }

      const lead = candidateLeadRes.rows[0];

      // Mark lead as claimed/in-dispatch so concurrent workers skip it
      await client.query(
        `UPDATE public.leads
         SET last_dispatched_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [lead.id]
      );

      return { status: 'CLAIMED', campaign, lead };
    });

    if (claimResult.status === 'NOT_FOUND') {
      throw new Error('Campaign not found or unauthorized');
    }

    if (claimResult.status === 'PAUSED') {
      return {
        success: false,
        action: 'PAUSED',
        campaignStatus: claimResult.campaign.status,
        message: `Campaign is currently in ${claimResult.campaign.status} state. Dispatch paused.`,
      };
    }

    if (claimResult.status === 'ALREADY_ACTIVE') {
      const activeCall = claimResult.activeCall;
      return {
        success: true,
        action: 'ALREADY_ACTIVE',
        campaignStatus: 'RUNNING',
        activeCallId: activeCall.id,
        leadId: activeCall.lead_id,
        executionId: activeCall.bolna_execution_id,
        recipientPhone: telecomCompliance.maskPhone(activeCall.recipient_phone),
        message: `Active campaign call already in progress (${activeCall.status}) to ${telecomCompliance.maskPhone(activeCall.recipient_phone)}. Next lead will be dispatched once this call completes.`,
      };
    }

    if (claimResult.status === 'ALL_COMPLETED') {
      notificationService
        .createNotification({
          organizationId,
          category: 'CAMPAIGN',
          type: 'CAMPAIGN_COMPLETED',
          title: `Campaign "${claimResult.campaign.name}" Completed`,
          message: 'All campaign contacts have been processed through the sequential queue.',
          priority: 'SUCCESS',
          link: `/dashboard/campaigns`,
          metadata: { campaignId, campaignName: claimResult.campaign.name },
          idempotencyKey: `campaign:${campaignId}:COMPLETED`,
        })
        .catch((err) => console.error('Campaign completed notification error:', err));

      return {
        success: true,
        action: 'COMPLETED',
        campaignStatus: 'COMPLETED',
        message: 'All campaign contacts have completed. Campaign marked as COMPLETED.',
      };
    }

    if (claimResult.status === 'QUEUE_EMPTY') {
      return {
        success: true,
        action: 'QUEUE_EMPTY',
        campaignStatus: 'RUNNING',
        message: `No contact can be dialed right now: ${claimResult.detail}. The campaign keeps running and will dial the next eligible contact.`,
      };
    }

    const { campaign, lead } = claimResult;
    const maxAttempts = campaign.max_attempts_per_lead || 2;

    // Check Organization Suppression List / DND & Consent Revocation
    const supRes = await db.query(
      `SELECT reason FROM public.compliance_suppression_list WHERE organization_id = $1 AND phone = $2`,
      [organizationId, lead.phone_e164]
    );
    const isSuppressed = (supRes.rowCount ?? 0) > 0;
    const isConsentRevoked = lead.consent_status === 'REVOKED' || lead.status === 'DNC';

    if (isSuppressed || isConsentRevoked) {
      const complianceReason = isSuppressed
        ? `CONSENT_COMPLIANCE_BLOCKED: Recipient is on the organization suppression list (${supRes.rows[0].reason}).`
        : 'CONSENT_COMPLIANCE_BLOCKED: Recipient has explicitly revoked calling consent (DNC).';

      const newAttempts = (lead.call_attempts || 0) + 1;
      await db.query(
        `UPDATE public.leads
         SET call_attempts = $1,
             last_dispatched_at = NOW(),
             status = 'NEEDS_REVIEW',
             metadata = jsonb_set(
               jsonb_set(COALESCE(metadata, '{}'::jsonb), '{lastDispatchError}', $2::jsonb),
               '{failureCategory}',
               '"CONSENT_COMPLIANCE_BLOCKED"'::jsonb
             ),
             updated_at = NOW()
         WHERE id = $3`,
        [newAttempts, JSON.stringify(complianceReason), lead.id]
      );

      const compCallInsert = await db.query(
        `INSERT INTO public.call_records (
           organization_id, campaign_id, agent_id, lead_id,
           direction, call_type, status, sync_status, recipient_phone,
           caller_phone, start_time, campaign_started_at,
           termination_reason, billing_status, rate_per_minute
         ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'FAILED', 'FAILED', $5, '+91-INDIACALLING', NOW(), NOW(), 'CONSENT_COMPLIANCE_BLOCKED', 'VOID', ${CUSTOMER_RATE_PER_MIN})
         RETURNING id`,
        [organizationId, campaignId, campaign.agent_id, lead.id, String(lead.phone_e164 || '').slice(0, 50)]
      );

      const failedCallId = compCallInsert.rows[0]?.id;

      await leadService.logLeadActivity({
        leadId: lead.id,
        organizationId,
        activityType: 'CAMPAIGN_CALL_FAILED',
        description: `Call dispatch blocked by compliance: ${complianceReason}`,
        performedBy: actorUserId,
        metadata: {
          campaignId,
          reason: complianceReason,
          isPermanent: true,
        },
      });

      if (failedCallId) {
        await this.handleCallCompletion({
          callRecordId: failedCallId,
          campaignId,
          organizationId,
          terminalStatus: 'FAILED',
        });
      }

      return {
        success: false,
        action: 'FAILED',
        campaignStatus: 'RUNNING',
        leadId: lead.id,
        recipientPhone: lead.phone_e164,
        message: `Contact "${lead.full_name}" blocked by compliance: ${complianceReason}. Marked as NEEDS_REVIEW. Advanced queue.`,
      };
    }

    // PHASE 2 & 3: Validate phone, execute dispatch outside transaction, then persist
    let normalizedPhone: string;
    try {
      normalizedPhone = telecomCompliance.normalizeIndiaPhone(lead.phone_e164);
    } catch (phoneErr: any) {
      // Permanent format failure: isolate failure, record failed call record, and continue
      const newAttempts = (lead.call_attempts || 0) + 1;
      const formatErrorMsg = `INVALID_DESTINATION_NUMBER: ${phoneErr.message}`;

      await db.query(
        `UPDATE public.leads
         SET call_attempts = $1,
             last_dispatched_at = NOW(),
             status = 'NEEDS_REVIEW',
             metadata = jsonb_set(
               jsonb_set(COALESCE(metadata, '{}'::jsonb), '{lastDispatchError}', $2::jsonb),
               '{failureCategory}',
               '"INVALID_DESTINATION_NUMBER"'::jsonb
             ),
             updated_at = NOW()
         WHERE id = $3`,
        [newAttempts, JSON.stringify(formatErrorMsg), lead.id]
      );

      const callInsert = await db.query(
        `INSERT INTO public.call_records (
           organization_id, campaign_id, agent_id, lead_id,
           direction, call_type, status, sync_status, recipient_phone,
           caller_phone, start_time, campaign_started_at,
           termination_reason, billing_status, rate_per_minute
         ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'FAILED', 'FAILED', $5, '+91-INDIACALLING', NOW(), NOW(), 'INVALID_DESTINATION_NUMBER', 'VOID', ${CUSTOMER_RATE_PER_MIN})
         RETURNING id`,
        [organizationId, campaignId, campaign.agent_id, lead.id, String(lead.phone_e164 || '').slice(0, 50)]
      );

      const failedCallId = callInsert.rows[0]?.id;

      await leadService.logLeadActivity({
        leadId: lead.id,
        organizationId,
        activityType: 'CAMPAIGN_CALL_FAILED',
        description: `Failed to dispatch call: Invalid Indian phone number "${lead.phone_e164}" (${phoneErr.message})`,
        performedBy: actorUserId,
        metadata: {
          campaignId,
          error: phoneErr.message,
          attemptNumber: newAttempts,
          isPermanent: true,
        },
      });

      if (failedCallId) {
        await this.handleCallCompletion({
          callRecordId: failedCallId,
          campaignId,
          organizationId,
          terminalStatus: 'FAILED',
        });
      }

      return {
        success: false,
        action: 'FAILED',
        campaignStatus: 'RUNNING',
        leadId: lead.id,
        recipientPhone: lead.phone_e164,
        message: `Contact "${lead.full_name}" failed phone validation: ${phoneErr.message}. Marked as NEEDS_REVIEW. Advanced queue.`,
      };
    }

    // Resolve originating caller ID if configured on campaign, agent, or env
    const callerId =
      campaign.config?.callerId ||
      campaign.config?.from_phone ||
      campaign.caller_id ||
      process.env.BOLNA_CALLER_ID ||
      process.env.BOLNA_FROM_PHONE_NUMBER ||
      undefined;

    // Dispatch call to IndiaCalling Voice AI (or mock in test/dev)
    try {
      const dispatchResult = await bolnaService.dispatchCall({
        agentId: campaign.bolna_agent_id,
        recipientPhone: normalizedPhone,
        fromPhone: callerId,
        leadName: lead.full_name,
        userData: {
          lead_id: lead.id,
          campaign_id: campaignId,
          ...(lead.dynamic_variables || {}),
        },
        organizationId,
        bypassCallingHours: Boolean(bypassCallingHours || process.env.ALLOW_DEV_TEST_CALLS === 'true'),
      });

      const execId =
        dispatchResult.executionId ||
        `exec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      // Insert initiated call record
      const callInsert = await db.query(
        `INSERT INTO public.call_records (
           organization_id, campaign_id, agent_id, lead_id,
           provider_execution_id, bolna_execution_id, direction, call_type, status,
           sync_status, recipient_phone, caller_phone, start_time,
           campaign_started_at, dispatch_requested_at, provider_request_started_at,
           dispatch_accepted_at, billing_status, rate_per_minute,
           created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, $5, 'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', $6, '+91-INDIACALLING', NOW(), $7, NOW(), NOW(), NOW(), 'IN_PROGRESS', ${CUSTOMER_RATE_PER_MIN}, NOW(), NOW())
         RETURNING id`,
        [
          organizationId,
          campaignId,
          campaign.agent_id,
          lead.id,
          execId,
          normalizedPhone,
          campaign.start_time || new Date(),
        ]
      );

      const callId = callInsert.rows[0].id;

      // Update lead status to CONTACTED
      await db.query(
        `UPDATE public.leads 
         SET status = 'CONTACTED',
             call_attempts = call_attempts + 1,
             last_dispatched_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [lead.id]
      );

      // Update campaign config tracking the current active sequential call
      const currentSequentialState = {
        current_lead_id: lead.id,
        current_lead_name: lead.full_name,
        current_phone: telecomCompliance.maskPhone(normalizedPhone),
        current_call_id: callId,
        current_execution_id: execId,
        current_status: 'INITIATED',
        dispatch_started_at: new Date().toISOString(),
      };

      await db.query(
        `UPDATE public.campaigns
         SET config = jsonb_set(COALESCE(config, '{}'::jsonb), '{sequential_active_call}', $1::jsonb),
             updated_at = NOW()
         WHERE id = $2`,
        [JSON.stringify(currentSequentialState), campaignId]
      );

      // Log activity
      await leadService.logLeadActivity({
        leadId: lead.id,
        organizationId,
        activityType: 'CAMPAIGN_CALL_DISPATCHED',
        description: `Dispatched sequential campaign call via agent "${campaign.agent_name}" (Execution: ${execId})`,
        performedBy: actorUserId,
        metadata: {
          campaignId,
          executionId: execId,
          attemptNumber: (lead.call_attempts || 0) + 1,
        },
      });

      // EXACTLY ONE CALL IS NOW ACTIVE.
      // We DO NOT dispatch anything else.
      // We wait for Call A to finish and trigger handleCallCompletion!
      return {
        success: true,
        action: 'DISPATCHED',
        campaignStatus: 'RUNNING',
        activeCallId: callId,
        leadId: lead.id,
        executionId: execId,
        recipientPhone: telecomCompliance.maskPhone(normalizedPhone),
        message: `Dispatched call to ${lead.full_name} (${telecomCompliance.maskPhone(normalizedPhone)}). Waiting for call completion.`,
      };
    } catch (dispatchErr: any) {
      // Provider rejection or restriction handling:
      // Permanent provider restrictions (e.g. trial unverified destination, invalid phone) must NOT be retried indefinitely
      const isPermanent = Boolean(
        dispatchErr.isPermanent ||
        dispatchErr.isTrialRestriction ||
        dispatchErr.category === 'TRIAL_DESTINATION_RESTRICTION' ||
        dispatchErr.category === 'CALLER_ID_REQUIRED' ||
        dispatchErr.category === 'INVALID_DESTINATION_NUMBER'
      );

      const newAttempts = (lead.call_attempts || 0) + 1;
      const newStatus = isPermanent || newAttempts >= maxAttempts ? 'NEEDS_REVIEW' : lead.status;

      const diagnosticCategory = dispatchErr.category || (isPermanent ? 'PERMANENT_RESTRICTION' : 'TRANSIENT_ERROR');
      const diagnosticCode = dispatchErr.diagnosticCode || 'BOLNA_DISPATCH_REJECTED';

      await db.query(
        `UPDATE public.leads
         SET call_attempts = $1,
             last_dispatched_at = NOW(),
             status = $2,
             metadata = jsonb_set(
               jsonb_set(
                 jsonb_set(COALESCE(metadata, '{}'::jsonb), '{lastDispatchError}', $3::jsonb),
                 '{failureCategory}',
                 $4::jsonb
               ),
               '{isPermanentRestriction}',
               $5::jsonb
             ),
             updated_at = NOW()
         WHERE id = $6`,
        [
          newAttempts,
          newStatus,
          JSON.stringify(dispatchErr.message),
          JSON.stringify(diagnosticCategory),
          JSON.stringify(isPermanent),
          lead.id,
        ]
      );

      const reason = String(diagnosticCode || dispatchErr.message || 'Dispatch failed').slice(0, 99);
      const failedInsert = await db.query(
        `INSERT INTO public.call_records (
           organization_id, campaign_id, agent_id, lead_id,
           direction, call_type, status, sync_status, recipient_phone,
           caller_phone, start_time, campaign_started_at,
           termination_reason, summary, billing_status, rate_per_minute
         ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'FAILED', 'FAILED', $5, '+91-INDIACALLING', NOW(), NOW(), $6, $7, 'VOID', ${CUSTOMER_RATE_PER_MIN})
         RETURNING id`,
        [organizationId, campaignId, campaign.agent_id, lead.id, normalizedPhone, reason, String(dispatchErr.message || '').slice(0, 500)]
      );

      const failedCallId = failedInsert.rows[0]?.id;

      await leadService.logLeadActivity({
        leadId: lead.id,
        organizationId,
        activityType: 'CAMPAIGN_CALL_FAILED',
        description: `Failed to dispatch call to ${telecomCompliance.maskPhone(normalizedPhone)}: ${dispatchErr.message}`,
        performedBy: actorUserId,
        metadata: {
          campaignId,
          error: dispatchErr.message,
          category: diagnosticCategory,
          diagnosticCode,
          isPermanent,
          attemptNumber: newAttempts,
        },
      });

      // Sequential continuation: Dispatch A has finalized with a terminal failure.
      // Advance to the next candidate contact (Dispatch B) to prevent the campaign from stalling.
      if (failedCallId) {
        await this.handleCallCompletion({
          callRecordId: failedCallId,
          campaignId,
          organizationId,
          terminalStatus: 'FAILED',
        });
      }

      return {
        success: false,
        action: 'FAILED',
        campaignStatus: 'RUNNING',
        leadId: lead.id,
        recipientPhone: telecomCompliance.maskPhone(normalizedPhone),
        message: `Dispatch rejected for contact "${lead.full_name}": ${dispatchErr.message}. Marked as ${newStatus}. Advanced queue.`,
      };
    }
  }

  /**
   * Handle Call Completion Event (The Sequential Queue Continuation Gate).
   * Triggered exclusively when Call A has definitively finished, and its final status,
   * duration, and metadata have been persisted to PostgreSQL.
   */
  async handleCallCompletion(params: {
    callRecordId: string;
    campaignId: string;
    organizationId: string;
    terminalStatus: string;
  }): Promise<{ continued: boolean; reason: string }> {
    const { callRecordId, campaignId, organizationId, terminalStatus } = params;

    // Verify terminal status
    if (!this.TERMINAL_STATUSES.has(terminalStatus.toUpperCase())) {
      return {
        continued: false,
        reason: `Status "${terminalStatus}" is not terminal. Queue will not advance until call reaches final state.`,
      };
    }

    // Verify the call record in PostgreSQL is confirmed saved with this terminal status
    const callRes = await db.query(
      `SELECT id, campaign_id, lead_id, status, duration_seconds, recipient_phone, updated_at
       FROM public.call_records
       WHERE id = $1 AND campaign_id = $2 AND organization_id = $3`,
      [callRecordId, campaignId, organizationId]
    );

    if (callRes.rowCount === 0) {
      return { continued: false, reason: 'Call record not found or unauthorized' };
    }

    const callRecord = callRes.rows[0];

    // Check campaign status: if campaign was paused, do not dispatch next!
    const campRes = await db.query(
      `SELECT id, status, name FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );

    if (campRes.rowCount === 0) {
      return { continued: false, reason: 'Campaign not found' };
    }

    const campaign = campRes.rows[0];

    // Update campaign completed_leads counter and last completed metadata
    const lastResultMeta = {
      call_id: callRecordId,
      lead_id: callRecord.lead_id,
      recipient_phone: telecomCompliance.maskPhone(callRecord.recipient_phone),
      outcome: callRecord.status,
      duration_seconds: callRecord.duration_seconds || 0,
      completed_at: new Date().toISOString(),
    };

    await db.query(
      `UPDATE public.campaigns
       SET completed_leads = (
         SELECT COUNT(*)::int FROM public.leads 
         WHERE campaign_id = $1 AND status NOT IN ('NEW', 'QUEUED')
       ),
       config = jsonb_set(
         jsonb_set(COALESCE(config, '{}'::jsonb), '{last_completed_call}', $2::jsonb),
         '{sequential_active_call}',
         'null'::jsonb
       ),
       updated_at = NOW()
       WHERE id = $1`,
      [campaignId, JSON.stringify(lastResultMeta)]
    );

    if (campaign.status !== 'RUNNING') {
      return {
        continued: false,
        reason: `Campaign is currently in ${campaign.status} state. Sequential dispatch paused.`,
      };
    }

    // Call A is definitively finalized.
    // Now, and ONLY now, atomically claim and dispatch Contact B!
    console.log(
      `[SequentialQueue] Call A (${callRecordId}, outcome: ${callRecord.status}) finalized. Dispatching next sequential lead for campaign ${campaignId}...`
    );

    // Automatic advancement never bypasses the TRAI calling window: outside it, pause instead.
    const windowPause = await this.pauseIfOutsideCallingWindow(campaignId, organizationId);
    if (windowPause) {
      return { continued: false, reason: windowPause };
    }

    const nextDispatch = await this.dispatchNextSequentialLead(campaignId, organizationId, {
      bypassCallingHours: false,
    });

    return {
      continued: nextDispatch.success,
      reason: nextDispatch.message,
    };
  }

  /**
   * If we are outside the permitted TRAI calling window, pause the RUNNING campaign with a clear
   * reason (instead of dialing) and return that reason. Returns null when dialing is permitted.
   */
  private async pauseIfOutsideCallingWindow(campaignId: string, organizationId: string): Promise<string | null> {
    if (process.env.ALLOW_DEV_TEST_CALLS === 'true') return null;
    const callingHours = telecomCompliance.isWithinCallingHours();
    if (callingHours.isPermitted) return null;
    const reason =
      callingHours.reason || 'Calling is restricted outside statutory TRAI hours (09:00 - 21:00 IST).';
    const message = `Campaign paused automatically: ${reason} Resume it during permitted calling hours.`;
    await db.query(
      `UPDATE public.campaigns
       SET status = 'PAUSED',
           config = jsonb_set(COALESCE(config, '{}'::jsonb), '{pause_reason}', to_jsonb($3::text)),
           updated_at = NOW()
       WHERE id = $1 AND organization_id = $2 AND status = 'RUNNING'`,
      [campaignId, organizationId, message]
    );
    return message;
  }

  /**
   * Reconciliation Fallback.
   * Checks the active in-flight call against voice engine to handle missed or delayed webhooks.
   * If the call has finished on voice engine, syncs it and advances the queue.
   */
  async reconcileAndAdvance(
    campaignId: string,
    organizationId: string
  ): Promise<{
    activeCall: any | null;
    reconciled: boolean;
    advanced: boolean;
    message: string;
  }> {
    // 1. Check for any in-flight call
    const activeRes = await db.query(
      `SELECT id, bolna_execution_id, status, recipient_phone, created_at
       FROM public.call_records
       WHERE campaign_id = $1 AND organization_id = $2
         AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')
         AND created_at > NOW() - INTERVAL '${STALE_IN_FLIGHT_MINUTES} minutes'
       ORDER BY created_at DESC
       LIMIT 1`,
      [campaignId, organizationId]
    );

    if (activeRes.rowCount && activeRes.rowCount > 0) {
      const activeCall = activeRes.rows[0];
      if (activeCall.bolna_execution_id && bolnaService.isLive) {
        try {
          const execution = await bolnaService.getExecution(activeCall.bolna_execution_id);
          const rawStatus = (execution?.status || '').toLowerCase();
          const isTerminal = ['completed', 'failed', 'busy', 'no-answer', 'rejected', 'canceled'].includes(rawStatus);

          if (isTerminal) {
            // Import callSyncService to synchronize and persist the final outcome
            const { callSyncService } = await import('./callSyncService');
            await callSyncService.syncExecution(activeCall.bolna_execution_id, execution);

            // handleCallCompletion was triggered by syncExecution or trigger it now
            return {
              activeCall,
              reconciled: true,
              advanced: true,
              message: `Reconciled execution ${activeCall.bolna_execution_id} as ${rawStatus.toUpperCase()}. Advanced sequential queue.`,
            };
          }

          return {
            activeCall,
            reconciled: false,
            advanced: false,
            message: `Call ${activeCall.id} is actively in progress with provider (${execution?.status || 'ringing'}). Waiting for completion.`,
          };
        } catch (err: any) {
          console.warn('[SequentialQueue] Reconcile error:', err.message);
        }
      }

      return {
        activeCall,
        reconciled: false,
        advanced: false,
        message: `Call ${activeCall.id} is currently active in state ${activeCall.status}.`,
      };
    }

    // If NO active call exists and campaign is RUNNING, advance to next contact
    const campRes = await db.query(
      `SELECT status FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );

    if (campRes.rows[0]?.status === 'RUNNING') {
      const windowPause = await this.pauseIfOutsideCallingWindow(campaignId, organizationId);
      if (windowPause) {
        return { activeCall: null, reconciled: true, advanced: false, message: windowPause };
      }

      const dispatchRes = await this.dispatchNextSequentialLead(campaignId, organizationId, {
        bypassCallingHours: false,
      });

      return {
        activeCall: null,
        reconciled: true,
        advanced: dispatchRes.action === 'DISPATCHED',
        message: dispatchRes.message,
      };
    }

    return {
      activeCall: null,
      reconciled: true,
      advanced: false,
      message: 'Campaign is not currently RUNNING.',
    };
  }

  /**
   * Get detailed sequential progress and real-time queue position.
   */
  async getSequentialQueueProgress(campaignId: string, organizationId: string): Promise<any> {
    const statsRes = await db.query(
      `SELECT
         COUNT(*)::int as total_contacts,
         COUNT(CASE WHEN status IN ('NEW', 'QUEUED') THEN 1 END)::int as pending_contacts,
         COUNT(CASE WHEN status NOT IN ('NEW', 'QUEUED', 'NEEDS_REVIEW') THEN 1 END)::int as completed_contacts,
         COUNT(CASE WHEN status = 'NEEDS_REVIEW' THEN 1 END)::int as failed_contacts
       FROM public.leads
       WHERE campaign_id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );

    const activeCallRes = await db.query(
      `SELECT cr.id, cr.lead_id, cr.recipient_phone, cr.status, cr.bolna_execution_id, cr.start_time,
              l.full_name as lead_name
       FROM public.call_records cr
       LEFT JOIN public.leads l ON cr.lead_id = l.id
       WHERE cr.campaign_id = $1 AND cr.organization_id = $2
         AND cr.status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')
       ORDER BY cr.created_at DESC
       LIMIT 1`,
      [campaignId, organizationId]
    );

    const lastCompletedRes = await db.query(
      `SELECT cr.id, cr.lead_id, cr.recipient_phone, cr.status, cr.duration_seconds, cr.end_time,
              l.full_name as lead_name
       FROM public.call_records cr
       LEFT JOIN public.leads l ON cr.lead_id = l.id
       WHERE cr.campaign_id = $1 AND cr.organization_id = $2
         AND cr.status NOT IN ('INITIATED', 'RINGING', 'IN_PROGRESS')
       ORDER BY cr.updated_at DESC
       LIMIT 1`,
      [campaignId, organizationId]
    );

    const nextLeadRes = await db.query(
      `SELECT id, full_name, phone_e164, call_attempts
       FROM public.leads
       WHERE campaign_id = $1 AND organization_id = $2
         AND status IN ('NEW', 'QUEUED')
       ORDER BY call_attempts ASC, created_at ASC
       LIMIT 1`,
      [campaignId, organizationId]
    );

    const stats = statsRes.rows[0] || {
      total_contacts: 0,
      pending_contacts: 0,
      completed_contacts: 0,
      failed_contacts: 0,
    };

    const inFlightCount = activeCallRes.rowCount || 0;
    const activeCall = activeCallRes.rows[0] || null;
    const lastCompleted = lastCompletedRes.rows[0] || null;
    const nextLead = nextLeadRes.rows[0] || null;

    const currentPosition = (stats.completed_contacts || 0) + inFlightCount;

    return {
      totalContacts: Math.min(stats.total_contacts || 0, this.MAX_CAMPAIGN_CONTACTS),
      completedContacts: stats.completed_contacts || 0,
      inFlightContacts: inFlightCount,
      pendingContacts: stats.pending_contacts || 0,
      failedContacts: stats.failed_contacts || 0,
      currentPosition,
      activeCall: activeCall
        ? {
            callId: activeCall.id,
            leadId: activeCall.lead_id,
            leadName: activeCall.lead_name || 'Prospect',
            phone: telecomCompliance.maskPhone(activeCall.recipient_phone),
            status: activeCall.status,
            executionId: activeCall.bolna_execution_id,
            startTime: activeCall.start_time,
          }
        : null,
      lastCompletedCall: lastCompleted
        ? {
            callId: lastCompleted.id,
            leadName: lastCompleted.lead_name || 'Prospect',
            phone: telecomCompliance.maskPhone(lastCompleted.recipient_phone),
            status: lastCompleted.status,
            durationSeconds: lastCompleted.duration_seconds || 0,
            endTime: lastCompleted.end_time,
          }
        : null,
      nextEligibleLead: nextLead
        ? {
            leadId: nextLead.id,
            leadName: nextLead.full_name,
            phone: telecomCompliance.maskPhone(nextLead.phone_e164),
            attempt: nextLead.call_attempts + 1,
          }
        : null,
    };
  }
}

export const campaignSequentialQueueService = new CampaignSequentialQueueService();
