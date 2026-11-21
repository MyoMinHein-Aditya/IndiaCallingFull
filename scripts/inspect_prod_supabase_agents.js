const fs = require('fs');
const { Pool } = require('pg');

async function run() {
  const envContent = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false },
  });

  console.log('--- PRODUCTION SUPABASE AGENTS ---');
  const res = await pool.query(`
    SELECT id, name, organization_id, bolna_agent_id, transfer_enabled, transfer_destination, transfer_destination_type, transfer_sync_status, prompt_canvas, raw_prompt
    FROM public.agents;
  `);
  console.log('Count:', res.rows.length);
  res.rows.forEach(r => {
    console.log(`Agent: ${r.name} (${r.id})`);
    console.log(`  Org: ${r.organization_id}`);
    console.log(`  Bolna ID: ${r.bolna_agent_id}`);
    console.log(`  Transfer Enabled: ${r.transfer_enabled}`);
    console.log(`  Transfer Dest: ${r.transfer_destination} (${r.transfer_destination_type})`);
    console.log(`  Transfer Sync Status: ${r.transfer_sync_status}`);
  });
  await pool.end();
}
run().catch(console.error);
