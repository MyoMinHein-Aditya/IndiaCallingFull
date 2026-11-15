import { db } from '../src/lib/db/db.ts';

async function listAll() {
  const org = await db.query(`SELECT * FROM public.organizations WHERE id = 'org_1794513153100_wni8a2'`);
  console.log('NexuxStudio org:', org.rows);

  const agents = await db.query(`SELECT id, name, bolna_agent_id, organization_id FROM public.agents WHERE organization_id = 'org_1794513153100_wni8a2'`);
  console.log('NexuxStudio agents:', agents.rows);

  const allAgents = await db.query(`SELECT id, name, bolna_agent_id, organization_id FROM public.agents`);
  console.log('All agents:', allAgents.rows);
}

listAll().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
