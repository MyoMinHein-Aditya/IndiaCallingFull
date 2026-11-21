import { query } from '../src/lib/db/db';
import { getDashboardMetrics } from '../src/lib/services/dashboardService';

interface MetricCheck {
  metric: string;
  dbSource: string;
  expectedValue: any;
  serviceValue: any;
  pass: boolean;
}

async function verifyOrgMetrics(orgId: string, orgName: string, dateRange: 'today' | '7d' | '30d' | 'all') {
  console.log(`\n========================================================================`);
  console.log(`VERIFYING ORG: ${orgName} (${orgId}) | RANGE: ${dateRange}`);
  console.log(`========================================================================`);

  // Direct SQL query
  let dateClause = '';
  if (dateRange === 'today') {
    dateClause = "AND (c.created_at AT TIME ZONE 'Asia/Kolkata') >= date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata')";
  } else if (dateRange === '7d') {
    dateClause = "AND c.created_at >= (now() - INTERVAL '7 days')";
  } else if (dateRange === '30d') {
    dateClause = "AND c.created_at >= (now() - INTERVAL '30 days')";
  }

  const [callRes, agentRes] = await Promise.all([
    query(
      `
      SELECT
        COUNT(*)::int AS total_calls,
        COUNT(CASE WHEN c.status IN ('COMPLETED', 'SUCCESS') THEN 1 END)::int AS successful_calls,
        COUNT(CASE WHEN c.status IN ('FAILED', 'ERROR') THEN 1 END)::int AS failed_calls,
        COUNT(CASE WHEN c.status IN ('NO_ANSWER', 'UNANSWERED', 'BUSY', 'CANCELLED', 'REJECTED') THEN 1 END)::int AS no_answer_calls,
        COUNT(CASE WHEN c.status IN ('IN_PROGRESS', 'CONNECTED', 'RINGING') THEN 1 END)::int AS active_calls,
        COALESCE(SUM(CASE WHEN c.status IN ('COMPLETED', 'SUCCESS', 'IN_PROGRESS', 'CONNECTED') THEN COALESCE(c.duration_seconds, 0) ELSE 0 END), 0)::int AS total_duration,
        COALESCE(SUM(
          CASE 
            WHEN c.billable_amount_inr IS NOT NULL AND c.billable_amount_inr > 0 THEN c.billable_amount_inr
            WHEN c.status IN ('COMPLETED', 'SUCCESS') AND c.duration_seconds > 0 THEN CEIL(c.duration_seconds / 60.0) * COALESCE(c.rate_per_minute, 5.00)
            ELSE 0
          END
        ), 0)::numeric AS estimated_charges
      FROM public.call_records c
      WHERE c.organization_id = $1 ${dateClause};
      `,
      [orgId]
    ),
    query(
      `
      SELECT
        COUNT(CASE WHEN (is_subagent = FALSE OR is_subagent IS NULL) AND parent_agent_id IS NULL AND is_active = TRUE THEN 1 END)::int AS total_main_agents,
        COUNT(CASE WHEN is_subagent = TRUE AND parent_agent_id IS NOT NULL AND is_active = TRUE THEN 1 END)::int AS active_sub_agents
      FROM public.agents
      WHERE organization_id = $1;
      `,
      [orgId]
    ),
  ]);

  const dbCalls = callRes.rows[0];
  const dbAgents = agentRes.rows[0];

  // Fetch through dashboardService
  const { metrics } = await getDashboardMetrics(orgId, dateRange, true);

  const checks: MetricCheck[] = [
    {
      metric: 'Total Calls',
      dbSource: `public.call_records WHERE organization_id = '${orgId}' ${dateClause}`,
      expectedValue: dbCalls.total_calls,
      serviceValue: metrics.totalCalls,
      pass: dbCalls.total_calls === metrics.totalCalls,
    },
    {
      metric: 'Main Agents',
      dbSource: `public.agents WHERE organization_id = '${orgId}' AND (is_subagent = false OR parent_agent_id IS NULL) AND is_active = true`,
      expectedValue: dbAgents.total_main_agents,
      serviceValue: metrics.totalMainAgents,
      pass: dbAgents.total_main_agents === metrics.totalMainAgents,
    },
    {
      metric: 'Active Sub-Agents',
      dbSource: `public.agents WHERE organization_id = '${orgId}' AND is_subagent = true AND parent_agent_id IS NOT NULL AND is_active = true`,
      expectedValue: dbAgents.active_sub_agents,
      serviceValue: metrics.activeSubAgents,
      pass: dbAgents.active_sub_agents === metrics.activeSubAgents,
    },
    {
      metric: 'Connected Talk Time (seconds)',
      dbSource: `public.call_records SUM(duration_seconds) for connected calls`,
      expectedValue: dbCalls.total_duration,
      serviceValue: metrics.totalDuration,
      pass: dbCalls.total_duration === metrics.totalDuration,
    },
    {
      metric: 'Estimated Charges (INR)',
      dbSource: `public.call_records SUM(billable_amount_inr / rate_per_minute calculation)`,
      expectedValue: parseFloat(dbCalls.estimated_charges || '0'),
      serviceValue: metrics.estimatedChargesInr,
      pass: Math.abs(parseFloat(dbCalls.estimated_charges || '0') - metrics.estimatedChargesInr) < 0.01,
    },
    {
      metric: 'Currently Active Calls',
      dbSource: `public.call_records WHERE status IN ('IN_PROGRESS', 'CONNECTED', 'RINGING')`,
      expectedValue: dbCalls.active_calls,
      serviceValue: metrics.activeCalls,
      pass: dbCalls.active_calls === metrics.activeCalls,
    },
    {
      metric: 'Completed Calls',
      dbSource: `public.call_records WHERE status IN ('COMPLETED', 'SUCCESS')`,
      expectedValue: dbCalls.successful_calls,
      serviceValue: metrics.successfulCalls,
      pass: dbCalls.successful_calls === metrics.successfulCalls,
    },
    {
      metric: 'Failed Calls',
      dbSource: `public.call_records WHERE status IN ('FAILED', 'ERROR')`,
      expectedValue: dbCalls.failed_calls,
      serviceValue: metrics.failedCalls,
      pass: dbCalls.failed_calls === metrics.failedCalls,
    },
    {
      metric: 'Unanswered Calls',
      dbSource: `public.call_records WHERE status IN ('NO_ANSWER', 'UNANSWERED', 'BUSY', 'CANCELLED', 'REJECTED')`,
      expectedValue: dbCalls.no_answer_calls,
      serviceValue: metrics.noAnswer,
      pass: dbCalls.no_answer_calls === metrics.noAnswer,
    },
  ];

  console.table(
    checks.map((c) => ({
      Metric: c.metric,
      'Expected (DB)': c.expectedValue,
      'Displayed (Service)': c.serviceValue,
      Result: c.pass ? 'PASS' : 'FAIL',
    }))
  );

  const allPassed = checks.every((c) => c.pass);
  console.log(`Summary for ${orgName} (${dateRange}): ${allPassed ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'}`);
  return allPassed;
}

async function main() {
  try {
    const orgs = [
      { id: 'org_1794513153100_wni8a2', name: 'NexuxStudio' },
      { id: 'org_edutech_mwnim9e6', name: 'EduTech' },
    ];

    let overallSuccess = true;
    for (const org of orgs) {
      for (const range of ['today', '7d', '30d', 'all'] as const) {
        const pass = await verifyOrgMetrics(org.id, org.name, range);
        if (!pass) overallSuccess = false;
      }
    }

    if (!overallSuccess) {
      console.error('\nVerification failed for some checks!');
      process.exit(1);
    } else {
      console.log('\n========================================================================');
      console.log('ALL METRICS AND QUERIES ACROSS ALL ORGANIZATIONS & RANGES VERIFIED 100%!');
      console.log('========================================================================');
    }
  } catch (err) {
    console.error('Fatal test error:', err);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

main();
