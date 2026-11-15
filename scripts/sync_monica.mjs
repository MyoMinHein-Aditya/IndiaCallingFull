import { db } from '../src/lib/db/db.ts';
import { bolnaService } from '../src/lib/services/bolnaService.ts';

async function syncMonica() {
  const agentRes = await db.query('SELECT * FROM public.agents WHERE id = $1', ['agent_1794550833065_6uaq3']);
  const agent = agentRes.rows[0];
  const orgRes = await db.query('SELECT * FROM public.organizations WHERE id = $1', [agent.organization_id]);
  const org = orgRes.rows[0];

  console.log('Syncing Monica...');
  const res = await bolnaService.syncAgent(
    {
      bolnaAgentId: agent.bolna_agent_id,
      name: agent.name,
      agentMode: agent.agent_mode,
      objective: agent.objective,
      promptCanvas: agent.prompt_canvas,
      primaryLanguage: agent.primary_language,
      voiceProvider: agent.voice_provider,
      voiceId: agent.voice_id,
      llmProvider: agent.llm_provider,
      llmModel: agent.llm_model,
      canonicalConfig: agent.canonical_config,
    },
    {
      id: org.id,
      name: org.name,
      displayName: org.display_name,
      industry: org.industry,
    }
  );

  console.log('Sync result:', res);

  if (res.success && res.bolnaAgentId) {
    await db.query(`
      UPDATE public.agents 
      SET bolna_agent_id = $1, sync_status = 'SYNCED', sync_error = NULL, last_synced_at = NOW()
      WHERE id = $2
    `, [res.bolnaAgentId, agent.id]);
    console.log('Database updated with new verified external ID:', res.bolnaAgentId);
  }
}

syncMonica().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
