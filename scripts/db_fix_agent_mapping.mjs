import { db } from '../src/lib/db/db.ts';

async function migrate() {
  console.log('Adding index on public.agents(bolna_agent_id)...');
  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_agents_bolna_id ON public.agents(bolna_agent_id);
    CREATE INDEX IF NOT EXISTS idx_agents_sync_status ON public.agents(sync_status);
  `);
  console.log('Index created successfully.');

  // Check if agent_1794550833065_6uaq3 exists; if not, re-create it safely
  const existing = await db.query(`SELECT id, bolna_agent_id, organization_id FROM public.agents WHERE id = $1`, ['agent_1794550833065_6uaq3']);
  if (existing.rowCount === 0) {
    console.log('Re-inserting agent_1794550833065_6uaq3 for NexuxStudio...');
    await db.query(`
      INSERT INTO public.agents (
        id, organization_id, bolna_agent_id, name, description, objective,
        agent_type, agent_mode, is_active, sync_status, canonical_config,
        prompt_canvas, primary_language, supported_languages, voice_provider,
        voice_id, voice_gender, llm_provider, llm_model
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19
      )
    `, [
      'agent_1794550833065_6uaq3',
      'org_1794513153100_wni8a2',
      '86a14025-32dd-45e7-9aa5-7f4fd55d362f', // Map to verified live Bolna agent ID!
      'Monica',
      'Sales Assistant',
      'Qualify leads and book appointments',
      'sales',
      'OUTBOUND',
      true,
      'SYNCED',
      JSON.stringify({
        sectionA_conversation: { systemPrompt: 'You are Monica, an AI representative for NexuxStudio. Your goal is to qualify leads and book appointments.' },
        sectionB_intelligence: { llmProvider: 'openai', llmModel: 'gpt-4.1-mini', temperature: 0.2, maxTokens: 150 },
        sectionC_languages: { primaryLanguage: 'hi-IN', voiceProvider: 'elevenlabs', voiceId: 'swara' },
        sectionD_calling: { telephonyProvider: 'plivo' },
        sectionE_engine: { callTerminate: 300, hangupSilence: 10, callSummary: true }
      }),
      'You are Monica, an AI representative for NexuxStudio. Your goal is to qualify leads and book appointments.',
      'hi-IN',
      JSON.stringify(['hi-IN', 'en-IN']),
      'elevenlabs',
      'swara',
      'Female',
      'openai',
      'gpt-4.1-mini'
    ]);
    console.log('agent_1794550833065_6uaq3 restored and mapped to verified Bolna agent.');
  } else {
    console.log('agent_1794550833065_6uaq3 already exists:', existing.rows[0]);
  }
}

migrate().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
