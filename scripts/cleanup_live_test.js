const fs = require('fs');
const { Pool } = require('pg');

async function main() {
  const vercelEnv = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = vercelEnv.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });

  const delUsers = await pool.query("DELETE FROM public.users WHERE email LIKE 'prod_test_org_%@testing.com';");
  const delOrgs = await pool.query("DELETE FROM public.organizations WHERE name LIKE 'Live Verification Org %';");
  console.log(`Cleaned up ${delUsers.rowCount} test users and ${delOrgs.rowCount} test organizations.`);

  await pool.end();
}

main().catch(console.error);
