const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=([^\r\n]+)/);
if (!dbMatch) {
  console.error('DATABASE_URL not found in .env.vercel.tmp');
  process.exit(1);
}

const dbUrl = dbMatch[1].trim().replace(/^["']|["']$/g, '');
const u = new URL(dbUrl);
console.log('Connecting to Supabase host:', u.hostname, 'port:', u.port, 'db:', u.pathname, 'user:', u.username);

const pool = new Pool({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000,
});

async function main() {
  const start = Date.now();
  try {
    const res = await pool.query('SELECT current_database(), current_user, version();');
    console.log('Connected successfully in', Date.now() - start, 'ms');
    console.log('Database info:', res.rows[0]);

    // Check existing tables in public schema
    const tables = await pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"
    );
    console.log('Public tables count:', tables.rows.length);
    console.log('Public tables:', tables.rows.map(r => r.table_name).join(', '));

    // Check organizations
    const orgs = await pool.query('SELECT id, name, slug, created_at FROM public.organizations LIMIT 5;');
    console.log('Organizations in DB:', orgs.rows);

    // Check users
    const users = await pool.query('SELECT id, email, full_name, role FROM public.users LIMIT 5;');
    console.log('Users in DB:', users.rows);

    // Check agents
    const agents = await pool.query('SELECT id, name, organization_id, bolna_agent_id FROM public.agents LIMIT 5;');
    console.log('Agents in DB:', agents.rows);

    // Check campaigns
    const campaigns = await pool.query('SELECT id, name, organization_id, status FROM public.campaigns LIMIT 5;');
    console.log('Campaigns in DB:', campaigns.rows);

  } catch (err) {
    console.error('Connection failed:', err.message);
  } finally {
    await pool.end();
  }
}

main();
