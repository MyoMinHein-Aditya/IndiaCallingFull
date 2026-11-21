const fs = require('fs');
const { Pool } = require('pg');

const envContent = fs.readFileSync('.env.production.tmp', 'utf8');
const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
const pool = new Pool({
  connectionString: dbMatch[1],
  ssl: { rejectUnauthorized: false },
});

async function main() {
  const members = await pool.query(`
    SELECT om.user_id, u.email, om.organization_id, o.name as org_name, om.role, om.is_active
    FROM public.organization_members om
    JOIN public.users u ON u.id = om.user_id
    JOIN public.organizations o ON o.id = om.organization_id;
  `);
  console.log('Production memberships:');
  console.table(members.rows);
  await pool.end();
}

main().catch(console.error);
