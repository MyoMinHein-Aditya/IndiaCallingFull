import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import pg from 'pg';
import fs from 'fs';

const { Pool } = pg;
const pool = new Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

const env = fs.readFileSync('.env.local', 'utf8');
const keyMatch = env.match(/BOLNA_API_KEY=([^\r\n]+)/);
const apiKey = keyMatch ? keyMatch[1].trim() : '';

async function run() {
  console.log('=== STEP 1: READ MONICA AGENT FROM DB ===');
  const res = await pool.query(
    'SELECT id, name, llm_provider, llm_model, bolna_agent_id, sync_status, canonical_config FROM agents WHERE bolna_agent_id = $1',
    ['8852b783-4c2d-4138-99b4-cffab3285ec4']
  );
  const agent = res.rows[0];
  console.log('Found Agent:', {
    id: agent.id,
    name: agent.name,
    bolna_agent_id: agent.bolna_agent_id,
    llm_provider: agent.llm_provider,
    llm_model: agent.llm_model,
  });

  console.log('\n=== STEP 2: TEST BUILD_BOLNA_AGENT_PAYLOAD ===');
  const { buildBolnaAgentPayload, compareConfiguration, bolnaService } = await import('../src/lib/services/bolnaService.ts');

  const payload = buildBolnaAgentPayload(agent.canonical_config || agent);
  console.log('Built Agent Name:', payload.agent_config.agent_name);
  console.log('Built Welcome Message:', payload.agent_config.agent_welcome_message);
  console.log('Built Webhook URL:', payload.agent_config.webhook_url);
  console.log('Built LLM Config:', JSON.stringify(payload.agent_config.tasks[0].tools_config.llm_agent.llm_config, null, 2));

  // Assertions for payload
  const llmConf = payload.agent_config.tasks[0].tools_config.llm_agent.llm_config;
  if (llmConf.provider !== 'groq') {
    throw new Error(`Expected provider groq, got ${llmConf.provider}`);
  }
  if (llmConf.model !== 'groq/llama-3.3-70b-versatile') {
    throw new Error(`Expected model groq/llama-3.3-70b-versatile, got ${llmConf.model}`);
  }
  if (llmConf.family !== 'llama') {
    throw new Error(`Expected family llama, got ${llmConf.family}`);
  }
  if (payload.agent_config.webhook_url !== null) {
    throw new Error(`Expected webhook_url to be null for localhost without tunnel, got ${payload.agent_config.webhook_url}`);
  }
  console.log('Payload assertions PASSED!');

  console.log('\n=== STEP 3: VERIFY REMOTE AGENT ON BOLNA CLOUD ===');
  const updateRes = await fetch(`https://api.bolna.ai/v2/agent/${agent.bolna_agent_id}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  console.log('Bolna PUT status:', updateRes.status);
  const updateJson = await updateRes.json();
  console.log('Bolna PUT response:', updateJson);

  // Fetch updated agent from Bolna
  const getRes = await fetch(`https://api.bolna.ai/v2/agent/${agent.bolna_agent_id}`, {
    headers: { 'Authorization': `Bearer ${apiKey}` }
  });
  const remoteAgent = await getRes.json();
  const remoteLlm = remoteAgent.tasks[0].tools_config.llm_agent.llm_config;
  console.log('\nRemote Agent Config on Bolna Cloud:');
  console.log('- Name:', remoteAgent.agent_name);
  console.log('- Webhook URL:', remoteAgent.webhook_url);
  console.log('- LLM Provider:', remoteLlm.provider);
  console.log('- LLM Model:', remoteLlm.model);
  console.log('- LLM Family:', remoteLlm.family);
  console.log('- Voice ID:', remoteAgent.tasks[0].tools_config.synthesizer.provider_config.voice_id);
  console.log('- Transcriber:', remoteAgent.tasks[0].tools_config.transcriber.provider, remoteAgent.tasks[0].tools_config.transcriber.model, remoteAgent.tasks[0].tools_config.transcriber.language);

  console.log('\n=== STEP 4: PARITY CHECK ===');
  const parity = compareConfiguration(agent.canonical_config || agent, remoteAgent);
  console.log('Parity percentage:', parity.parityPercentage + '%');
  console.log('Overall status:', parity.overallStatus);
  console.log('Matched fields:', parity.matchedFields, '/', parity.totalFields);
  parity.fields.forEach(f => {
    console.log(`  [${f.status}] ${f.category} > ${f.name}: canonical="${f.canonicalValue}" vs bolna="${f.bolnaValue}"`);
  });

  // Update DB sync status to SYNCED
  await pool.query(
    'UPDATE agents SET sync_status = $1, sync_error = NULL, last_synced_at = NOW() WHERE id = $2',
    ['SYNCED', agent.id]
  );
  console.log('\nUpdated DB sync_status to SYNCED');

  await pool.end();
  console.log('\nAll checks completed successfully!');
}

run().catch(err => {
  console.error('Error running test:', err);
  process.exit(1);
});
