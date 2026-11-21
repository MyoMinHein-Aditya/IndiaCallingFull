const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=([^\r\n]+)/);
const dbUrl = dbMatch[1].trim().replace(/^["']|["']$/g, '');

const pool = new Pool({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 15000,
});

async function main() {
  try {
    const agentCols = await pool.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'agents' ORDER BY ordinal_position;"
    );
    console.log('agents columns:', agentCols.rows.map(r => r.column_name));

    const agents = await pool.query('SELECT * FROM public.agents LIMIT 5;');
    console.log('agents count:', agents.rows.length);
    console.log('agents rows:', agents.rows);

    const campaignCols = await pool.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'campaigns' ORDER BY ordinal_position;"
    );
    console.log('campaigns columns:', campaignCols.rows.map(r => r.column_name));

    const campaigns = await pool.query('SELECT * FROM public.campaigns LIMIT 5;');
    console.log('campaigns count:', campaigns.rows.length);
    console.log('campaigns rows:', campaigns.rows);

    const callCols = await pool.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'call_records' ORDER BY ordinal_position;"
    );
    console.log('call_records columns:', callCols.rows.map(r => r.column_name));

    const calls = await pool.query('SELECT * FROM public.call_records LIMIT 5;');
    console.log('call_records count:', calls.rows.length);

  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}

main();
