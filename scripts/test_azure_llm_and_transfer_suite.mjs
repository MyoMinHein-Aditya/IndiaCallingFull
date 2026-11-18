/**
 * India Calling — Azure OpenAI LLM, Fixed Engine, Call Transfer, Execution Ingestion & Billing Verification Suite
 */

import dns from 'node:dns';
import fs from 'node:fs';
import pg from 'pg';

dns.setDefaultResultOrder?.('ipv4first');

// Load environment from .env.local
try {
  const envContent = fs.readFileSync('.env.local', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
} catch {}

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/indiacalling_v2',
});

let totalTests = 0;
let passedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  ✓ PASS: ${message}`);
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runSuite() {
  console.log('\n================================================================================');
  console.log('INDIA CALLING: AZURE LLM, FIXED ENGINE, TRANSFER, INGESTION & BILLING TEST SUITE');
  console.log('================================================================================\n');

  // Test 1: LLM Registry Assertions
  console.log('1. Central Azure OpenAI Registry Verification:');
  const {
    FIXED_LLM_PROVIDER,
    FIXED_LLM_FAMILY,
    getFixedLlmDeployment,
    getAzureOpenAiConfig,
    isApprovedLlmProvider,
    isApprovedLlmModel,
    validateLlmParameters,
  } = await import('../src/lib/services/llmRegistry.ts');

  assert(FIXED_LLM_PROVIDER === 'azure', 'Fixed LLM Provider must be "azure"');
  assert(FIXED_LLM_FAMILY === 'openai', 'Fixed LLM Family must be "openai"');
  assert(getFixedLlmDeployment() === 'gpt-4.1-mini', 'Fixed LLM Deployment must be "gpt-4.1-mini"');
  assert(isApprovedLlmProvider('azure') === true, 'isApprovedLlmProvider("azure") is true');
  assert(isApprovedLlmProvider('groq') === false, 'isApprovedLlmProvider("groq") is false');
  assert(isApprovedLlmProvider('together') === false, 'isApprovedLlmProvider("together") is false');
  assert(isApprovedLlmModel('gpt-4.1-mini') === true, 'isApprovedLlmModel("gpt-4.1-mini") is true');
  assert(isApprovedLlmModel('llama-3.3-70b-versatile') === false, 'isApprovedLlmModel("llama-3.3-70b-versatile") is false');
  assert(isApprovedLlmModel('gpt-4o') === false, 'isApprovedLlmModel("gpt-4o") is false');

  const clamped = validateLlmParameters({ temperature: 1.5, maxTokens: 9999 });
  assert(clamped.temperature === 1.0, 'Temperature clamped to 1.0 maximum');
  assert(clamped.maxTokens === 4000, 'Max tokens clamped to 4000 maximum');

  // Test 2: Voice Registry (Four Approved Voices)
  console.log('\n2. Fixed Four ElevenLabs Voices Verification:');
  const {
    FIXED_TTS_PROVIDER,
    FIXED_TTS_MODEL,
    APPROVED_ELEVENLABS_VOICES,
    isApprovedVoice,
    resolveApprovedVoice,
  } = await import('../src/lib/services/voiceRegistry.ts');

  assert(FIXED_TTS_PROVIDER === 'elevenlabs', 'Fixed TTS Provider is "elevenlabs"');
  assert(FIXED_TTS_MODEL === 'eleven_multilingual_v2', 'Fixed TTS Model is "eleven_multilingual_v2"');
  assert(APPROVED_ELEVENLABS_VOICES.zara.id === 'OtEfb2LVzIE45wdYe54M', 'Zara voice ID matches');
  assert(APPROVED_ELEVENLABS_VOICES.tia_mirza.id === 'OUBnvvuqEKdDWtapoJFn', 'Tia Mirza voice ID matches');
  assert(APPROVED_ELEVENLABS_VOICES.hemang.id === 'alWugLlPyj1LlYQixkjj', 'Hemang voice ID matches');
  assert(APPROVED_ELEVENLABS_VOICES.vivek.id === 'LyvXbKHwQHraFuT7Rz7K', 'Vivek voice ID matches');
  assert(isApprovedVoice('zara') === true, 'isApprovedVoice("zara") is true');
  assert(isApprovedVoice('random_unapproved') === false, 'isApprovedVoice("random_unapproved") is false');

  // Test 3: Bolna Agent Payload Parity & Transfer Tool Generation
  console.log('\n3. Bolna Service Configuration Parity & Transfer Tool Generation:');
  const { bolnaService, buildBolnaAgentPayload } = await import('../src/lib/services/bolnaService.ts');

  const testConfigWithValidTransfer = {
    canonicalConfig: {
      tools: {
        transferToHuman: true,
        transferNumber: '+919876543210',
        transferPrompt: 'Main aapki call sales manager se connect kar rahi hoon.',
      },
    },
  };

  const payloadWithTransfer = buildBolnaAgentPayload({
    name: 'Test Monica Agent',
    rawPrompt: 'You are Monica from Alaska City.',
    agentMode: 'OUTBOUND',
    primaryLanguage: 'hi-IN',
    voiceId: 'OtEfb2LVzIE45wdYe54M',
    canonicalConfig: testConfigWithValidTransfer.canonicalConfig,
  });

  const configTasks = payloadWithTransfer.agent_config?.tasks || payloadWithTransfer.tasks;
  const llmConfig = configTasks[0].tools_config.llm_agent.llm_config;
  assert(llmConfig.provider === 'azure', 'Bolna payload llm_config.provider is "azure"');
  assert(llmConfig.model === 'gpt-4.1-mini', 'Bolna payload llm_config.model is "gpt-4.1-mini"');
  assert(llmConfig.family === 'openai', 'Bolna payload llm_config.family is "openai"');

  const tools = configTasks[0].tools_config.llm_agent.tools;
  const transferTool = tools.find((t) => t.name === 'transfer_call');
  assert(Boolean(transferTool), 'Transfer call tool is injected when transferToHuman is true and E.164 number is valid');
  assert(transferTool.parameters.properties.transfer_number.default === '+919876543210', 'transfer_number.default contains the destination number');
  assert(transferTool.description.includes('Main aapki call'), 'transfer_call description contains transfer prompt dialogue');

  // Verify that an invalid transfer number does NOT inject the tool
  const payloadWithInvalidTransfer = buildBolnaAgentPayload({
    name: 'Test Invalid Transfer',
    rawPrompt: 'Test prompt',
    agentMode: 'OUTBOUND',
    primaryLanguage: 'hi-IN',
    voiceId: 'OtEfb2LVzIE45wdYe54M',
    canonicalConfig: {
      tools: {
        transferToHuman: true,
        transferNumber: '09876543210', // Not E.164 (lacks +)
      },
    },
  });
  const invalidTasks = payloadWithInvalidTransfer.agent_config?.tasks || payloadWithInvalidTransfer.tasks;
  const toolsNoTransfer = invalidTasks[0].tools_config.llm_agent.tools || [];
  assert(!toolsNoTransfer.some((t) => t.name === 'transfer_call'), 'Transfer tool is omitted when phone number is NOT valid E.164');

  // Test 4: Call Execution Ingestion & Reconciliation Service
  console.log('\n4. Call Execution Ingestion & Structured Turn Persistence:');
  const { callSyncService } = await import('../src/lib/services/callSyncService.ts');

  // Check existing call in database or create test fixture
  const existingAgentRes = await pool.query(`SELECT id, organization_id FROM public.agents LIMIT 1;`);
  let orgId, agentId;
  if (existingAgentRes.rowCount > 0) {
    orgId = existingAgentRes.rows[0].organization_id;
    agentId = existingAgentRes.rows[0].id;
  } else {
    const orgRes = await pool.query(`SELECT id FROM public.organizations LIMIT 1;`);
    orgId = orgRes.rows[0].id;
    const newAg = await pool.query(
      `INSERT INTO public.agents (organization_id, name, raw_prompt) VALUES ($1, 'Test Monica Agent', 'Prompt') RETURNING id;`,
      [orgId]
    );
    agentId = newAg.rows[0].id;
  }
  const testCallId = `test_ingest_${Date.now()}`;
  const testExecId = `bolna_exec_${Date.now()}`;

  await pool.query(
    `INSERT INTO public.call_records (
       id, organization_id, bolna_execution_id, direction, call_type, status,
       sync_status, recipient_phone, caller_phone, start_time, dispatch_accepted_at, rate_per_minute
     ) VALUES ($1, $2, $3, 'OUTBOUND', 'TEST', 'INITIATED', 'PENDING', '+919146922610', '+91-INDIACALLING', NOW(), NOW(), 3.50);`,
    [testCallId, orgId, testExecId]
  );

  const mockBolnaPayload = {
    status: 'completed',
    conversation_duration: 130, // 2 min 10 sec
    total_cost: 2.15,
    transcript: 'assistant: Namaste, main Monica bol rahi hoon.\nuser: Haan ji, plot ka kya rate hai?\nassistant: Sir, Alaska City mein rate ₹35 se ₹45 lakh ke beech hai.\nuser: Theek hai, site visit plan karte hain.\n',
    summary: 'Customer enquired about plot pricing in Alaska City and agreed to plan a weekend site visit.',
    telephony_data: {
      duration: 130,
      recording_url: 'https://api.bolna.ai/recordings/call/test_rec_123.wav',
      hangup_reason: 'customer_completed_call',
    },
    extracted_data: {
      budget: '₹35-45 Lakh',
      intent: 'Site Visit',
      customer_name: 'Rahul Verma',
    },
    termination_reason: 'normal_clearing',
  };

  const syncResult = await callSyncService.syncExecution(testExecId, mockBolnaPayload, { organizationId: orgId });
  assert(syncResult.success === true, 'syncExecution returns success = true');
  assert(syncResult.status === 'COMPLETED', 'Call normalized status is COMPLETED');
  assert(syncResult.syncStatus === 'SYNCED', 'Call syncStatus is SYNCED');

  // Verify in PostgreSQL database
  const dbCall = await pool.query(`SELECT * FROM public.call_records WHERE id = $1;`, [testCallId]);
  const row = dbCall.rows[0];
  assert(row.sync_status === 'SYNCED', 'DB sync_status is updated to SYNCED');
  assert(row.recording_url === 'https://api.bolna.ai/recordings/call/test_rec_123.wav', 'DB recording_url populated');
  assert(row.summary.includes('Alaska City'), 'DB summary populated');
  assert(row.transcript_text.includes('Namaste, main Monica'), 'DB transcript_text populated');
  assert(Array.isArray(row.transcript_json) && row.transcript_json.length === 4, 'DB transcript_json contains 4 parsed turns');
  assert(row.transcript_json[0].role === 'assistant', 'Turn 1 is assistant');
  assert(row.transcript_json[1].role === 'user', 'Turn 2 is user');
  assert(row.duration_seconds === 130, 'DB duration_seconds is 130');
  assert(row.termination_reason === 'normal_clearing', 'DB termination_reason populated');

  // Test 5: Billing & Pricing Engine Decoupled Verification
  console.log('\n5. Decoupled Billing Calculation & 1-Minute Ceiling Settlement:');
  const { billingService } = await import('../src/lib/billing/billingService.ts');

  // Verify 8s failure after accepted dispatch -> 1 min ceiling -> 350 paise
  const billRes8s = await billingService.finalizeCallBilling({
    callRecordId: testCallId,
    executionId: `exec_8s_${Date.now()}`,
    organizationId: orgId,
    terminalStatus: 'FAILED',
    terminalTimestamp: new Date(Date.now() + 8000), // 8 sec after start
    bolnaDurationSeconds: 8,
    actualProviderCost: 0.50,
  });
  assert(billRes8s.billableMinutes === 1, '8s duration calculates 1 billable minute (CEIL ceiling)');
  assert(billRes8s.amountPaise === 350, '8s duration calculates ₹3.50 (350 paise)');

  // Verify 130s call -> 3 min -> 1050 paise
  const billRes130s = await billingService.finalizeCallBilling({
    callRecordId: testCallId,
    executionId: `exec_130s_${Date.now()}`,
    organizationId: orgId,
    terminalStatus: 'COMPLETED',
    terminalTimestamp: new Date(Date.now() + 130000),
    bolnaDurationSeconds: 130,
    actualProviderCost: 2.10,
  });
  assert(billRes130s.billableMinutes === 3, '130s duration calculates 3 billable minutes');
  assert(billRes130s.amountPaise === 1050, '130s duration calculates ₹10.50 (1050 paise)');

  // Verify provider rejected dispatch -> 0s -> ₹0.00
  const billResRejected = await billingService.finalizeCallBilling({
    callRecordId: testCallId,
    executionId: `exec_rej_${Date.now()}`,
    organizationId: orgId,
    terminalStatus: 'REJECTED',
    terminalTimestamp: new Date(),
    bolnaDurationSeconds: 0,
    actualProviderCost: 0,
  });
  assert(billResRejected.billableMinutes === 0, 'Rejected dispatch calculates 0 billable minutes');
  assert(billResRejected.amountPaise === 0, 'Rejected dispatch calculates ₹0.00 (0 paise)');

  // Test 6: AI Manager Tool Suite
  console.log('\n6. AI Manager Groq Tool Registry & Operations Verification:');
  const { aiToolsService } = await import('../src/lib/services/aiToolsService.ts');

  // 6a: get_available_voices
  const voicesRes = await aiToolsService.executeTool('get_available_voices', {}, { organizationId: orgId, userId: 'test_user' });
  assert(voicesRes.success === true, 'get_available_voices succeeds');
  assert(voicesRes.data.voices.length === 4, 'get_available_voices returns exactly 4 voices');
  assert(voicesRes.data.voices.map(v => v.displayName).includes('Zara'), 'Zara included');
  assert(voicesRes.data.voices.map(v => v.displayName).includes('Tia Mirza'), 'Tia Mirza included');
  assert(voicesRes.data.voices.map(v => v.displayName).includes('Hemang'), 'Hemang included');
  assert(voicesRes.data.voices.map(v => v.displayName).includes('Vivek'), 'Vivek included');

  // 6b: configure_agent_voice
  const voiceUpdateRes = await aiToolsService.executeTool('configure_agent_voice', {
    agentId,
    voiceName: 'Tia Mirza',
  }, { organizationId: orgId, userId: 'test_user' });
  assert(voiceUpdateRes.success === true, 'configure_agent_voice with "Tia Mirza" succeeds');
  assert(voiceUpdateRes.data.voiceId === 'OUBnvvuqEKdDWtapoJFn', 'Tia Mirza voice ID correctly assigned');

  // 6c: configure_agent_transfer with E.164 validation
  const transferInvalid = await aiToolsService.executeTool('configure_agent_transfer', {
    agentId,
    destinationNumber: '9876543210', // Missing +
  }, { organizationId: orgId, userId: 'test_user' });
  assert(transferInvalid.success === false, 'configure_agent_transfer rejects non-E.164 number');

  const transferValid = await aiToolsService.executeTool('configure_agent_transfer', {
    agentId,
    destinationNumber: '+919876543210',
    transferPrompt: 'Main aapki call sales manager se connect kar rahi hoon.',
    enabled: true,
  }, { organizationId: orgId, userId: 'test_user' });
  assert(transferValid.success === true, 'configure_agent_transfer accepts valid E.164 number');
  assert(transferValid.data.destinationNumber === '+919876543210', 'Destination number recorded');

  // 6d: update_agent_prompt previewOnly
  const promptPreview = await aiToolsService.executeTool('update_agent_prompt', {
    agentId,
    prompt: 'You are Monica, calling from Alaska City in Indore.',
    previewOnly: true,
  }, { organizationId: orgId, userId: 'test_user' });
  assert(promptPreview.success === true, 'update_agent_prompt previewOnly succeeds');
  assert(promptPreview.data.previewOnly === true, 'previewOnly flag returned');

  // 6e: analyze_call
  const callAnalysis = await aiToolsService.executeTool('analyze_call', {
    callId: testCallId,
  }, { organizationId: orgId, userId: 'test_user' });
  assert(callAnalysis.success === true, 'analyze_call succeeds');
  assert(callAnalysis.data.callId === testCallId, 'Analyzed call ID matches');
  assert(callAnalysis.data.hasTranscript === true, 'Call has transcript = true');

  // Cleanup test call
  await pool.query(`DELETE FROM public.billing_ledger WHERE call_id = $1;`, [testCallId]);
  await pool.query(`DELETE FROM public.call_records WHERE id = $1;`, [testCallId]);

  console.log('\n================================================================================');
  console.log(`ALL TESTS PASSED: ${passedTests} / ${totalTests} assertions verified!`);
  console.log('================================================================================\n');

  await pool.end();
  process.exit(0);
}

runSuite().catch((err) => {
  console.error('\nSuite encountered failure:', err);
  pool.end();
  process.exit(1);
});
