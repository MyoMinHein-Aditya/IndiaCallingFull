import pg from 'pg';
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function inspectNexux() {
  const orgId = 'org_1794513153100_wni8a2';
  console.log('=== BILLING LEDGER ENTRIES FOR NEXUXSTUDIO ===');
  const ledger = await pool.query(`
    SELECT * FROM public.billing_ledger
    WHERE organization_id = $1
    ORDER BY created_at ASC;
  `, [orgId]);
  console.log(JSON.stringify(ledger.rows, null, 2));

  console.log('=== CALL RECORDS FOR NEXUXSTUDIO ===');
  const calls = await pool.query(`
    SELECT id, bolna_execution_id, direction, status, recipient_phone,
           duration_seconds, billable_seconds, billable_amount_inr, 
           customer_charge_paise, created_at, billing_status,
           start_time, end_time, dispatch_accepted_at, call_started_at, call_ended_at
    FROM public.call_records
    WHERE organization_id = $1
    ORDER BY created_at ASC;
  `, [orgId]);
  console.log(JSON.stringify(calls.rows, null, 2));

  await pool.end();
}

inspectNexux().catch(console.error);
