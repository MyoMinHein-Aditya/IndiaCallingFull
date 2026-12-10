import { db } from '../db/db';
import { cacheService } from '../redis/cache';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export interface DashboardMetrics {
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  cancelledCalls: number;
  rejectedCalls: number;
  noAnswer: number;
  queuedCalls: number;
  activeCalls: number;
  testCalls: number;
  campaignCalls: number;
  totalDuration: number;
  totalBillableDuration: number;
  totalProviderCost: number;
  totalMainAgents: number;
  activeSubAgents: number;
  estimatedChargesInr: number;
  totalLeads: number;
  interestedLeads: number;
  qualifiedLeads: number;
  appointments: number;
  totalAgents: number;
  activeAgents: number;
  callOutcomes: { status: string; count: number }[];
  callVolumeTrends: { date: string; calls: number; duration: number }[];
  leadConversion: { status: string; count: number }[];
  agentPerformance: { agentId: string; name: string; totalCalls: number; successfulCalls: number; totalDuration: number }[];
  recentActivity: any[];
  campaignSummaries: any[];
  recentCalls: any[];
  sourcesCount?: number;
  campaignsCount?: number;
}

export class DashboardService {
  private async queryDashboardMetricsFromDb(
    organizationId: string,
    dateRange: 'today' | '7d' | '30d' | 'all' = '30d'
  ): Promise<DashboardMetrics> {
    // Determine date filter clause in Asia/Kolkata timezone
    let dateClause = '';
    if (dateRange === 'today') {
      dateClause = "AND (c.created_at AT TIME ZONE 'Asia/Kolkata') >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata')";
    } else if (dateRange === '7d') {
      dateClause = "AND c.created_at >= (now() - INTERVAL '7 days')";
    } else if (dateRange === '30d') {
      dateClause = "AND c.created_at >= (now() - INTERVAL '30 days')";
    }

    // Execute analytical queries concurrently in parallel
    const [
      callAggRes,
      leadAggRes,
      apptRes,
      agentAggRes,
      outcomeRes,
      trendsRes,
      leadConvRes,
      agentPerfRes,
      recentActRes,
      campaignRes,
      recentCallsRes,
      sourcesRes,
      campaignsCountRes,
    ] = await Promise.all([
      // 1. Call aggregates
      db.query(
        `
      SELECT
        COUNT(*)::int AS total_calls,
        COUNT(CASE WHEN c.status IN ('COMPLETED', 'SUCCESS') THEN 1 END)::int AS successful_calls,
        COUNT(CASE WHEN c.status IN ('FAILED', 'ERROR') THEN 1 END)::int AS failed_calls,
        COUNT(CASE WHEN c.status = 'CANCELLED' THEN 1 END)::int AS cancelled_calls,
        COUNT(CASE WHEN c.status = 'REJECTED' THEN 1 END)::int AS rejected_calls,
        COUNT(CASE WHEN c.status IN ('NO_ANSWER', 'UNANSWERED', 'BUSY', 'CANCELLED', 'REJECTED') THEN 1 END)::int AS no_answer_calls,
        COUNT(CASE WHEN c.status IN ('INITIATED', 'QUEUED') THEN 1 END)::int AS queued_calls,
        COUNT(CASE WHEN c.status IN ('IN_PROGRESS', 'CONNECTED', 'RINGING') THEN 1 END)::int AS active_calls,
        COUNT(CASE WHEN c.call_type = 'TEST' THEN 1 END)::int AS test_calls,
        COUNT(CASE WHEN c.call_type = 'CAMPAIGN' OR c.call_type = 'OUTBOUND' OR c.call_type IS NULL THEN 1 END)::int AS campaign_calls,
        COALESCE(SUM(CASE WHEN c.status IN ('COMPLETED', 'SUCCESS', 'IN_PROGRESS', 'CONNECTED') THEN COALESCE(c.duration_seconds, 0) ELSE 0 END), 0)::int AS total_duration,
        COALESCE(SUM(COALESCE(c.billable_seconds, c.duration_seconds)), 0)::int AS total_billable_duration,
        COALESCE(SUM(
          CASE 
            WHEN c.billable_amount_inr IS NOT NULL AND c.billable_amount_inr > 0 THEN c.billable_amount_inr
            WHEN c.status IN ('COMPLETED', 'SUCCESS') AND c.duration_seconds > 0 THEN CEIL(c.duration_seconds / 60.0) * COALESCE(c.rate_per_minute, ${CUSTOMER_RATE_PER_MIN})
            ELSE 0
          END
        ), 0)::numeric AS estimated_charges,
        COALESCE(SUM(c.provider_cost), 0)::numeric AS total_provider_cost
      FROM public.call_records c
      WHERE c.organization_id = $1 ${dateClause};
      `,
        [organizationId]
      ),

      // 2. Leads aggregates
      db.query(
        `
      SELECT
        COUNT(*)::int AS total_leads,
        COUNT(CASE WHEN status = 'INTERESTED' THEN 1 END)::int AS interested_leads,
        COUNT(CASE WHEN status = 'QUALIFIED' THEN 1 END)::int AS qualified_leads
      FROM public.leads
      WHERE organization_id = $1;
      `,
        [organizationId]
      ),

      // 3. Appointments aggregate
      db.query(
        `
      SELECT COUNT(*)::int AS appointments
      FROM public.appointments
      WHERE organization_id = $1;
      `,
        [organizationId]
      ),

      // 4. Agents aggregates
      db.query(
        `
      SELECT
        COUNT(*)::int AS total_agents,
        COUNT(CASE WHEN is_active = TRUE THEN 1 END)::int AS active_agents,
        COUNT(CASE WHEN (is_subagent = FALSE OR is_subagent IS NULL) AND parent_agent_id IS NULL AND is_active = TRUE THEN 1 END)::int AS total_main_agents,
        COUNT(CASE WHEN is_subagent = TRUE AND parent_agent_id IS NOT NULL AND is_active = TRUE THEN 1 END)::int AS active_sub_agents
      FROM public.agents
      WHERE organization_id = $1;
      `,
        [organizationId]
      ),

      // 5. Call outcome breakdown
      db.query(
        `
      SELECT status, COUNT(*)::int AS count
      FROM public.call_records c
      WHERE c.organization_id = $1 ${dateClause}
      GROUP BY status
      ORDER BY count DESC;
      `,
        [organizationId]
      ),

      // 6. Call volume trends (grouped by day)
      db.query(
        `
      SELECT 
        to_char(c.created_at, 'YYYY-MM-DD') AS date,
        COUNT(*)::int AS calls,
        COALESCE(SUM(c.duration_seconds), 0)::int AS duration
      FROM public.call_records c
      WHERE c.organization_id = $1 ${dateClause}
      GROUP BY to_char(c.created_at, 'YYYY-MM-DD')
      ORDER BY date ASC;
      `,
        [organizationId]
      ),

      // 7. Lead conversion breakdown
      db.query(
        `
      SELECT status, COUNT(*)::int AS count
      FROM public.leads
      WHERE organization_id = $1
      GROUP BY status
      ORDER BY count DESC;
      `,
        [organizationId]
      ),

      // 8. Agent performance
      db.query(
        `
      SELECT 
        a.id AS "agentId",
        a.name,
        COUNT(c.id)::int AS "totalCalls",
        COUNT(CASE WHEN c.status = 'COMPLETED' THEN 1 END)::int AS "successfulCalls",
        COALESCE(SUM(c.duration_seconds), 0)::int AS "totalDuration"
      FROM public.agents a
      LEFT JOIN public.call_records c ON c.agent_id = a.id
      WHERE a.organization_id = $1
      GROUP BY a.id, a.name
      ORDER BY "totalCalls" DESC
      LIMIT 10;
      `,
        [organizationId]
      ),

      // 9. Recent activity from audit_logs
      db.query(
        `
      SELECT 
        a.id,
        a.action,
        a.resource_type,
        a.resource_id,
        a.details,
        a.created_at,
        u.full_name AS user_name,
        u.email AS user_email
      FROM public.audit_logs a
      LEFT JOIN public.users u ON u.id = a.user_id
      WHERE a.organization_id = $1
      ORDER BY a.created_at DESC
      LIMIT 10;
      `,
        [organizationId]
      ),

      // 10. Campaign summaries
      db.query(
        `
      SELECT 
        cp.id,
        cp.name,
        cp.status,
        cp.total_leads,
        cp.completed_leads,
        cp.success_count,
        cp.created_at,
        a.name AS agent_name
      FROM public.campaigns cp
      LEFT JOIN public.agents a ON a.id = cp.agent_id
      WHERE cp.organization_id = $1
      ORDER BY cp.created_at DESC
      LIMIT 5;
      `,
        [organizationId]
      ),

      // 11. Recent Agent-Initiated Calls
      db.query(
        `
      SELECT
        c.id,
        c.status,
        c.duration_seconds,
        c.billable_amount_inr,
        c.recipient_phone,
        c.recording_url,
        c.transcript_text,
        c.summary,
        c.extraction_data,
        COALESCE(c.call_started_at, c.start_time, c.created_at) AS call_started_at,
        c.created_at,
        COALESCE(a.name, 'Default Voice Agent') AS agent_name,
        COALESCE(cp.name, p.name, 'Direct Outbound') AS project_name,
        COALESCE(l.full_name, c.extraction_data->>'customer_name', 'Direct Contact') AS contact_name,
        (c.transcript_text IS NOT NULL AND LENGTH(c.transcript_text) > 0) AS has_transcript,
        (c.recording_url IS NOT NULL AND LENGTH(c.recording_url) > 0) AS has_recording,
        (c.summary IS NOT NULL OR c.extraction_data IS NOT NULL) AS has_ai_analysis
      FROM public.call_records c
      LEFT JOIN public.agents a ON a.id = c.agent_id
      LEFT JOIN public.campaigns cp ON cp.id = c.campaign_id
      LEFT JOIN public.projects p ON p.id = COALESCE(c.project_id, cp.project_id)
      LEFT JOIN public.leads l ON l.id = c.lead_id
      WHERE c.organization_id = $1
      ORDER BY c.created_at DESC
      LIMIT 12;
      `,
        [organizationId]
      ),

      // 12. Knowledge documents count
      db.query(
        `
      SELECT COUNT(*)::int AS count
      FROM public.knowledge_documents
      WHERE organization_id = $1;
      `,
        [organizationId]
      ).catch(() => ({ rows: [{ count: 0 }] } as any)),

      // 13. Total campaigns count
      db.query(
        `
      SELECT COUNT(*)::int AS count
      FROM public.campaigns
      WHERE organization_id = $1;
      `,
        [organizationId]
      ).catch(() => ({ rows: [{ count: 0 }] } as any)),
    ]);

    const callStats = callAggRes.rows[0] || {
      total_calls: 0,
      successful_calls: 0,
      failed_calls: 0,
      cancelled_calls: 0,
      rejected_calls: 0,
      no_answer_calls: 0,
      queued_calls: 0,
      active_calls: 0,
      test_calls: 0,
      campaign_calls: 0,
      total_duration: 0,
      total_billable_duration: 0,
      estimated_charges: 0,
      total_provider_cost: 0,
    };

    const leadStats = leadAggRes.rows[0] || {
      total_leads: 0,
      interested_leads: 0,
      qualified_leads: 0,
    };

    const appointmentsCount = apptRes.rows[0]?.appointments || 0;

    const agentStats = agentAggRes.rows[0] || {
      total_agents: 0,
      active_agents: 0,
      total_main_agents: 0,
      active_sub_agents: 0,
    };

    return {
      totalCalls: callStats.total_calls,
      successfulCalls: callStats.successful_calls,
      failedCalls: callStats.failed_calls,
      cancelledCalls: callStats.cancelled_calls,
      rejectedCalls: callStats.rejected_calls,
      noAnswer: callStats.no_answer_calls,
      queuedCalls: callStats.queued_calls,
      activeCalls: callStats.active_calls,
      testCalls: callStats.test_calls ?? 0,
      campaignCalls: callStats.campaign_calls ?? 0,
      totalDuration: callStats.total_duration,
      totalBillableDuration: callStats.total_billable_duration ?? callStats.total_duration,
      totalProviderCost: parseFloat(callStats.total_provider_cost || '0'),
      totalMainAgents: agentStats.total_main_agents ?? agentStats.total_agents,
      activeSubAgents: agentStats.active_sub_agents ?? 0,
      estimatedChargesInr: parseFloat(callStats.estimated_charges || '0'),
      totalLeads: leadStats.total_leads,
      interestedLeads: leadStats.interested_leads,
      qualifiedLeads: leadStats.qualified_leads,
      appointments: appointmentsCount,
      totalAgents: agentStats.total_agents,
      activeAgents: agentStats.active_agents,
      callOutcomes: outcomeRes.rows,
      callVolumeTrends: trendsRes.rows,
      leadConversion: leadConvRes.rows,
      agentPerformance: agentPerfRes.rows,
      recentActivity: recentActRes.rows,
      campaignSummaries: campaignRes.rows,
      recentCalls: recentCallsRes.rows,
      sourcesCount: sourcesRes.rows[0]?.count ?? 0,
      campaignsCount: campaignsCountRes.rows[0]?.count ?? campaignRes.rows.length ?? 0,
    };
  }

  async getDashboardMetrics(
    organizationId: string,
    dateRange: 'today' | '7d' | '30d' | 'all' = '30d',
    skipCache = false
  ): Promise<{ metrics: DashboardMetrics; source: 'redis' | 'memory' | 'database'; latencyMs: number }> {
    const cacheKey = cacheService.buildCacheKey(organizationId, 'dashboard', dateRange);

    if (skipCache) {
      const start = Date.now();
      const data = await this.queryDashboardMetricsFromDb(organizationId, dateRange);
      return { metrics: data, source: 'database', latencyMs: Date.now() - start };
    }

    // 15 seconds TTL for dashboard aggregates (per Task 3 specifications)
    const result = await cacheService.getCachedOrFetch(
      cacheKey,
      () => this.queryDashboardMetricsFromDb(organizationId, dateRange),
      { ttlSeconds: 15 }
    );

    return {
      metrics: result.data,
      source: result.source,
      latencyMs: result.latencyMs,
    };
  }
}

export const dashboardService = new DashboardService();
