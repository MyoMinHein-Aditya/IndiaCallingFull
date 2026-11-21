const fs = require('fs');
const { Pool } = require('pg');

async function main() {
  const envContent = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false },
  });

  const cols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'organizations'");
  console.log('organizations columns:', cols.rows.map(r => `${r.column_name} (${r.data_type})`));

  const orgs = await pool.query("SELECT id, name, telephony_rate_per_min, unbilled_usage_inr FROM public.organizations");
  console.log('orgs rate:', orgs.rows);

  await pool.end();
}
main().catch(console.error);
