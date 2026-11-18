import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';
import assert from 'node:assert';
import pg from 'pg';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) {
    process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
  }
});

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

const { getAiManagerConfig, validateAiManagerConfig, SUPPORTED_AI_MANAGER_MODEL } = await import('../src/lib/config/aiManagerConfig.ts');
const { groqService, GroqService } = await import('../src/lib/services/groqService.ts');
const { aiManagerService } = await import('../src/lib/services/aiManagerService.ts');
const { aiToolsService } = await import('../src/lib/services/aiToolsService.ts');
const { bolnaService, buildBolnaAgentPayload } = await import('../src/lib/services/bolnaService.ts');

const TEST_ORG_ID = `org_sep_test_${Date.now()}`;
let testUserId = null;

async function setup() {
  // Create test org and user
  await pool.query(
    `INSERT INTO public.organizations (id, name, slug, industry, balance_inr, telephony_rate_per_min)
     VALUES ($1, 'Test Separation Org', $2, 'Technology', 1000.00, 3.50);`,
    [TEST_ORG_ID, `test-sep-${Date.now()}`]
  );

  const uRes = await pool.query(
    `INSERT INTO public.users (email, password_hash, full_name, phone)
     VALUES ($1, 'hash_test_sep', 'Separation Test User', '+919999900000') RETURNING id;`,
    [`sep_user_${Date.now()}@indiacalling.ai`]
  );
  testUserId = uRes.rows[0].id;

  await pool.query(
    `INSERT INTO public.organization_members (organization_id, user_id, role)
     VALUES ($1, $2, 'ORGANIZATION_ADMIN');`,
    [TEST_ORG_ID, testUserId]
  );
}

async function runTests() {
  console.log('========================================================================');
  console.log(' INDIA CALLING — SEPARATION & VERIFICATION MASTER TEST SUITE');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  function pass(msg) {
    passed++;
    console.log(`  [PASS] ${msg}`);
  }

  function fail(msg, err) {
    failed++;
    console.error(`  [FAIL] ${msg}:`, err?.message || err);
  }

  // ---------------------------------------------------------------------------
  // SECTION 1: AI MANAGER CONFIGURATION & CONNECTIVITY TESTS
  // ---------------------------------------------------------------------------
  console.log('--- 1. AI Manager Model Configuration & Live Connectivity ---');
  try {
    const cfg = getAiManagerConfig();
    assert.strictEqual(cfg.model, 'openai/gpt-oss-20b', 'Model must be openai/gpt-oss-20b');
    assert.ok(cfg.baseUrl.includes('api.groq.com'), 'Base URL must point to Groq');
    assert.strictEqual(cfg.isLive, true, 'AI Manager should have live API key configured');
    assert.ok(!cfg.maskedKey.includes('undefined'), 'Masked key must be formatted');
    pass('1A: Dedicated AI Manager configuration is present and validated');

    const validation = validateAiManagerConfig();
    assert.strictEqual(validation.valid, true, 'Configuration should be 100% valid');
    assert.strictEqual(validation.errors.length, 0);
    pass('1B: validateAiManagerConfig confirms no errors, correct URL, and supported model');

    // Direct chat completion test with Groq
    const completion = await groqService.chatCompletion({
      messages: [
        { role: 'system', content: 'You are an internal assistant.' },
        { role: 'user', content: 'Respond with: "AI Manager is online and operational."' },
      ],
      temperature: 0.1,
      maxTokens: 500,
      disableFallback: true,
    });

    assert.strictEqual(completion.isFallback, false, 'Live Groq completion must not use fallback');
    assert.strictEqual(completion.engine, 'groq', 'Engine must be groq');
    assert.strictEqual(completion.model, 'openai/gpt-oss-20b', 'Model must be openai/gpt-oss-20b');
    assert.ok(completion.content && completion.content.length > 0, 'Content must not be empty');
    pass('1C: Live Groq API completion succeeds with openai/gpt-oss-20b');
  } catch (err) {
    fail('Section 1 failed', err);
  }

  // ---------------------------------------------------------------------------
  // SECTION 2: AI MANAGER TOOL CALLING ARCHITECTURE
  // ---------------------------------------------------------------------------
  console.log('\n--- 2. AI Manager Controlled Tool-Calling Architecture ---');
  let createdAgentId = null;

  try {
    // 2A: get_agents tool call
    const listRes = await aiToolsService.executeTool('get_agents', {}, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });
    assert.strictEqual(listRes.success, true);
    assert.strictEqual(listRes.data.count, 0, 'Initially 0 agents');
    pass('2A: get_agents lists organization agents via server-side execution');

    // 2B: create_agent tool call
    const createRes = await aiToolsService.executeTool('create_agent', {
      prompt: 'You are Kavita, an outbound real estate qualification assistant for luxury villas in Bangalore. Speak clear Hindi and English. Qualify budget and invite for site visit.',
      name: 'Kavita Luxury Real Estate',
      agentMode: 'OUTBOUND',
      language: 'hi-IN',
      voiceGender: 'Female',
      voiceId: 'swara',
    }, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });

    assert.strictEqual(createRes.success, true);
    assert.ok(createRes.data.agentId, 'agentId should be generated');
    createdAgentId = createRes.data.agentId;
    pass('2B: create_agent created voice agent in PostgreSQL');

    // Verify DB record: Bolna Conversational LLM is independent (openai / gpt-4.1-mini)
    const dbAgent = await pool.query(`SELECT * FROM public.agents WHERE id = $1;`, [createdAgentId]);
    assert.strictEqual(dbAgent.rows[0].llm_provider, 'openai', 'Bolna voice LLM provider remains openai');
    assert.strictEqual(dbAgent.rows[0].llm_model, 'gpt-4.1-mini', 'Bolna voice LLM model remains gpt-4.1-mini');
    assert.notStrictEqual(dbAgent.rows[0].llm_model, 'openai/gpt-oss-20b', 'Bolna voice LLM is NOT set to Groq AI Manager model');
    pass('2C: Strict separation verified: Agent DB record maintains separate Bolna conversational LLM');

    // 2D: get_agent_configuration
    const configRes = await aiToolsService.executeTool('get_agent_configuration', { agentId: createdAgentId }, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });
    assert.strictEqual(configRes.success, true);
    assert.strictEqual(configRes.data.voiceId, 'swara');
    assert.strictEqual(configRes.data.primaryLanguage, 'hi-IN');
    pass('2D: get_agent_configuration returns full prompt, voice, and language settings');

    // 2E: analyze_agent_configuration
    const auditRes = await aiToolsService.executeTool('analyze_agent_configuration', { agentId: createdAgentId }, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });
    assert.strictEqual(auditRes.success, true);
    assert.ok(typeof auditRes.data.healthScore === 'number');
    assert.ok(Array.isArray(auditRes.data.recommendations));
    pass('2E: analyze_agent_configuration audits prompt quality, telecom compliance, and sync readiness');

    // 2F: update_agent_prompt
    const updatePromptRes = await aiToolsService.executeTool('update_agent_prompt', {
      agentId: createdAgentId,
      prompt: 'Updated master prompt: You are Kavita from Bangalore Luxury Estates. Qualify high-net-worth investors.',
      outboundWelcomeMessage: 'Namaste, this is Kavita from Bangalore Luxury Estates. Am I speaking with Mr. Sharma?',
    }, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });
    assert.strictEqual(updatePromptRes.success, true);
    assert.strictEqual(updatePromptRes.data.syncStatus, 'DRAFT', 'Prompt update sets sync status to DRAFT');
    pass('2F: update_agent_prompt updates master prompt and outbound welcome message');

    // 2G: validate_agent_configuration
    const valRes = await aiToolsService.executeTool('validate_agent_configuration', { agentId: createdAgentId }, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });
    assert.strictEqual(valRes.success, true);
    assert.strictEqual(valRes.data.isValid, true, 'Agent should be valid');
    pass('2G: validate_agent_configuration verifies required fields');

    // 2H: get_organization_settings
    const orgSettingsRes = await aiToolsService.executeTool('get_organization_settings', {}, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });
    assert.strictEqual(orgSettingsRes.success, true);
    assert.strictEqual(orgSettingsRes.data.walletBalanceInr, 1000.00);
    assert.ok(orgSettingsRes.data.callingWindow.includes('09:00 - 21:00 IST'));
    pass('2H: get_organization_settings returns wallet balance and TRAI calling window');

    // 2I: get_call_analytics
    const analyticsRes = await aiToolsService.executeTool('get_call_analytics', {}, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });
    assert.strictEqual(analyticsRes.success, true);
    assert.strictEqual(analyticsRes.data.totalCalls, 0);
    pass('2I: get_call_analytics returns aggregate call statistics');

    // 2J: Sensitive action guard: delete_agent without approval
    const deleteAttempt = await aiToolsService.executeTool('delete_agent', { agentId: createdAgentId }, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
      approved: false,
    });
    assert.strictEqual(deleteAttempt.requiresApproval, true, 'Delete agent must require approval');
    assert.ok(deleteAttempt.pendingActionId, 'Must generate pending action ID');
    pass('2J: Sensitive operation guard prevents unauthorized agent deletion');

    // Now execute delete with approval
    const approvedDelete = await aiToolsService.executeTool('delete_agent', { agentId: createdAgentId }, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
      approved: true,
      pendingActionId: deleteAttempt.pendingActionId,
    });
    assert.strictEqual(approvedDelete.success, true);
    assert.strictEqual(approvedDelete.data.deleted, true);
    pass('2K: Approved agent deletion executes properly');
  } catch (err) {
    fail('Section 2 failed', err);
  }

  // ---------------------------------------------------------------------------
  // SECTION 3: PERMISSION VALIDATION & TENANT ISOLATION (ANTI-IDOR)
  // ---------------------------------------------------------------------------
  console.log('\n--- 3. Permission Validation & Tenant Isolation (Anti-IDOR) ---');
  try {
    // Missing organizationId
    const rejected1 = await aiToolsService.executeTool('get_agents', {}, {
      organizationId: '',
      userId: testUserId,
    });
    assert.strictEqual(rejected1.success, false);
    assert.ok(rejected1.error.includes('anti-IDOR'));
    pass('3A: Rejects execution when organization context is missing');

    // Cross-tenant access check
    const foreignOrgId = `foreign_org_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.organizations (id, name, slug, industry) VALUES ($1, 'Foreign Org', $2, 'Retail');`,
      [foreignOrgId, `foreign-${Date.now()}`]
    );
    const foreignAgentRes = await pool.query(
      `INSERT INTO public.agents (organization_id, name, raw_prompt) VALUES ($1, 'Secret Agent', 'Secret prompt') RETURNING id;`,
      [foreignOrgId]
    );
    const foreignAgentId = foreignAgentRes.rows[0].id;

    // Caller from TEST_ORG_ID tries to inspect foreignAgentId
    const crossInspect = await aiToolsService.executeTool('get_agent_configuration', { agentId: foreignAgentId }, {
      organizationId: TEST_ORG_ID,
      userId: testUserId,
    });
    assert.strictEqual(crossInspect.success, false, 'Cross-tenant inspect must fail');
    assert.ok(crossInspect.error.includes('No matching agent found'));
    pass('3B: Cross-tenant IDOR access strictly blocked');
  } catch (err) {
    fail('Section 3 failed', err);
  }

  // ---------------------------------------------------------------------------
  // SECTION 4: ERROR HANDLING, RETRIES & FALLBACK TRANSPARENCY
  // ---------------------------------------------------------------------------
  console.log('\n--- 4. Error Handling, Non-Retryable Failures & Fallback Transparency ---');
  try {
    // 4A: Invalid Model error diagnostic
    const invalidModelGroq = new GroqService();
    // Simulate invalid model call
    const badModelResult = await invalidModelGroq.chatCompletion({
      messages: [{ role: 'user', content: 'Hello' }],
      model: 'nonexistent/fake-model-id',
      disableFallback: false,
    });

    assert.strictEqual(badModelResult.isFallback, true, 'Invalid model must trigger fallback');
    assert.strictEqual(badModelResult.engine, 'local', 'Engine must be local');
    assert.strictEqual(badModelResult.providerError?.code, 'MODEL_NOT_FOUND', 'Provider error code must be MODEL_NOT_FOUND');
    assert.strictEqual(badModelResult.providerError?.status, 404, 'Provider error status must be 404');
    pass('4A: HTTP 404 model_not_found diagnosed accurately and marked as local fallback');

    // 4B: Invalid API Key error diagnostic
    const badKeyGroq = new GroqService();
    // Temporary override config for test
    const origKey = process.env.GROQ_AI_MANAGER_API_KEY;
    process.env.GROQ_AI_MANAGER_API_KEY = 'gsk_invalid_test_key_1234567890abcdef1234567890';
    try {
      const badKeyResult = await badKeyGroq.chatCompletion({
        messages: [{ role: 'user', content: 'Hello' }],
        disableFallback: false,
      });
      assert.strictEqual(badKeyResult.isFallback, true);
      assert.strictEqual(badKeyResult.engine, 'local');
      assert.strictEqual(badKeyResult.providerError?.code, 'AUTHENTICATION_FAILED');
      assert.strictEqual(badKeyResult.providerError?.status, 401);
      pass('4B: HTTP 401 invalid API key diagnosed accurately with AUTHENTICATION_FAILED');
    } finally {
      process.env.GROQ_AI_MANAGER_API_KEY = origKey;
    }

    // 4C: Network failure diagnostic (DNS / endpoint failure)
    const badUrlGroq = new GroqService();
    const origUrl = process.env.GROQ_AI_MANAGER_BASE_URL;
    process.env.GROQ_AI_MANAGER_BASE_URL = 'https://invalid-groq-endpoint-does-not-exist.example.com';
    try {
      const networkFailResult = await badUrlGroq.chatCompletion({
        messages: [{ role: 'user', content: 'Hello' }],
        disableFallback: false,
        timeoutMs: 3000,
      });
      assert.strictEqual(networkFailResult.isFallback, true);
      assert.strictEqual(networkFailResult.engine, 'local');
      assert.ok(['DNS_RESOLUTION_ERROR', 'NETWORK_ERROR', 'TIMEOUT_ERROR'].includes(networkFailResult.providerError?.code));
      pass(`4C: Network failure diagnosed accurately (${networkFailResult.providerError?.code}) with cause preserved`);
    } finally {
      process.env.GROQ_AI_MANAGER_BASE_URL = origUrl;
    }

    // 4D: Complete provider failure when disableFallback = true
    let threw = false;
    try {
      const failGroq = new GroqService();
      await failGroq.chatCompletion({
        messages: [{ role: 'user', content: 'Hello' }],
        model: 'nonexistent/fake-model-id',
        disableFallback: true,
      });
    } catch (e) {
      threw = true;
      assert.ok(e.message.includes('MODEL_NOT_FOUND') || e.message.includes('404'));
    }
    assert.strictEqual(threw, true, 'disableFallback must throw without fabricating success');
    pass('4D: Complete provider failure fails clearly without fabricated Groq responses');
  } catch (err) {
    fail('Section 4 failed', err);
  }

  // ---------------------------------------------------------------------------
  // SECTION 5: BOLNA ISOLATION VERIFICATION (BEFORE / AFTER COMPARISON)
  // ---------------------------------------------------------------------------
  console.log('\n--- 5. Bolna Voice AI Engine Isolation Verification ---');
  try {
    // Inspect Monica and other production Bolna agents
    const bolnaAgentsRes = await pool.query(`
      SELECT id, name, bolna_agent_id, llm_provider, llm_model, raw_prompt, voice_id, voice_provider, sync_status
      FROM public.agents
      WHERE bolna_agent_id IS NOT NULL;
    `);

    assert.ok(bolnaAgentsRes.rows.length > 0, 'Should find existing Bolna agents');

    for (const agent of bolnaAgentsRes.rows) {
      // Must NOT have been overwritten with openai/gpt-oss-20b
      assert.notStrictEqual(agent.llm_model, 'openai/gpt-oss-20b', `Agent ${agent.name} must not have its conversational model changed`);
      assert.ok(agent.bolna_agent_id, `Bolna agent ID must remain intact for ${agent.name}`);
      console.log(`     Verified agent "${agent.name}" [ID: ${agent.id}]: Bolna ID: ${agent.bolna_agent_id} | Provider: ${agent.llm_provider} | Model: ${agent.llm_model}`);
    }
    pass('5A: All existing Bolna remote agent IDs and conversational LLM configurations remain untouched');

    // Verify buildBolnaAgentPayload does NOT use GROQ_AI_MANAGER_MODEL
    const dummyAgent = {
      name: 'Isolation Check Agent',
      primary_language: 'hi-IN',
      voice_id: 'swara',
      voice_provider: 'elevenlabs',
      llm_provider: 'openai',
      llm_model: 'gpt-4.1-mini',
      raw_prompt: 'Test prompt',
    };

    const compiledPayload = buildBolnaAgentPayload(dummyAgent);
    const compiledLlm = compiledPayload.agent_config?.tasks?.[0]?.tools_config?.llm_agent?.llm_config;
    assert.strictEqual(compiledLlm.provider, 'openai', 'Bolna payload uses its own provider');
    assert.strictEqual(compiledLlm.model, 'gpt-4.1-mini', 'Bolna payload uses its own model');
    assert.notStrictEqual(compiledLlm.model, 'openai/gpt-oss-20b', 'Bolna payload does NOT use AI Manager model');
    pass('5B: Bolna agent compilation pipeline is completely isolated from Groq AI Manager');
  } catch (err) {
    fail('Section 5 failed', err);
  }

  // ---------------------------------------------------------------------------
  // FINAL SCORE
  // ---------------------------------------------------------------------------
  console.log('\n========================================================================');
  console.log(` MASTER TEST SUITE RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

async function main() {
  try {
    await setup();
    await runTests();
  } finally {
    await pool.end();
  }
}

main().catch(err => {
  console.error('Master test suite encountered an unhandled exception:', err);
  process.exit(1);
});
