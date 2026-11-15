import { db } from '../src/lib/db/db.ts';
import { bolnaService } from '../src/lib/services/bolnaService.ts';

async function verifyMonica() {
  const agentRes = await db.query('SELECT * FROM public.agents WHERE id = $1', ['agent_1794550833065_6uaq3']);
  const agent = agentRes.rows[0];
  console.log('Monica DB agent:', {
    id: agent.id,
    bolna_agent_id: agent.bolna_agent_id,
    sync_status: agent.sync_status
  });

  const bolnaCheck = await bolnaService.getAgentFromBolna(agent.bolna_agent_id);
  console.log('Bolna Cloud Verification:');
  console.log('Success:', bolnaCheck.success);
  console.log('Status code:', bolnaCheck.statusCode);
  if (bolnaCheck.agent) {
    console.log('Agent Name on Bolna:', bolnaCheck.agent.agent_name);
    console.log('Agent ID on Bolna:', bolnaCheck.agent.id);
  }
}

verifyMonica().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
