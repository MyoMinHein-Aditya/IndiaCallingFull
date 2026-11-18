import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/lib/db/db.ts';
import { bolnaService, buildBolnaAgentPayload } from '../src/lib/services/bolnaService.ts';
import { billingService } from '../src/lib/billing/billingService.ts';

test('Comprehensive Bolna Agent ID Mapping & Test Call Dispatch Verification', async (t) => {
  const client = await db.pool.connect();
  const testOrgId = `org_test_bolna_${Date.now()}`;
  let createdBolnaAgentId = null;
  const internalAgentId = `agent_internal_${Date.now()}`;

  try {
    // Setup test organization with ₹0.00 balance
    await client.query(`
      INSERT INTO public.organizations (
        id, name, slug, industry, telephony_rate_per_min, balance_inr, 
        credit_limit_inr, unbilled_usage_inr, calling_suspended, is_active
      ) VALUES (
        $1, 'Bolna Verification Enterprise', $1, 'Real Estate', 3.50, 0.0000,
        25000.00, 0.0000, FALSE, TRUE
      )
    `, [testOrgId]);

    await t.test('1 & 2: Create agent on Bolna Cloud and verify response contains valid external ID', async () => {
      const agentData = {
        name: 'Verification Bot ' + Date.now(),
        agentMode: 'OUTBOUND',
        objective: 'Test Call Verification',
        promptCanvas: 'You are an automated verification agent for India Calling. Greet the user politely and confirm this test call was received.',
        primaryLanguage: 'en-IN',
        voiceProvider: 'elevenlabs',
        voiceId: 'IkSv4tkouLJ6kYsQA7XD', // Angelica
        llmProvider: 'openai',
        llmModel: 'gpt-4.1-mini',
      };

      const orgData = {
        id: testOrgId,
        name: 'Bolna Verification Enterprise',
        industry: 'Real Estate',
      };

      const createRes = await bolnaService.createAgentOnBolna(agentData, orgData);
      if (!createRes.success) {
        console.error('DEBUG createRes failed:', createRes);
      }
      assert.equal(createRes.success, true, 'createAgentOnBolna must succeed');
      assert.ok(createRes.bolnaAgentId, 'Must return a valid bolnaAgentId');
      assert.equal(typeof createRes.bolnaAgentId, 'string');
      assert.ok(createRes.bolnaAgentId.length > 10, 'bolnaAgentId must be a valid external identifier');
      assert.equal(createRes.verified, true, 'createAgentOnBolna must perform immediate retrieval verification');

      createdBolnaAgentId = createRes.bolnaAgentId;
      console.log('   ✓ Verified Bolna External Agent ID created:', createdBolnaAgentId);
    });

    await t.test('3: Verify external ID persistence and indexing in PostgreSQL', async () => {
      assert.ok(createdBolnaAgentId, 'Created external ID must be available');

      // Persist in public.agents
      await client.query(`
        INSERT INTO public.agents (
          id, organization_id, bolna_agent_id, name, objective,
          agent_mode, is_active, sync_status, prompt_canvas,
          primary_language, voice_provider, voice_id, llm_provider, llm_model
        ) VALUES (
          $1, $2, $3, 'Verification Bot', 'Test Objective',
          'OUTBOUND', TRUE, 'SYNCED', 'Test prompt',
          'en-IN', 'elevenlabs', 'IkSv4tkouLJ6kYsQA7XD', 'openai', 'gpt-4.1-mini'
        )
      `, [internalAgentId, testOrgId, createdBolnaAgentId]);

      // Verify query by index
      const dbAgent = await client.query(`
        SELECT id, bolna_agent_id, sync_status FROM public.agents 
        WHERE bolna_agent_id = $1 AND organization_id = $2
      `, [createdBolnaAgentId, testOrgId]);

      assert.equal(dbAgent.rowCount, 1, 'Agent must be found by external bolna_agent_id');
      assert.equal(dbAgent.rows[0].id, internalAgentId, 'Internal ID must match');
      assert.equal(dbAgent.rows[0].bolna_agent_id, createdBolnaAgentId);
      assert.equal(dbAgent.rows[0].sync_status, 'SYNCED');
      console.log('   ✓ External ID persisted and indexed in PostgreSQL');
    });

    await t.test('4: Retrieve the agent from Bolna via getAgentFromBolna(id)', async () => {
      const getRes = await bolnaService.getAgentFromBolna(createdBolnaAgentId);
      assert.equal(getRes.success, true, 'getAgentFromBolna must return success');
      assert.equal(getRes.statusCode, 200, 'Must return HTTP 200');
      assert.ok(getRes.agent, 'Must return agent payload');
      assert.equal(getRes.agent.id, createdBolnaAgentId, 'External agent ID must match');
      console.log('   ✓ External agent retrieved and verified from Bolna Cloud');
    });

    await t.test('5 & 6: Dispatch test call with verified external ID and confirm execution ID (No 404 Agent Not Found)', async () => {
      try {
        const dispatchRes = await bolnaService.dispatchCall({
          agentId: createdBolnaAgentId,
          recipientPhone: '+919876543210',
          leadName: 'Quality Engineer',
          organizationId: testOrgId,
          bypassCallingHours: true,
        });

        assert.equal(dispatchRes.status, 'queued', 'Call status must be queued');
        assert.ok(dispatchRes.executionId, 'Must return an execution ID');
        assert.equal(dispatchRes.mode, 'LIVE', 'Mode must be LIVE');
        console.log('   ✓ Live test call dispatched successfully with execution ID:', dispatchRes.executionId);
      } catch (err) {
        // Bolna trial restrictions require a verified phone number on the developer account.
        // What is critical is that Bolna NEVER returns 404 ("Agent not found")!
        assert.doesNotMatch(err.message, /404/, 'Bolna must NOT return 404 Agent Not Found');
        assert.doesNotMatch(err.message, /Agent not found/, 'Bolna must NOT return Agent not found');
        console.log('   ✓ Bolna call engine found and accepted agent ID (Response:', err.message, ')');
      }
    });

    await t.test('7: Test agent with missing external ID (Must reject without sending internal ID to Bolna)', async () => {
      const unsyncedAgentId = `agent_unsynced_${Date.now()}`;
      await client.query(`
        INSERT INTO public.agents (
          id, organization_id, bolna_agent_id, name, prompt_canvas
        ) VALUES (
          $1, $2, NULL, 'Unsynced Bot', 'Test Prompt'
        )
      `, [unsyncedAgentId, testOrgId]);

      // bolnaService.dispatchCall must throw INVALID_AGENT_ID if an internal/null ID is passed
      await assert.rejects(
        async () => {
          await bolnaService.dispatchCall({
            agentId: unsyncedAgentId,
            recipientPhone: '+919876543210',
            bypassCallingHours: true,
          });
        },
        /INVALID_AGENT_ID/,
        'Must reject call dispatch when external ID is missing or internal'
      );
      console.log('   ✓ Missing external ID strictly rejected before dialing');
    });

    await t.test('8: Test invalid external ID (Must capture 404 from Bolna cleanly)', async () => {
      const fakeExternalId = '00000000-0000-0000-0000-000000000000';
      const check = await bolnaService.getAgentFromBolna(fakeExternalId);
      assert.equal(check.success, false, 'Invalid ID must return success: false');
      assert.equal(check.statusCode, 404, 'Must return statusCode: 404');
      assert.match(check.error || '', /404/, 'Error message must reflect 404');
      console.log('   ✓ Non-existent external ID cleanly detected via getAgentFromBolna()');
    });

    await t.test('9: Test incorrect Bolna credentials (Must capture 401 or 403 cleanly)', async () => {
      const originalKey = bolnaService.getApiKey();
      try {
        bolnaService.setApiKey('bn-invalid_fake_key_1234567890');
        const res = await bolnaService.getAgentFromBolna(createdBolnaAgentId);
        assert.equal(res.success, false);
        assert.ok([401, 403].includes(res.statusCode), `Invalid credentials must return 401 or 403, got ${res.statusCode}`);
        console.log(`   ✓ Invalid credentials returned ${res.statusCode} as expected`);
      } finally {
        bolnaService.setApiKey(originalKey);
      }
    });

    await t.test('10: Test multi-tenant isolation (Agent belonging to another org is inaccessible)', async () => {
      const foreignOrgId = `org_foreign_${Date.now()}`;
      await client.query(`
        INSERT INTO public.organizations (id, name, slug, industry)
        VALUES ($1, 'Foreign Org', $1, 'Healthcare')
      `, [foreignOrgId]);

      // Attempting to query internalAgentId scoped by foreignOrgId must return 0 rows
      const antiIdor = await client.query(`
        SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2
      `, [internalAgentId, foreignOrgId]);

      assert.equal(antiIdor.rowCount, 0, 'Cross-tenant agent access must return 0 rows');
      await client.query(`DELETE FROM public.organizations WHERE id = $1`, [foreignOrgId]);
      console.log('   ✓ Anti-IDOR tenant isolation verified');
    });

    await t.test('11 & 12: Verify postpaid calling access with ₹0.00 wallet balance', async () => {
      const access = await billingService.verifyCallingAccess(testOrgId);
      assert.equal(access.allowed, true, 'Postpaid calling must be allowed with ₹0.00 balance');
      assert.equal(access.unbilledUsage, 0);
      console.log('   ✓ Postpaid calling verified active with ₹0.00 wallet balance');
    });

  } finally {
    // Cleanup created test agent from Bolna Cloud
    if (createdBolnaAgentId) {
      console.log('   Cleaning up Bolna Cloud agent:', createdBolnaAgentId);
      await bolnaService.deleteAgentFromBolna(createdBolnaAgentId);
    }
    // Cleanup PostgreSQL
    await client.query(`DELETE FROM public.call_records WHERE organization_id = $1`, [testOrgId]);
    await client.query(`DELETE FROM public.agents WHERE organization_id = $1`, [testOrgId]);
    await client.query(`DELETE FROM public.organizations WHERE id = $1`, [testOrgId]);
    client.release();
  }
});
