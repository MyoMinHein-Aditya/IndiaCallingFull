const fs = require('fs');
const { Pool } = require('pg');
const env = fs.readFileSync('.env.production.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
const pool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });

async function check() {
  const r = await pool.query("SELECT column_name, data_type, udt_name FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'id';");
  console.log('users.id type:', r.rows);

  // Check organization_members.user_id type
  const om = await pool.query("SELECT column_name, data_type, udt_name FROM information_schema.columns WHERE table_name = 'organization_members' AND column_name = 'user_id';");
  console.log('organization_members.user_id type:', om.rows);

  await pool.end();
}
check();
