const fs = require('fs');
const { Pool } = require('pg');

const envContent = fs.readFileSync('.env.production.tmp', 'utf8');
const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
if (!dbMatch) {
  console.error('DATABASE_URL not found in .env.production.tmp');
  process.exit(1);
}

const pool = new Pool({
  connectionString: dbMatch[1],
  ssl: { rejectUnauthorized: false },
});

async function main() {
  console.log('Connecting to production DB...');
  
  // Check users columns
  const userCols = await pool.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' ORDER BY ordinal_position;"
  );
  console.log('users columns:', userCols.rows.map(r => r.column_name));

  // Check organizations columns
  const orgCols = await pool.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'organizations' ORDER BY ordinal_position;"
  );
  console.log('organizations columns:', orgCols.rows.map(r => r.column_name));

  // Check organization_members columns
  const memCols = await pool.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'organization_members' ORDER BY ordinal_position;"
  );
  console.log('organization_members columns:', memCols.rows.map(r => r.column_name));

  // Check if platform_admins table exists
  const tables = await pool.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';"
  );
  console.log('tables:', tables.rows.map(r => r.table_name));

  // Check existing users in production DB
  const users = await pool.query("SELECT id, email, full_name, is_active FROM public.users LIMIT 10;");
  console.log('Users in production DB:', users.rows);

  // Check organizations in production DB
  const orgs = await pool.query("SELECT id, name, slug, is_active FROM public.organizations LIMIT 10;");
  console.log('Orgs in production DB:', orgs.rows);

  await pool.end();
}

main().catch(err => {
  console.error('DB Error:', err);
  process.exit(1);
});
