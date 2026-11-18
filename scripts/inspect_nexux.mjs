import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

async function check() {
  const orgId = 'org_1794513153100_wni8a2';
  const c = await pool.query('SELECT id, created_at, duration_seconds, billable_duration_seconds, status, billing_status FROM public.call_records WHERE organization_id = $1 ORDER BY created_at ASC', [orgId]);
  console.log('Calls for NexuxStudio:');
  console.table(c.rows);

  const l = await pool.query('SELECT id, created_at, transaction_type, amount_inr, billable_minutes, description FROM public.billing_ledger WHERE organization_id = $1 ORDER BY created_at ASC', [orgId]);
  console.log('Ledger for NexuxStudio:');
  console.table(l.rows);

  await pool.end();
}

check();
