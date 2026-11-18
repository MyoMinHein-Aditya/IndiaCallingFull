import { query } from '../src/lib/db/db.ts';

async function checkAgents() {
  const res = await query(`
    SELECT id, name, bolna_agent_id, sync_status, sync_error, last_synced_at, voice_id, voice_provider
    FROM public.agents
    ORDER BY created_at DESC;
  `);

  console.log('Total local agents:', res.rows.length);
  for (const row of res.rows) {
    console.log(`[${row.id}] "${row.name}" | Bolna ID: ${row.bolna_agent_id} | Status: ${row.sync_status} | Error: ${row.sync_error}`);
  }
}

checkAgents().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
