import pg from 'pg';

const pool = new pg.Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function main() {
  const dummyOrgs = await pool.query(
    "SELECT id, name FROM public.organizations WHERE id != 'org_1794513153100_wni8a2'"
  );
  console.log(`Found ${dummyOrgs.rowCount} dummy/test organizations.`);

  const dummyIds = dummyOrgs.rows.map(r => r.id);

  const tables = [
    'organization_members',
    'invoices',
    'invoice_payments',
    'super_admin_audit_logs',
    'billing_ledger',
    'agents',
    'campaigns',
    'call_records',
  ];

  for (const t of tables) {
    try {
      const col = t === 'super_admin_audit_logs' ? 'target_organization_id' : 'organization_id';
      const r = await pool.query(`SELECT count(*)::int as count FROM public.${t} WHERE ${col} = ANY($1)`, [dummyIds]);
      console.log(`References in ${t}: ${r.rows[0].count}`);
    } catch (e) {
      console.log(`Error checking ${t}: ${e.message}`);
    }
  }

  await pool.end();
}

main().catch(console.error);
