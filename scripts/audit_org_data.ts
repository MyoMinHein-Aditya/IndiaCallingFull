import { query } from '../src/lib/db/db';

async function main() {
  try {
    const orgs = await query('SELECT id, name, slug FROM public.organizations ORDER BY created_at ASC');
    console.log('Organizations count:', orgs.rows.length);
    console.log(JSON.stringify(orgs.rows, null, 2));

    for (const org of orgs.rows) {
      console.log(`\n================== Org: ${org.name} (${org.id}) ==================`);
      const calls = await query(
        'SELECT status, COUNT(*)::int as count, SUM(duration_seconds)::int as total_seconds, SUM(billable_amount_inr)::numeric as total_inr FROM public.call_records WHERE organization_id = $1 GROUP BY status',
        [org.id]
      );
      console.log('Calls by status:', calls.rows);

      const detailedCalls = await query(
        'SELECT id, status, call_type, duration_seconds, billable_seconds, billable_amount_inr, provider_cost, rate_per_minute, created_at FROM public.call_records WHERE organization_id = $1 ORDER BY created_at DESC',
        [org.id]
      );
      console.log('All calls:');
      console.table(detailedCalls.rows);

      const agents = await query(
        'SELECT id, name, is_active, is_subagent, parent_agent_id FROM public.agents WHERE organization_id = $1',
        [org.id]
      );
      console.log('Agents:', agents.rows);

      const campaigns = await query(
        'SELECT id, name, status, total_leads, completed_leads FROM public.campaigns WHERE organization_id = $1',
        [org.id]
      );
      console.log('Campaigns:', campaigns.rows);

      const leads = await query(
        'SELECT status, COUNT(*)::int as count FROM public.leads WHERE organization_id = $1 GROUP BY status',
        [org.id]
      );
      console.log('Leads:', leads.rows);
    }
  } catch (err) {
    console.error('Audit error:', err);
  } finally {
    process.exit(0);
  }
}

main();
