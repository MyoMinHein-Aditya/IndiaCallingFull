import { db } from '../src/lib/db/db.ts';
import { bolnaService } from '../src/lib/services/bolnaService.ts';

async function main() {
  console.log('Bolna Service Status:');
  console.log('Base URL:', bolnaService.baseUrl);
  console.log('Is Live:', bolnaService.isLive);
  console.log('API Key configured:', !!bolnaService.apiKey, bolnaService.apiKey?.slice(0, 8) + '...');

  const res = await db.query(`SELECT id, name, bolna_agent_id, sync_status, organization_id, created_at FROM public.agents ORDER BY created_at DESC LIMIT 10`);
  console.log('\nRecent agents in DB:');
  console.table(res.rows);

  const targetAgent = await db.query(`SELECT * FROM public.agents WHERE id = $1`, ['agent_1794550833065_6uaq3']);
  console.log('\nTarget Agent agent_1794550833065_6uaq3:');
  if (targetAgent.rows.length === 0) {
    console.log('Not found in DB!');
  } else {
    console.log(JSON.stringify(targetAgent.rows[0], null, 2));
  }
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
