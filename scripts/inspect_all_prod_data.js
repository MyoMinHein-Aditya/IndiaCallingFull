const fs = require('fs');
const { Pool } = require('pg');

async function inspectAll() {
  const vercelEnv = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = vercelEnv.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false },
  });

  console.log('--- ALL USERS ---');
  const users = await pool.query(`SELECT id, email, full_name, is_active, is_super_admin, created_at FROM public.users ORDER BY created_at ASC;`);
  console.table(users.rows);

  console.log('--- ALL ORGANIZATIONS ---');
  const orgs = await pool.query(`SELECT id, name, slug, industry, balance_inr, is_active, created_at FROM public.organizations ORDER BY created_at ASC;`);
  console.table(orgs.rows);

  console.log('--- ALL MEMBERSHIPS ---');
  const members = await pool.query(`
    SELECT om.id, om.organization_id, o.name as org_name, om.user_id, u.email, om.role, om.is_active
    FROM public.organization_members om
    LEFT JOIN public.organizations o ON o.id = om.organization_id
    LEFT JOIN public.users u ON u.id = om.user_id;
  `);
  console.table(members.rows);

  console.log('--- ALL PLATFORM ADMINS ---');
  try {
    const pa = await pool.query(`SELECT * FROM public.platform_admins;`);
    console.table(pa.rows);
  } catch (e) {
    console.log('platform_admins query error:', e.message);
  }

  await pool.end();
}

inspectAll().catch(console.error);
