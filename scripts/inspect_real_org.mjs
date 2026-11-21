import pg from 'pg';

const pool = new pg.Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function main() {
  const orgId = 'org_1794513153100_wni8a2';
  console.log(`Inspecting real org: ${orgId}`);

  const orgRes = await pool.query('SELECT * FROM public.organizations WHERE id = $1', [orgId]);
  console.log('Org row:', orgRes.rows[0]);

  const tables = [
    'agents',
    'campaigns',
    'call_records',
    'invoices',
    'organization_members',
    'leads',
    'knowledge_documents',
    'billing_ledger',
  ];

  for (const t of tables) {
    try {
      const r = await pool.query(`SELECT count(*)::int as count FROM public.${t} WHERE organization_id = $1`, [orgId]);
      console.log(`${t}: ${r.rows[0].count}`);
    } catch (e) {
      console.log(`${t}: error ${e.message}`);
    }
  }

  // Also check members and users
  const members = await pool.query(`
    SELECT om.id, om.user_id, om.role, u.email, u.full_name
    FROM public.organization_members om
    JOIN public.users u ON u.id = om.user_id
    WHERE om.organization_id = $1;
  `, [orgId]);
  console.log('Members:', members.rows);

  await pool.end();
}

main().catch(console.error);
