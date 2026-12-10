import { db } from '@/lib/db/db';
import { bolnaService } from '@/lib/services/bolnaService';
import { telecomCompliance } from '@/lib/compliance/telecomCompliance';
import { billingService } from '@/lib/billing/billingService';
import { leadService } from '@/lib/services/leadService';
import { notificationService } from '@/lib/services/notificationService';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY';

export type CampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'RUNNING'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface CreateCampaignInput {
  organizationId: string;
  name: string;
  agentId: string;
  scheduleType?: 'IMMEDIATE' | 'SCHEDULED';
  startTime?: string | null;
  endTime?: string | null;
  callingDays?: DayOfWeek[];
  dailyStartTime?: string; // HH:mm e.g. "09:00"
  dailyEndTime?: string;   // HH:mm e.g. "21:00"
  concurrencyLimit?: number;
  retryLimit?: number;
  maxAttemptsPerLead?: number;
  retryDelayMinutes?: number;
  retryOnUnanswered?: boolean;
  retryOnBusy?: boolean;
  retryOnFailed?: boolean;
  config?: Record<string, any>;
  actorUserId?: string | null;
}

export interface UpdateCampaignInput {
  name?: string;
  agentId?: string;
  status?: CampaignStatus;
  scheduleType?: 'IMMEDIATE' | 'SCHEDULED';
  startTime?: string | null;
  endTime?: string | null;
  callingDays?: DayOfWeek[];
  dailyStartTime?: string;
  dailyEndTime?: string;
  concurrencyLimit?: number;
  retryLimit?: number;
  maxAttemptsPerLead?: number;
  retryDelayMinutes?: number;
  retryOnUnanswered?: boolean;
  retryOnBusy?: boolean;
  retryOnFailed?: boolean;
  config?: Record<string, any>;
  actorUserId?: string | null;
}

export class CampaignService {
  /**
   * Helper to get current IST date representation
   */
  getIstDate(date = new Date()): {
    istDate: Date;
    dayOfWeek: DayOfWeek;
    minutesFromMidnight: number;
    timeFormatted: string;
  } {
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(date.getTime() + istOffsetMs);
    const days: DayOfWeek[] = [
      'SUNDAY',
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
    ];
    const dayOfWeek = days[istDate.getUTCDay()];
    const hours = istDate.getUTCHours();
    const minutes = istDate.getUTCMinutes();
    const minutesFromMidnight = hours * 60 + minutes;
    const timeFormatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} IST`;

    return {
      istDate,
      dayOfWeek,
      minutesFromMidnight,
      timeFormatted,
    };
  }

  /**
   * Evaluates whether calling is permitted according to campaign schedule & TRAI rules
   */
  validateCampaignSchedule(campaign: any, date = new Date()): {
    isPermitted: boolean;
    reason?: string;
    currentIstTime: string;
  } {
    const { dayOfWeek, minutesFromMidnight, timeFormatted } = this.getIstDate(date);

    // 1. Mandatory TRAI calling hours (09:00 - 21:00 IST = 540 - 1260 mins)
    if (minutesFromMidnight < 540 || minutesFromMidnight > 1260) {
      return {
        isPermitted: false,
        reason: `Outbound calling prohibited outside statutory TRAI hours of 09:00 - 21:00 IST (Current: ${timeFormatted}).`,
        currentIstTime: timeFormatted,
      };
    }

    // 2. Scheduled date check (if scheduleType is SCHEDULED)
    if (campaign.schedule_type === 'SCHEDULED') {
      if (campaign.start_time && date < new Date(campaign.start_time)) {
        return {
          isPermitted: false,
          reason: `Campaign is scheduled to start at ${new Date(campaign.start_time).toLocaleString()}.`,
          currentIstTime: timeFormatted,
        };
      }
      if (campaign.end_time && date > new Date(campaign.end_time)) {
        return {
          isPermitted: false,
          reason: `Campaign reached its scheduled end time at ${new Date(campaign.end_time).toLocaleString()}.`,
          currentIstTime: timeFormatted,
        };
      }
    }

    // 3. Campaign calling days check
    const allowedDays: DayOfWeek[] = campaign.calling_days || [
      'MONDAY',
      'TUESDAY',
      'WEDNESDAY',
      'THURSDAY',
      'FRIDAY',
      'SATURDAY',
    ];

    if (!allowedDays.includes(dayOfWeek)) {
      return {
        isPermitted: false,
        reason: `Calling on ${dayOfWeek} is disabled under campaign configuration. Permitted days: ${allowedDays.join(', ')}.`,
        currentIstTime: timeFormatted,
      };
    }

    // 4. Campaign daily hours check (e.g., 10:00 to 18:00)
    const [startH, startM] = (campaign.daily_start_time || '09:00').split(':').map(Number);
    const [endH, endM] = (campaign.daily_end_time || '21:00').split(':').map(Number);
    const campaignStartMins = (startH || 9) * 60 + (startM || 0);
    const campaignEndMins = (endH || 21) * 60 + (endM || 0);

    if (minutesFromMidnight < campaignStartMins || minutesFromMidnight > campaignEndMins) {
      return {
        isPermitted: false,
        reason: `Current time (${timeFormatted}) is outside campaign permitted calling hours (${campaign.daily_start_time || '09:00'} - ${campaign.daily_end_time || '21:00'} IST).`,
        currentIstTime: timeFormatted,
      };
    }

    return {
      isPermitted: true,
      currentIstTime: timeFormatted,
    };
  }

  /**
   * Create a new campaign with schedule and retry parameters
   */
  async createCampaign(input: CreateCampaignInput): Promise<any> {
    const {
      organizationId,
      name,
      agentId,
      scheduleType = 'IMMEDIATE',
      startTime = null,
      endTime = null,
      callingDays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
      dailyStartTime = '09:00',
      dailyEndTime = '21:00',
      concurrencyLimit = 5,
      retryLimit = 2,
      maxAttemptsPerLead = 2,
      retryDelayMinutes = 60,
      retryOnUnanswered = true,
      retryOnBusy = true,
      retryOnFailed = false,
      config = {},
    } = input;

    if (!organizationId) throw new Error('organizationId is required');
    if (!name || !name.trim()) throw new Error('Campaign name is required');
    if (!agentId) throw new Error('Assigned agent is required');

    // Verify agent belongs to this tenant
    const agentRes = await db.query(
      `SELECT id, name, is_active, sync_status, bolna_agent_id FROM public.agents WHERE id = $1 AND organization_id = $2`,
      [agentId, organizationId]
    );

    if (agentRes.rowCount === 0) {
      throw new Error('Assigned AI agent not found or unauthorized');
    }

    // Bound concurrency to safe enterprise limits (1 to 10)
    const boundedConcurrency = Math.max(1, Math.min(concurrencyLimit, 10));
    const boundedMaxAttempts = Math.max(1, Math.min(maxAttemptsPerLead, 5));
    const boundedRetryDelay = Math.max(5, retryDelayMinutes);

    const res = await db.query(
      `INSERT INTO public.campaigns (
         organization_id, agent_id, name, status, schedule_type,
         start_time, end_time, calling_days, daily_start_time, daily_end_time,
         concurrency_limit, retry_limit, max_attempts_per_lead, retry_delay_minutes,
         retry_on_unanswered, retry_on_busy, retry_on_failed, config
       ) VALUES ($1, $2, $3, 'DRAFT', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       RETURNING *`,
      [
        organizationId,
        agentId,
        name.trim(),
        scheduleType,
        startTime ? new Date(startTime) : null,
        endTime ? new Date(endTime) : null,
        JSON.stringify(callingDays),
        dailyStartTime,
        dailyEndTime,
        boundedConcurrency,
        retryLimit,
        boundedMaxAttempts,
        boundedRetryDelay,
        retryOnUnanswered,
        retryOnBusy,
        retryOnFailed,
        JSON.stringify(config),
      ]
    );

    return res.rows[0];
  }

  /**
   * Update campaign details, schedule, or retry policies
   */
  async updateCampaign(
    campaignId: string,
    organizationId: string,
    updates: UpdateCampaignInput
  ): Promise<any> {
    const existing = await db.query(
      `SELECT * FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );

    if (existing.rowCount === 0) {
      throw new Error('Campaign not found or unauthorized');
    }

    const current = existing.rows[0];
    const sqlUpdates: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined && updates.name.trim()) {
      values.push(updates.name.trim());
      sqlUpdates.push(`name = $${values.length}`);
    }

    if (updates.agentId !== undefined && updates.agentId !== current.agent_id) {
      // verify agent belongs to organization
      const agentCheck = await db.query(
        `SELECT id FROM public.agents WHERE id = $1 AND organization_id = $2`,
        [updates.agentId, organizationId]
      );
      if (agentCheck.rowCount === 0) {
        throw new Error('Selected agent does not belong to this organization');
      }
      values.push(updates.agentId);
      sqlUpdates.push(`agent_id = $${values.length}`);
    }

    if (updates.status !== undefined) {
      values.push(updates.status);
      sqlUpdates.push(`status = $${values.length}`);
    }

    if (updates.scheduleType !== undefined) {
      values.push(updates.scheduleType);
      sqlUpdates.push(`schedule_type = $${values.length}`);
    }

    if (updates.startTime !== undefined) {
      values.push(updates.startTime ? new Date(updates.startTime) : null);
      sqlUpdates.push(`start_time = $${values.length}`);
    }

    if (updates.endTime !== undefined) {
      values.push(updates.endTime ? new Date(updates.endTime) : null);
      sqlUpdates.push(`end_time = $${values.length}`);
    }

    if (updates.callingDays !== undefined) {
      values.push(JSON.stringify(updates.callingDays));
      sqlUpdates.push(`calling_days = $${values.length}`);
    }

    if (updates.dailyStartTime !== undefined) {
      values.push(updates.dailyStartTime);
      sqlUpdates.push(`daily_start_time = $${values.length}`);
    }

    if (updates.dailyEndTime !== undefined) {
      values.push(updates.dailyEndTime);
      sqlUpdates.push(`daily_end_time = $${values.length}`);
    }

    if (updates.concurrencyLimit !== undefined) {
      const bounded = Math.max(1, Math.min(updates.concurrencyLimit, 10));
      values.push(bounded);
      sqlUpdates.push(`concurrency_limit = $${values.length}`);
    }

    if (updates.maxAttemptsPerLead !== undefined) {
      const bounded = Math.max(1, Math.min(updates.maxAttemptsPerLead, 5));
      values.push(bounded);
      sqlUpdates.push(`max_attempts_per_lead = $${values.length}`);
    }

    if (updates.retryLimit !== undefined) {
      values.push(updates.retryLimit);
      sqlUpdates.push(`retry_limit = $${values.length}`);
    }

    if (updates.retryDelayMinutes !== undefined) {
      values.push(Math.max(5, updates.retryDelayMinutes));
      sqlUpdates.push(`retry_delay_minutes = $${values.length}`);
    }

    if (updates.retryOnUnanswered !== undefined) {
      values.push(updates.retryOnUnanswered);
      sqlUpdates.push(`retry_on_unanswered = $${values.length}`);
    }

    if (updates.retryOnBusy !== undefined) {
      values.push(updates.retryOnBusy);
      sqlUpdates.push(`retry_on_busy = $${values.length}`);
    }

    if (updates.retryOnFailed !== undefined) {
      values.push(updates.retryOnFailed);
      sqlUpdates.push(`retry_on_failed = $${values.length}`);
    }

    if (updates.config !== undefined) {
      values.push(JSON.stringify(updates.config));
      sqlUpdates.push(`config = $${values.length}`);
    }

    if (sqlUpdates.length === 0) {
      return current;
    }

    values.push(campaignId, organizationId);
    const query = `
      UPDATE public.campaigns
      SET ${sqlUpdates.join(', ')}, updated_at = NOW()
      WHERE id = $${values.length - 1} AND organization_id = $${values.length}
      RETURNING *
    `;

    const res = await db.query(query, values);
    return res.rows[0];
  }

  /**
   * Get detailed campaign profile with real-time analytics, call breakdowns, and usage
   */
  async getCampaignDetails(campaignId: string, organizationId: string): Promise<any> {
    const campRes = await db.query(
      `SELECT c.*, a.name as agent_name, a.bolna_agent_id, a.primary_language,
              a.voice_provider, a.llm_model
       FROM public.campaigns c
       LEFT JOIN public.agents a ON c.agent_id = a.id
       WHERE c.id = $1 AND c.organization_id = $2`,
      [campaignId, organizationId]
    );

    if (campRes.rowCount === 0) {
      throw new Error('Campaign not found or unauthorized');
    }

    const campaign = campRes.rows[0];

    // 1. Leads Statistics Breakdown
    const leadStatsRes = await db.query(
      `SELECT
         COUNT(*)::int as total_leads,
         COUNT(CASE WHEN status IN ('NEW', 'QUEUED') THEN 1 END)::int as pending_leads,
         COUNT(CASE WHEN status NOT IN ('NEW', 'QUEUED') THEN 1 END)::int as completed_leads,
         COUNT(CASE WHEN qualification_status IN ('HOT', 'WARM', 'QUALIFIED') THEN 1 END)::int as qualified_leads,
         COUNT(CASE WHEN qualification_status = 'HOT' THEN 1 END)::int as hot_leads,
         COUNT(CASE WHEN qualification_status = 'WARM' THEN 1 END)::int as warm_leads,
         COUNT(CASE WHEN qualification_status = 'COLD' THEN 1 END)::int as cold_leads,
         COUNT(CASE WHEN qualification_status = 'NOT_INTERESTED' THEN 1 END)::int as not_interested_leads,
         COUNT(CASE WHEN status = 'DNC' THEN 1 END)::int as dnc_leads
       FROM public.leads
       WHERE campaign_id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );
    const leadStats = leadStatsRes.rows[0];

    // 2. Call Outcomes Breakdown
    const callStatsRes = await db.query(
      `SELECT
         COUNT(*)::int as total_calls,
         COUNT(CASE WHEN status IN ('COMPLETED', 'CONNECTED') THEN 1 END)::int as successful_calls,
         COUNT(CASE WHEN status IN ('FAILED', 'REJECTED') THEN 1 END)::int as failed_calls,
         COUNT(CASE WHEN status IN ('NO_ANSWER', 'BUSY') THEN 1 END)::int as unanswered_calls,
         COUNT(CASE WHEN status IN ('INITIATED', 'RINGING', 'IN_PROGRESS') THEN 1 END)::int as in_flight_calls,
         COALESCE(SUM(duration_seconds), 0)::int as total_duration_seconds,
         COALESCE(SUM(billable_seconds), 0)::int as total_billable_seconds,
         COALESCE(SUM(billable_amount_inr), 0)::numeric(12, 2) as total_billable_inr
       FROM public.call_records
       WHERE campaign_id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );
    const callStats = callStatsRes.rows[0];

    // 3. Appointments count linked to this campaign
    const apptRes = await db.query(
      `SELECT COUNT(*)::int as appointments_count
       FROM public.appointments a
       JOIN public.leads l ON a.lead_id = l.id
       WHERE l.campaign_id = $1 AND a.organization_id = $2`,
      [campaignId, organizationId]
    );
    const appointmentsCount = apptRes.rows[0]?.appointments_count || 0;

    // 4. Schedule check
    const scheduleValidation = this.validateCampaignSchedule(campaign);

    return {
      campaign,
      stats: {
        totalLeads: leadStats.total_leads,
        pendingLeads: leadStats.pending_leads,
        completedLeads: leadStats.completed_leads,
        completionPercentage:
          leadStats.total_leads > 0
            ? Math.round((leadStats.completed_leads / leadStats.total_leads) * 100)
            : 0,
        qualifiedLeads: leadStats.qualified_leads,
        hotLeads: leadStats.hot_leads,
        warmLeads: leadStats.warm_leads,
        coldLeads: leadStats.cold_leads,
        notInterestedLeads: leadStats.not_interested_leads,
        dncLeads: leadStats.dnc_leads,
        appointmentsCount,
        totalCalls: callStats.total_calls,
        successfulCalls: callStats.successful_calls,
        failedCalls: callStats.failed_calls,
        unansweredCalls: callStats.unanswered_calls,
        inFlightCalls: callStats.in_flight_calls,
        totalDurationSeconds: callStats.total_duration_seconds,
        totalBillableInr: parseFloat(callStats.total_billable_inr || '0'),
      },
      sequentialQueue: await (async () => {
        try {
          const { campaignSequentialQueueService } = await import('./campaignSequentialQueueService');
          return await campaignSequentialQueueService.getSequentialQueueProgress(campaignId, organizationId);
        } catch {
          return null;
        }
      })(),
      scheduleStatus: {
        isPermittedNow: scheduleValidation.isPermitted,
        reason: scheduleValidation.reason,
        currentIstTime: scheduleValidation.currentIstTime,
      },
    };
  }

  /**
   * List all campaigns for an organization
   */
  async listCampaigns(organizationId: string): Promise<any[]> {
    const res = await db.query(
      `SELECT c.*, a.name as agent_name, a.primary_language,
              COALESCE(l_agg.total_assigned_leads, 0)::int as total_assigned_leads,
              COALESCE(l_agg.completed_assigned_leads, 0)::int as completed_assigned_leads,
              COALESCE(cr_agg.verified_successful_calls, 0)::int as verified_successful_calls,
              COALESCE(cr_agg.estimated_billable_inr, 0)::numeric(12, 2) as estimated_billable_inr
       FROM public.campaigns c
       LEFT JOIN public.agents a ON c.agent_id = a.id
       LEFT JOIN (
         SELECT campaign_id,
                COUNT(id)::int as total_assigned_leads,
                COUNT(CASE WHEN status NOT IN ('NEW', 'QUEUED') THEN 1 END)::int as completed_assigned_leads
         FROM public.leads
         WHERE organization_id = $1 AND campaign_id IS NOT NULL
         GROUP BY campaign_id
       ) l_agg ON l_agg.campaign_id = c.id
       LEFT JOIN (
         SELECT campaign_id,
                COUNT(CASE WHEN status IN ('COMPLETED', 'CONNECTED') THEN 1 END)::int as verified_successful_calls,
                COALESCE(SUM(billable_amount_inr), 0)::numeric(12, 2) as estimated_billable_inr
         FROM public.call_records
         WHERE organization_id = $1 AND campaign_id IS NOT NULL
         GROUP BY campaign_id
       ) cr_agg ON cr_agg.campaign_id = c.id
       WHERE c.organization_id = $1
       ORDER BY c.created_at DESC`,
      [organizationId]
    );

    return res.rows.map((row) => ({
      ...row,
      estimated_billable_inr: parseFloat(row.estimated_billable_inr || '0'),
      completion_percentage:
        row.total_assigned_leads > 0
          ? Math.round((row.completed_assigned_leads / row.total_assigned_leads) * 100)
          : 0,
    }));
  }

  /**
   * Assign selected leads to a campaign, preventing duplicates
   */
  async assignLeads(
    campaignId: string,
    organizationId: string,
    leadIds: string[],
    actorUserId?: string | null
  ): Promise<{ assignedCount: number }> {
    if (!leadIds || leadIds.length === 0) return { assignedCount: 0 };

    // Verify campaign belongs to tenant
    const campRes = await db.query(
      `SELECT id, name FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );

    if (campRes.rowCount === 0) {
      throw new Error('Campaign not found or unauthorized');
    }

    const campaign = campRes.rows[0];

    // Strict Campaign Limit: Maximum 100 contacts per campaign
    const currentLeadsRes = await db.query(
      `SELECT COUNT(*)::int as count FROM public.leads WHERE campaign_id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );
    const currentCount = currentLeadsRes.rows[0]?.count || 0;
    if (currentCount + leadIds.length > 100) {
      throw new Error(
        `CAMPAIGN_LIMIT_EXCEEDED: Cannot assign ${leadIds.length} lead(s). Campaign currently has ${currentCount} contacts. A single campaign strictly supports a maximum of 100 eligible contacts.`
      );
    }

    // Assign leads: only update leads belonging to this organization
    const updateRes = await db.query(
      `UPDATE public.leads
       SET call_attempts = CASE WHEN campaign_id IS DISTINCT FROM $1 THEN 0 ELSE call_attempts END,
           last_dispatched_at = CASE WHEN campaign_id IS DISTINCT FROM $1 THEN NULL ELSE last_dispatched_at END,
           campaign_id = $1,
           status = CASE WHEN status = 'NEW' THEN 'QUEUED' ELSE status END,
           updated_at = NOW()
       WHERE id = ANY($2::text[]) AND organization_id = $3
       RETURNING id, full_name, phone_e164`,
      [campaignId, leadIds, organizationId]
    );

    const assignedCount = updateRes.rowCount || 0;

    // Recalculate total_leads on campaign
    await db.query(
      `UPDATE public.campaigns
       SET total_leads = (SELECT COUNT(*)::int FROM public.leads WHERE campaign_id = $1),
           updated_at = NOW()
       WHERE id = $1`,
      [campaignId]
    );

    // Log activity for each assigned lead
    for (const lead of updateRes.rows) {
      await leadService.logLeadActivity({
        leadId: lead.id,
        organizationId,
        activityType: 'CAMPAIGN_ASSIGNED',
        description: `Lead assigned to campaign "${campaign.name}"`,
        performedBy: actorUserId,
      });
    }

    return { assignedCount };
  }

  /**
   * Unassign a lead from a campaign
   */
  async unassignLead(
    campaignId: string,
    organizationId: string,
    leadId: string,
    actorUserId?: string | null
  ): Promise<boolean> {
    const res = await db.query(
      `UPDATE public.leads
       SET campaign_id = NULL,
           status = CASE WHEN status = 'QUEUED' THEN 'NEW' ELSE status END,
           updated_at = NOW()
       WHERE id = $1 AND campaign_id = $2 AND organization_id = $3
       RETURNING id, full_name`,
      [leadId, campaignId, organizationId]
    );

    if (res.rowCount === 0) {
      throw new Error('Lead not found in this campaign');
    }

    await db.query(
      `UPDATE public.campaigns
       SET total_leads = (SELECT COUNT(*)::int FROM public.leads WHERE campaign_id = $1),
           updated_at = NOW()
       WHERE id = $1`,
      [campaignId]
    );

    await leadService.logLeadActivity({
      leadId,
      organizationId,
      activityType: 'CAMPAIGN_UNASSIGNED',
      description: 'Lead removed from campaign',
      performedBy: actorUserId,
    });

    return true;
  }

  /**
   * Dispatch the next batch of eligible contacts for a campaign.
   * - Strict failure isolation: if contact 1 has an invalid number or provider error,
   *   it is marked as failed/needs_review, call_record is inserted with error,
   *   and the loop continues to contact 2 and subsequent contacts without stopping!
   * - Respects campaign concurrency limit against active in-flight calls.
   * - Enforces consent, DNC, suppression, retry delays, and max attempts.
   */
  async dispatchNextBatch(options: {
    campaignId: string;
    organizationId: string;
    bypassCallingHours?: boolean;
    actorUserId?: string | null;
    maxBatchSize?: number;
    dispatchAllEligible?: boolean;
  }): Promise<{
    success: boolean;
    campaignStatus: string;
    dispatchedCount: number;
    failedCount: number;
    inFlightCount: number;
    remainingEligibleCount: number;
    dispatched: any[];
    failures: any[];
    message: string;
  }> {
    const { campaignId, organizationId, bypassCallingHours, actorUserId, maxBatchSize, dispatchAllEligible } = options;

    // 1. Fetch Campaign and Agent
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

    // 2. Regulatory Schedule Check
    if (!bypassCallingHours && process.env.ALLOW_DEV_TEST_CALLS !== 'true') {
      const scheduleCheck = this.validateCampaignSchedule(campaign);
      if (!scheduleCheck.isPermitted) {
        return {
          success: false,
          campaignStatus: campaign.status,
          dispatchedCount: 0,
          failedCount: 0,
          inFlightCount: 0,
          remainingEligibleCount: 0,
          dispatched: [],
          failures: [],
          message: scheduleCheck.reason || 'Calling is restricted at this time',
        };
      }
    }

    // 3. Ensure voice engine Agent exists and is synchronized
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

    // 4. Concurrency Calculation
    const concurrencyLimit = Math.max(1, Math.min(campaign.concurrency_limit || 5, 50));
    const retryDelay = campaign.retry_delay_minutes || 60;
    const maxAttempts = campaign.max_attempts_per_lead || 2;

    const inFlightRes = await db.query(
      `SELECT COUNT(*)::int as count 
       FROM public.call_records 
       WHERE campaign_id = $1 AND organization_id = $2 
         AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
      [campaignId, organizationId]
    );
    const inFlightCount = inFlightRes.rows[0]?.count || 0;

    let availableSlots = Math.max(0, concurrencyLimit - inFlightCount);
    if (dispatchAllEligible) {
      availableSlots = maxBatchSize || 50;
    } else if (maxBatchSize) {
      availableSlots = Math.min(availableSlots, maxBatchSize);
    }

    if (availableSlots <= 0 && !dispatchAllEligible) {
      return {
        success: true,
        campaignStatus: campaign.status,
        dispatchedCount: 0,
        failedCount: 0,
        inFlightCount,
        remainingEligibleCount: 0,
        dispatched: [],
        failures: [],
        message: `Campaign is at maximum concurrent calls capacity (${inFlightCount}/${concurrencyLimit})`,
      };
    }

    // 5. Query candidate leads for dispatch
    const candidateLeadsRes = await db.query(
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
             AND cr.status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')
         )
         AND (
           l.call_attempts = 0
           OR l.last_dispatched_at IS NULL
           OR l.last_dispatched_at < (NOW() - ($4 || ' minutes')::interval)
         )
       ORDER BY l.call_attempts ASC, l.created_at ASC
       LIMIT $5`,
      [campaignId, organizationId, maxAttempts, retryDelay, availableSlots]
    );

    const pendingLeads = candidateLeadsRes.rows;

    // Check remaining unfinished leads
    const remainingUnfinished = await db.query(
      `SELECT COUNT(*)::int as count 
       FROM public.leads 
       WHERE campaign_id = $1 AND organization_id = $2 AND call_attempts < $3 AND status != 'DNC'`,
      [campaignId, organizationId, maxAttempts]
    );
    const totalRemaining = remainingUnfinished.rows[0]?.count || 0;

    if (pendingLeads.length === 0) {
      if (totalRemaining === 0 && inFlightCount === 0) {
        await db.query(
          `UPDATE public.campaigns SET status = 'COMPLETED', updated_at = NOW() WHERE id = $1`,
          [campaignId]
        );

        notificationService.createNotification({
          organizationId,
          category: 'CAMPAIGN',
          type: 'CAMPAIGN_COMPLETED',
          title: `Campaign "${campaign.name}" Completed`,
          message: 'All campaign leads have completed or reached maximum retry attempts.',
          priority: 'SUCCESS',
          link: `/dashboard/campaigns`,
          metadata: { campaignId, campaignName: campaign.name },
          idempotencyKey: `campaign:${campaignId}:COMPLETED`,
        }).catch((err) => console.error('Campaign completed notification error:', err));

        return {
          success: true,
          campaignStatus: 'COMPLETED',
          dispatchedCount: 0,
          failedCount: 0,
          inFlightCount: 0,
          remainingEligibleCount: 0,
          dispatched: [],
          failures: [],
          message: 'All campaign leads have reached maximum attempts or completed. Campaign marked as COMPLETED.',
        };
      }

      return {
        success: true,
        campaignStatus: campaign.status,
        dispatchedCount: 0,
        failedCount: 0,
        inFlightCount,
        remainingEligibleCount: totalRemaining,
        dispatched: [],
        failures: [],
        message: 'No leads currently eligible for dispatch (in-flight or waiting for retry delay).',
      };
    }

    // 6. Independent Dispatch Iteration with Complete Failure Isolation
    const dispatched: any[] = [];
    const failures: any[] = [];

    for (const lead of pendingLeads) {
      // Step A: Phone Number Validation
      let normalizedPhone: string;
      try {
        normalizedPhone = telecomCompliance.normalizeIndiaPhone(lead.phone_e164);
      } catch (phoneErr: any) {
        const newAttempts = (lead.call_attempts || 0) + 1;
        const newStatus = newAttempts >= maxAttempts ? 'NEEDS_REVIEW' : lead.status;

        await db.query(
          `UPDATE public.leads
           SET call_attempts = $1,
               last_dispatched_at = NOW(),
               status = $2,
               metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{lastDispatchError}', $3::jsonb),
               updated_at = NOW()
           WHERE id = $4`,
          [newAttempts, newStatus, JSON.stringify(phoneErr.message), lead.id]
        );

        const truncatedReason = `INVALID_PHONE: ${phoneErr.message || 'Format error'}`.slice(0, 99);
        await db.query(
          `INSERT INTO public.call_records (
             organization_id, campaign_id, agent_id, lead_id,
             direction, call_type, status, sync_status, recipient_phone,
             caller_phone, start_time, campaign_started_at,
             termination_reason, billing_status, rate_per_minute
           ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'FAILED', 'FAILED', $5, '+91-INDIACALLING', NOW(), NOW(), $6, 'VOID', ${CUSTOMER_RATE_PER_MIN})`,
          [organizationId, campaignId, campaign.agent_id, lead.id, String(lead.phone_e164 || '').slice(0, 50), truncatedReason]
        );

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
          },
        });

        failures.push({
          leadId: lead.id,
          leadName: lead.full_name,
          phone: lead.phone_e164,
          error: phoneErr.message,
        });

        // Continue immediately to the next contact without breaking iteration!
        continue;
      }

      // Step B: Dispatch via IndiaCalling Voice AI
      try {
        const dispatchResult = await bolnaService.dispatchCall({
          agentId: bolnaAgentId,
          recipientPhone: normalizedPhone,
          leadName: lead.full_name,
          userData: {
            lead_id: lead.id,
            campaign_id: campaignId,
            ...(lead.dynamic_variables || {}),
          },
          organizationId,
          bypassCallingHours: Boolean(bypassCallingHours || process.env.ALLOW_DEV_TEST_CALLS === 'true'),
        });

        const execId = dispatchResult.executionId || `exec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        // Insert call record
        const callInsert = await db.query(
          `INSERT INTO public.call_records (
             organization_id, campaign_id, agent_id, lead_id,
             provider_execution_id, bolna_execution_id, direction, call_type, status,
             sync_status, recipient_phone, caller_phone, start_time,
             campaign_started_at, dispatch_requested_at, provider_request_started_at,
             dispatch_accepted_at, billing_status, rate_per_minute
           ) VALUES ($1, $2, $3, $4, $5, $5, 'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', $6, '+91-INDIACALLING', NOW(), $7, NOW(), NOW(), NOW(), 'IN_PROGRESS', ${CUSTOMER_RATE_PER_MIN})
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

        // Update lead attempts, last_dispatched_at, and status
        await db.query(
          `UPDATE public.leads 
           SET status = 'CONTACTED',
               call_attempts = call_attempts + 1,
               last_dispatched_at = NOW(),
               updated_at = NOW()
           WHERE id = $1`,
          [lead.id]
        );

        // Log activity
        await leadService.logLeadActivity({
          leadId: lead.id,
          organizationId,
          activityType: 'CAMPAIGN_CALL_DISPATCHED',
          description: `Dispatched campaign call via agent "${campaign.agent_name}" (Execution: ${execId})`,
          performedBy: actorUserId,
          metadata: {
            campaignId,
            executionId: execId,
            attemptNumber: (lead.call_attempts || 0) + 1,
          },
        });

        dispatched.push({
          leadId: lead.id,
          leadName: lead.full_name,
          phone: telecomCompliance.maskPhone(normalizedPhone),
          callId: callInsert.rows[0].id,
          executionId: execId,
          attempt: (lead.call_attempts || 0) + 1,
        });

        // Small sequential stagger (50ms) to prevent telephony socket flooding
        await new Promise((r) => setTimeout(r, 50));
      } catch (dispatchErr: any) {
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

        const truncatedErr = String(diagnosticCode || dispatchErr.message || 'Dispatch failed').slice(0, 99);
        await db.query(
          `INSERT INTO public.call_records (
             organization_id, campaign_id, agent_id, lead_id,
             direction, call_type, status, sync_status, recipient_phone,
             caller_phone, start_time, campaign_started_at,
             termination_reason, summary, billing_status, rate_per_minute
           ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'FAILED', 'FAILED', $5, '+91-INDIACALLING', NOW(), NOW(), $6, $7, 'VOID', ${CUSTOMER_RATE_PER_MIN})`,
          [organizationId, campaignId, campaign.agent_id, lead.id, normalizedPhone, truncatedErr, String(dispatchErr.message || '').slice(0, 500)]
        );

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

        failures.push({
          leadId: lead.id,
          leadName: lead.full_name,
          phone: telecomCompliance.maskPhone(normalizedPhone),
          error: dispatchErr.message,
        });

        // Continue immediately to the next contact without breaking iteration!
        continue;
      }
    }

    // 7. Update campaign completed_leads counter
    await db.query(
      `UPDATE public.campaigns
       SET completed_leads = (
         SELECT COUNT(*)::int FROM public.leads 
         WHERE campaign_id = $1 AND status NOT IN ('NEW', 'QUEUED')
       ),
       updated_at = NOW()
       WHERE id = $1`,
      [campaignId]
    );

    const remainingCount = Math.max(0, totalRemaining - (dispatched.length + failures.length));

    return {
      success: true,
      campaignStatus: 'RUNNING',
      dispatchedCount: dispatched.length,
      failedCount: failures.length,
      inFlightCount: inFlightCount + dispatched.length,
      remainingEligibleCount: remainingCount,
      dispatched,
      failures,
      message: `Dispatched ${dispatched.length} call(s)` + (failures.length > 0 ? ` (${failures.length} failed)` : ''),
    };
  }

  /**
   * Start or resume campaign batch dispatch with strict regulatory and concurrency checks.
   * Can dispatch all eligible candidates across batches (if dispatchAllEligible: true)
   * or dispatch up to the concurrency limit and allow event-driven pumping.
   */
  async startOrResumeCampaign(options: {
    campaignId: string;
    organizationId: string;
    bypassCallingHours?: boolean;
    actorUserId?: string | null;
    maxBatchSize?: number;
    dispatchAllEligible?: boolean;
  }): Promise<any> {
    const { campaignId, organizationId, bypassCallingHours, actorUserId, maxBatchSize, dispatchAllEligible } = options;

    // 1. Fetch Campaign and Agent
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
      const scheduleCheck = this.validateCampaignSchedule(campaign);
      if (!scheduleCheck.isPermitted) {
        throw new Error(scheduleCheck.reason);
      }
    }

    // 4. Update campaign status to RUNNING
    await db.query(
      `UPDATE public.campaigns SET status = 'RUNNING', updated_at = NOW() WHERE id = $1`,
      [campaignId]
    );

    // Notify campaign started
    if (campaign.status !== 'RUNNING') {
      notificationService.createNotification({
        organizationId,
        category: 'CAMPAIGN',
        type: 'CAMPAIGN_STARTED',
        title: `Campaign "${campaign.name}" Started`,
        message: 'Campaign is now actively running and dispatching calls.',
        priority: 'INFO',
        link: `/dashboard/campaigns`,
        metadata: { campaignId, campaignName: campaign.name },
        idempotencyKey: `campaign:${campaignId}:RUNNING`,
      }).catch((err) => console.error('Campaign started notification error:', err));
    }

    // 5. Multi-Contact Dispatch Loop
    // If dispatchAllEligible is true: continuously batch until all candidate contacts are dispatched.
    // If false: dispatches available concurrency slots.
    const allDispatched: any[] = [];
    const allFailures: any[] = [];
    let currentStatus = 'RUNNING';

    const maxLoops = dispatchAllEligible ? 50 : 1;
    let loopCount = 0;

    while (loopCount < maxLoops) {
      loopCount++;
      const batchRes = await this.dispatchNextBatch({
        campaignId,
        organizationId,
        bypassCallingHours,
        actorUserId,
        maxBatchSize,
        dispatchAllEligible,
      });

      currentStatus = batchRes.campaignStatus;
      if (batchRes.dispatched && batchRes.dispatched.length > 0) {
        allDispatched.push(...batchRes.dispatched);
      }
      if (batchRes.failures && batchRes.failures.length > 0) {
        allFailures.push(...batchRes.failures);
      }

      // Exit conditions:
      // If no leads were processed in this batch, or no remaining eligible leads, or campaign completed
      if (
        (batchRes.dispatchedCount === 0 && batchRes.failedCount === 0) ||
        batchRes.remainingEligibleCount === 0 ||
        currentStatus === 'COMPLETED'
      ) {
        break;
      }

      // If not dispatchAllEligible, only run single batch per invocation
      if (!dispatchAllEligible) {
        break;
      }
    }

    return {
      success: true,
      message: `Dispatched ${allDispatched.length} call(s) for campaign "${campaign.name}"` +
        (allFailures.length > 0 ? ` (${allFailures.length} failed)` : ''),
      campaignStatus: currentStatus,
      dispatchedCount: allDispatched.length,
      failedCount: allFailures.length,
      dispatched: allDispatched,
      failures: allFailures.length > 0 ? allFailures : undefined,
      errors: allFailures.length > 0 ? allFailures.map((f) => ({ leadId: f.leadId, error: f.error })) : undefined,
    };
  }

  /**
   * Pause a running campaign
   */
  async pauseCampaign(
    campaignId: string,
    organizationId: string,
    actorUserId?: string | null
  ): Promise<any> {
    const res = await db.query(
      `UPDATE public.campaigns
       SET status = 'PAUSED', updated_at = NOW()
       WHERE id = $1 AND organization_id = $2
       RETURNING *`,
      [campaignId, organizationId]
    );

    if (res.rowCount === 0) {
      throw new Error('Campaign not found or unauthorized');
    }

    const campaign = res.rows[0];
    notificationService.createNotification({
      organizationId,
      userId: actorUserId,
      category: 'CAMPAIGN',
      type: 'CAMPAIGN_PAUSED',
      title: `Campaign "${campaign.name}" Paused`,
      message: 'The campaign has been paused.',
      priority: 'WARNING',
      link: `/dashboard/campaigns`,
      metadata: { campaignId, campaignName: campaign.name },
    }).catch((err) => console.error('Campaign pause notification error:', err));

    return campaign;
  }

  /**
   * Cancel a campaign
   */
  async cancelCampaign(
    campaignId: string,
    organizationId: string,
    actorUserId?: string | null
  ): Promise<any> {
    const res = await db.query(
      `UPDATE public.campaigns
       SET status = 'CANCELLED', updated_at = NOW()
       WHERE id = $1 AND organization_id = $2
       RETURNING *`,
      [campaignId, organizationId]
    );

    if (res.rowCount === 0) {
      throw new Error('Campaign not found or unauthorized');
    }

    const campaign = res.rows[0];
    notificationService.createNotification({
      organizationId,
      userId: actorUserId,
      category: 'CAMPAIGN',
      type: 'CAMPAIGN_CANCELLED',
      title: `Campaign "${campaign.name}" Cancelled`,
      message: 'The campaign has been cancelled.',
      priority: 'WARNING',
      link: `/dashboard/campaigns`,
      metadata: { campaignId, campaignName: campaign.name },
    }).catch((err) => console.error('Campaign cancel notification error:', err));

    return campaign;
  }

  /**
   * Reconcile campaign calls with provider without assuming unknown outcomes
   * and auto-pumps next available campaign contacts if concurrency slots become free.
   */
  async reconcileCampaignCalls(campaignId: string, organizationId: string): Promise<number> {
    const pendingCalls = await db.query(
      `SELECT id, bolna_execution_id, status 
       FROM public.call_records 
       WHERE campaign_id = $1 AND organization_id = $2 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')
       LIMIT 50`,
      [campaignId, organizationId]
    );

    let reconciledCount = 0;

    for (const call of pendingCalls.rows) {
      if (!call.bolna_execution_id) continue;
      try {
        const execution = await bolnaService.getExecution(call.bolna_execution_id);
        if (execution && execution.status && execution.status !== call.status) {
          await db.query(
            `UPDATE public.call_records
             SET status = $1,
                 duration_seconds = COALESCE($2, duration_seconds),
                 sync_status = 'COMPLETED',
                 updated_at = NOW()
             WHERE id = $3`,
            [
              execution.status === 'completed' ? 'COMPLETED' : execution.status.toUpperCase(),
              execution.duration || 0,
              call.id,
            ]
          );
          reconciledCount++;
        }
      } catch (err) {
        // Never automatically guess or overwrite without authoritative provider response
        console.warn(`Could not reconcile execution ${call.bolna_execution_id}:`, err);
      }
    }

    // Auto-advance / auto-pump: if campaign is RUNNING, attempt dispatching next batch
    try {
      const campRes = await db.query(
        `SELECT status FROM public.campaigns WHERE id = $1 AND organization_id = $2`,
        [campaignId, organizationId]
      );
      if (campRes.rows[0]?.status === 'RUNNING') {
        // Auto-advance respects the TRAI calling window (no bypass).
        await this.dispatchNextBatch({
          campaignId,
          organizationId,
          bypassCallingHours: false,
        });
      }
    } catch (err: any) {
      console.warn('[Reconcile] Auto-advance dispatch warning:', err.message);
    }

    return reconciledCount;
  }

  /**
   * Delete campaign
   */
  async deleteCampaign(campaignId: string, organizationId: string): Promise<boolean> {
    // Unassign leads first
    await db.query(
      `UPDATE public.leads
       SET campaign_id = NULL, call_attempts = 0, last_dispatched_at = NULL
       WHERE campaign_id = $1 AND organization_id = $2`,
      [campaignId, organizationId]
    );

    const res = await db.query(
      `DELETE FROM public.campaigns WHERE id = $1 AND organization_id = $2 RETURNING id`,
      [campaignId, organizationId]
    );

    if (res.rowCount === 0) {
      throw new Error('Campaign not found or unauthorized');
    }

    return true;
  }
}

export const campaignService = new CampaignService();
