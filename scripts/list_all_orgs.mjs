import pg from 'pg';

const pool = new pg.Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function main() {
  const res = await pool.query(`
    SELECT id, name, slug, created_at,
      (SELECT COUNT(*)::int FROM public.agents WHERE organization_id = organizations.id) as agents,
      (SELECT COUNT(*)::int FROM public.campaigns WHERE organization_id = organizations.id) as campaigns,
      (SELECT COUNT(*)::int FROM public.call_records WHERE organization_id = organizations.id) as calls
    FROM public.organizations
    ORDER BY created_at ASC;
  `);

  console.log('All organizations in database:');
  for (const r of res.rows) {
    console.log(`- ID: ${r.id} | Name: "${r.name}" | Created: ${r.created_at.toISOString()} | Agents: ${r.agents} | Campaigns: ${r.campaigns} | Calls: ${r.calls}`);
  }

  await pool.end();
}

main().catch(console.error);
