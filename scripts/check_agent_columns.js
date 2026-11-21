const fs = require('fs');
const { Pool } = require('pg');

async function main() {
  const envContent = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false },
  });

  const sample = await pool.query("SELECT id, name, organization_id, prompt_canvas, raw_prompt, outbound_welcome_message, bolna_agent_id FROM public.agents LIMIT 5");
  console.log('sample agents:');
  for (const a of sample.rows) {
    console.log({
      id: a.id,
      name: a.name,
      org: a.organization_id,
      bolna_id: a.bolna_agent_id,
      prompt_length: (a.prompt_canvas || a.raw_prompt || '').length,
      outbound_msg: a.outbound_welcome_message
    });
  }

  await pool.end();
}
main().catch(console.error);
