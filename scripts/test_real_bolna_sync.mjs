import { bolnaService } from '../src/lib/services/bolnaService.ts';
import { query } from '../src/lib/db/db.ts';

async function runIntegrationTest() {
  console.log('=====================================================');
  console.log('REAL BOLNA AGENT SYNCHRONIZATION INTEGRATION TEST');
  console.log('=====================================================');

  // Verify Bolna credentials loaded
  console.log('1. Checking Bolna Service isLive status:');
  console.log('   bolnaService.isLive =', bolnaService.isLive);
  console.log('   Masked Key =', bolnaService.getMaskedApiKey());

  if (!bolnaService.isLive) {
    throw new Error('FAILED: Bolna service is not live. Check API Key loading.');
  }

  // 1. Get test organization from DB
  const orgRes = await query('SELECT id, name, display_name, industry FROM public.organizations LIMIT 1');
  if (orgRes.rowCount === 0) {
    throw new Error('FAILED: No organization found in DB.');
  }
  const org = orgRes.rows[0];
  console.log(`2. Target Organization: "${org.display_name || org.name}" (ID: ${org.id})`);

  // 2. Define a clean new Agent
  const testAgentName = `IC Real Sync Test Agent ${Date.now()}`;
  const initialWelcome = 'Namaste ji! Main India Calling se bol rahi hoon. Kya aap Real Estate plots me interested hain?';
  const initialPrompt = 'You are a professional real estate sales assistant in India. Speak fluent, natural Hindi.';

  console.log(`\n3. Synchronizing NEW Agent to Bolna Cloud...`);
  const syncCreateRes = await bolnaService.syncAgent(
    {
      name: testAgentName,
      description: 'Integration test agent for Bolna Cloud synchronization',
      agentMode: 'OUTBOUND',
      primaryLanguage: 'hi-IN',
      voiceProvider: 'elevenlabs',
      voiceId: 'swara', // Maps to 'Zara - Soft, Professional and Gentle'
      llmProvider: 'openai',
      llmModel: 'gpt-4o-mini',
      welcomeMessage: initialWelcome,
      systemPrompt: initialPrompt,
      maxTokens: 150,
      temperature: 0.2,
      maxDuration: 600,
      silenceTimeout: 10,
    },
    org
  );

  console.log('   Sync Create Result:');
  console.log('   - success:', syncCreateRes.success);
  console.log('   - synced:', syncCreateRes.synced);
  console.log('   - syncStatus:', syncCreateRes.syncStatus);
  console.log('   - bolnaAgentId:', syncCreateRes.bolnaAgentId);
  console.log('   - message:', syncCreateRes.message);
  if (syncCreateRes.error) {
    console.error('   - error:', syncCreateRes.error);
    throw new Error('Sync create failed: ' + syncCreateRes.error);
  }

  const bolnaAgentId = syncCreateRes.bolnaAgentId;
  if (!bolnaAgentId || bolnaAgentId.startsWith('local-')) {
    throw new Error('FAILED: Expected real external UUID from Bolna, got: ' + bolnaAgentId);
  }

  // 4. Save agent locally in database with the real Bolna Agent ID
  const localAgentId = `agent_test_${Date.now()}`;
  console.log(`\n4. Persisting agent locally in DB (Local ID: ${localAgentId})...`);
  await query(
    `INSERT INTO public.agents (
      id, organization_id, name, bolna_agent_id, sync_status, sync_error, last_synced_at, primary_language, voice_provider, voice_id, llm_provider, llm_model
    ) VALUES ($1, $2, $3, $4, 'SYNCED', NULL, NOW(), 'hi-IN', 'elevenlabs', 'swara', 'openai', 'gpt-4o-mini')`,
    [localAgentId, org.id, testAgentName, bolnaAgentId]
  );
  console.log('   Saved locally. Querying DB to verify:');
  const verifyLocal = await query('SELECT id, name, bolna_agent_id, sync_status FROM public.agents WHERE id = $1', [localAgentId]);
  console.log('   DB record:', JSON.stringify(verifyLocal.rows[0]));

  // 5. Fetch remotely from Bolna (GET /v2/agent/{agent_id})
  console.log(`\n5. Fetching agent directly from Bolna Cloud (GET /v2/agent/${bolnaAgentId})...`);
  const remoteFetch = await bolnaService.getAgentFromBolna(bolnaAgentId);
  console.log('   Fetch success:', remoteFetch.success);
  console.log('   Remote agent name:', remoteFetch.agent?.agent_name);
  console.log('   Remote welcome message:', remoteFetch.agent?.agent_welcome_message);
  console.log('   Remote synthesizer voice:', remoteFetch.agent?.tasks?.[0]?.tools_config?.synthesizer?.provider_config?.voice);

  if (remoteFetch.agent?.agent_name !== testAgentName) {
    throw new Error(`Name mismatch! Expected "${testAgentName}", got "${remoteFetch.agent?.agent_name}"`);
  }

  // 6. Update agent configuration
  const updatedWelcome = 'Namaste ji! Yeh updated welcome message hai India Calling synchronization test ke liye.';
  console.log(`\n6. Updating agent configuration on Bolna Cloud...`);
  const syncUpdateRes = await bolnaService.syncAgent(
    {
      bolnaAgentId: bolnaAgentId,
      name: testAgentName,
      description: 'Updated integration test agent',
      agentMode: 'OUTBOUND',
      primaryLanguage: 'hi-IN',
      voiceProvider: 'elevenlabs',
      voiceId: 'swara',
      llmProvider: 'openai',
      llmModel: 'gpt-4o-mini',
      welcomeMessage: updatedWelcome,
      systemPrompt: initialPrompt + ' Always be extremely polite and helpful.',
    },
    org
  );

  console.log('   Sync Update Result:');
  console.log('   - success:', syncUpdateRes.success);
  console.log('   - synced:', syncUpdateRes.synced);
  console.log('   - bolnaAgentId:', syncUpdateRes.bolnaAgentId);
  console.log('   - syncStatus:', syncUpdateRes.syncStatus);

  if (syncUpdateRes.bolnaAgentId !== bolnaAgentId) {
    throw new Error(`Duplicate Agent Created! Expected ID ${bolnaAgentId}, got ${syncUpdateRes.bolnaAgentId}`);
  }

  // 7. Verify update directly on Bolna
  console.log(`\n7. Verifying updated configuration on Bolna Cloud...`);
  const verifyRemoteUpdate = await bolnaService.getAgentFromBolna(bolnaAgentId);
  console.log('   Updated welcome message on Bolna:', verifyRemoteUpdate.agent?.agent_welcome_message);
  if (verifyRemoteUpdate.agent?.agent_welcome_message !== updatedWelcome) {
    throw new Error('Updated welcome message did not match on Bolna!');
  }

  // 8. Confirm repeated sync does NOT create duplicates
  console.log(`\n8. Testing Repeated Sync idempotency (should never create duplicates)...`);
  const repeatSync = await bolnaService.syncAgent(
    {
      bolnaAgentId: bolnaAgentId,
      name: testAgentName,
      welcomeMessage: updatedWelcome,
    },
    org
  );
  console.log('   Repeated Sync ID:', repeatSync.bolnaAgentId);
  if (repeatSync.bolnaAgentId !== bolnaAgentId) {
    throw new Error('Idempotency failure: Repeated sync returned different agent ID!');
  }

  // 9. Clean up test agent
  console.log(`\n9. Cleaning up test agent from Bolna Cloud and local DB...`);
  await bolnaService.deleteAgentFromBolna(bolnaAgentId);
  await query('DELETE FROM public.agents WHERE id = $1', [localAgentId]);
  console.log('   Cleanup completed.');

  console.log('\n=====================================================');
  console.log('ALL INTEGRATION TEST STEPS PASSED SUCCESSFULLY!');
  console.log('=====================================================');
}

runIntegrationTest()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\nTEST FAILED WITH ERROR:', err);
    process.exit(1);
  });
