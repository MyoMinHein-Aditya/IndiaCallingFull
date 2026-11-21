const fs = require('fs');
const { Pool } = require('pg');

async function main() {
  const envContent = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false },
  });

  const calls = await pool.query(`
    SELECT cr.organization_id, o.name as org_name, count(*) as call_count, 
           sum(cr.duration_seconds) as total_duration_seconds, 
           sum(cr.billable_amount_inr) as total_billable_amount
    FROM public.call_records cr
    LEFT JOIN public.organizations o ON o.id = cr.organization_id
    GROUP BY cr.organization_id, o.name;
  `);
  console.log('Calls by Org:');
  console.table(calls.rows);

  const invs = await pool.query(`
    SELECT i.id, i.organization_id, o.name as org_name, i.billable_minutes, 
           i.total_amount_inr, i.outstanding_balance_inr, i.status, i.created_at
    FROM public.invoices i
    LEFT JOIN public.organizations o ON o.id = i.organization_id;
  `);
  console.log('Invoices:');
  console.table(invs.rows);

  await pool.end();
}
main().catch(console.error);
