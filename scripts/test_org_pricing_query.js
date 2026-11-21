const fs = require('fs');
const { Pool } = require('pg');

async function main() {
  const envContent = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false },
  });

  const query = `
    SELECT 
      o.id,
      o.name,
      o.slug,
      o.industry,
      o.is_active,
      o.calling_suspended,
      COALESCE(o.telephony_rate_per_min, 3.50)::numeric(10, 2) AS telephony_rate_per_min,
      COALESCE(o.unbilled_usage_inr, 0)::numeric(12, 2) AS unbilled_usage_inr,
      (SELECT COUNT(*)::int FROM public.agents WHERE organization_id = o.id) AS agents_count,
      COALESCE(c.call_count, 0)::int AS call_count,
      COALESCE(c.successful_calls, 0)::int AS successful_calls,
      COALESCE(c.failed_calls, 0)::int AS failed_calls,
      COALESCE(c.total_duration_seconds, 0)::int AS total_duration_seconds,
      COALESCE(inv.billable_minutes, 0)::int AS billable_minutes,
      COALESCE(inv.total_amount_inr, 0)::numeric(12, 2) AS total_invoiced_inr,
      COALESCE(inv.outstanding_balance_inr, 0)::numeric(12, 2) AS outstanding_balance_inr,
      COALESCE(inv.invoices_count, 0)::int AS invoices_count
    FROM public.organizations o
    LEFT JOIN (
      SELECT 
        organization_id,
        COUNT(*)::int AS call_count,
        COUNT(CASE WHEN status IN ('COMPLETED', 'CONNECTED') THEN 1 END)::int AS successful_calls,
        COUNT(CASE WHEN status IN ('FAILED', 'REJECTED') THEN 1 END)::int AS failed_calls,
        COALESCE(SUM(duration_seconds), 0)::int AS total_duration_seconds
      FROM public.call_records
      GROUP BY organization_id
    ) c ON c.organization_id = o.id
    LEFT JOIN (
      SELECT 
        organization_id,
        COUNT(*)::int AS invoices_count,
        COALESCE(SUM(billable_minutes), 0)::int AS billable_minutes,
        COALESCE(SUM(total_amount_inr), 0)::numeric(12, 2) AS total_amount_inr,
        COALESCE(SUM(outstanding_balance_inr), 0)::numeric(12, 2) AS outstanding_balance_inr
      FROM public.invoices
      GROUP BY organization_id
    ) inv ON inv.organization_id = o.id
    ORDER BY o.created_at ASC;
  `;

  const res = await pool.query(query);
  console.log('Organization Pricing Breakdown:');
  console.table(res.rows);

  await pool.end();
}
main().catch(console.error);
