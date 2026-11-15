import { db } from '../src/lib/db/db.ts';

async function checkOrg() {
  const agentRes = await db.query(`SELECT * FROM public.agents WHERE id = $1`, ['agent_1794550833065_6uaq3']);
  console.log('Agent:', agentRes.rows[0]);
  const orgs = await db.query(`SELECT id, name FROM public.organizations`);
  console.log('All Orgs:', orgs.rows);
}

checkOrg().then(() => process.exit(0)).catch(console.error);
