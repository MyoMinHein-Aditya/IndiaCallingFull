const fs = require('fs');
const { Pool } = require('pg');

async function main() {
  const envContent = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false },
  });

  const orgs = await pool.query('SELECT * FROM public.organizations;');
  console.log('All Orgs in Supabase:');
  console.table(orgs.rows.map(o => ({ id: o.id, name: o.name, slug: o.slug, industry: o.industry })));

  const users = await pool.query('SELECT * FROM public.users;');
  console.log('All Users in Supabase:');
  console.table(users.rows.map(u => ({ id: u.id, email: u.email, name: u.full_name, is_super_admin: u.is_super_admin })));

  const agents = await pool.query('SELECT id, organization_id, name, bolna_agent_id FROM public.agents;');
  console.log('All Agents in Supabase:');
  console.table(agents.rows);

  const campaigns = await pool.query('SELECT id, organization_id, name FROM public.campaigns;');
  console.log('All Campaigns in Supabase:');
  console.table(campaigns.rows);

  await pool.end();
}

main().catch(console.error);
