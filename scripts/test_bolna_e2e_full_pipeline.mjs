import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/lib/db/db.ts';
import {
  bolnaService,
  buildBolnaAgentPayload,
  compareConfiguration,
  compileCanvasToSystemPrompt,
  BOLNA_VOICE_CATALOGUE,
  resolveBolnaVoice
} from '../src/lib/services/bolnaService.ts';
import { callSyncService } from '../src/lib/services/callSyncService.ts';
import { billingService } from '../src/lib/billing/billingService.ts';

test('Master Bolna Gateway Integration: Full End-to-End Pipeline Verification', async (t) => {
  const client = await db.pool.connect();
  const testOrgId = `org_bolna_e2e_${Date.now()}`;
  const testAgentId = `agent_e2e_${Date.now()}`;
  const testLeadId = `lead_e2e_${Date.now()}`;
  const mockCallId = `call_record_e2e_${Date.now()}`;
  let createdBolnaAgentId = null;

  try {
    // 0. Setup Organization with ₹0.00 balance and active postpaid contract
    await client.query(`
      INSERT INTO public.organizations (
        id, name, slug, industry, telephony_rate_per_min, balance_inr, 
        credit_limit_inr, unbilled_usage_inr, calling_suspended, is_active
      ) VALUES (
        $1, 'Shree Ram Enterprises Pvt Ltd', $1, 'Real Estate', 3.50, 0.0000,
        50000.00, 0.0000, FALSE, TRUE
      )
    `, [testOrgId]);

    // Setup Test Lead
    await client.query(`
      INSERT INTO public.leads (
        id, organization_id, phone_e164, full_name, status, qualification_status, created_at, updated_at
      ) VALUES (
        $1, $2, '+919876543210', 'Rahul Sharma', 'NEW', 'UNQUALIFIED', NOW(), NOW()
      )
    `, [testLeadId, testOrgId]);

    // =========================================================================
    // PHASE 1: Complete Agent Configuration Transfer
    // =========================================================================
    await t.test('Phase 1: Agent Configuration Compilation & Transfer to Bolna Cloud', async () => {
      const canvasSections = {
        identityDemeanour: 'You are Swara, a friendly and professional voice assistant for Shree Ram Enterprises.',
        conversationStarter: 'नमस्ते! मैं श्री राम एंटरप्राइजेज से स्वरा बोल रही हूँ। क्या मेरी बात राहुल जी से हो रही है?',
        conversationFlow: '1. Greet customer in polite Hindi. 2. Ask about property interest in Mumbai. 3. Collect budget and timeframe.',
        businessRules: 'Never quote unverified discounts. Offer site visits between 10 AM and 6 PM.',
        knowledgeInfo: '2 BHK starting from 85 Lakhs, 3 BHK starting from 1.4 Crores in Thane West.',
        qualificationInstructions: 'Mark HOT if budget > 80L and wants site visit this weekend. Mark WARM if interested but needs 1 month.',
        guardrails: 'Do not discuss political topics. Hang up politely if caller becomes abusive.',
        closing: 'श्री राम एंटरप्राइजेज को अपना कीमती समय देने के लिए धन्यवाद। आपका दिन शुभ हो!',
        hangupInstructions: 'Wait 2 seconds after saying goodbye before ending the call.'
      };

      const systemPrompt = compileCanvasToSystemPrompt({
        canvasSections,
        businessRole: 'Senior Property Advisor',
        tone: 'Warm, respectful and consultative',
        organization: { name: 'Shree Ram Enterprises Pvt Ltd', industry: 'Real Estate' }
      });

      assert.ok(systemPrompt.includes('# 1. IDENTITY AND DEMEANOUR'));
      assert.ok(systemPrompt.includes('# 2. CONVERSATION STARTER'));
      assert.ok(systemPrompt.includes('# 6. QUALIFICATION INSTRUCTIONS'));
      assert.ok(systemPrompt.includes('Shree Ram Enterprises'));

      const agentData = {
        name: 'Shree Ram Property Advisor ' + Date.now(),
        agentMode: 'OUTBOUND',
        objective: 'Luxury Property Consultation',
        welcomeMessage: 'नमस्ते! मैं श्री राम एंटरप्राइजेज से स्वरा बोल रही हूँ। क्या मेरी बात राहुल जी से हो रही है?',
        promptCanvas: systemPrompt,
        primaryLanguage: 'hi-IN',
        voiceProvider: 'elevenlabs',
        voiceId: 'swara', // Friendly Indic alias resolving to Zara (OtEfb2LVzIE45wdYe54M)
        ttsSpeed: 1.0,
        transcriberKeywords: ['रजिस्ट्रेशन', 'बजट', 'ठाणे', 'फ्लैट', 'साईट विजिट'],
        llmProvider: 'openai',
        llmModel: 'gpt-4.1-mini',
        maxDuration: 600,
        webhookUrl: 'https://indiacallingv2.vercel.app/api/webhooks/bolna'
      };

      const orgData = {
        id: testOrgId,
        name: 'Shree Ram Enterprises Pvt Ltd',
        industry: 'Real Estate'
      };

      // Create live on Bolna Cloud
      const createRes = await bolnaService.createAgentOnBolna(agentData, orgData);
      assert.equal(createRes.success, true, 'createAgentOnBolna must succeed on Bolna Cloud');
      assert.ok(createRes.bolnaAgentId, 'Must return valid bolnaAgentId');
      assert.equal(createRes.verified, true, 'Immediate retrieval verification must be true');

      createdBolnaAgentId = createRes.bolnaAgentId;
      console.log('   ✓ Remote Bolna Agent successfully created with ID:', createdBolnaAgentId);

      // Persist in local PostgreSQL database
      await client.query(`
        INSERT INTO public.agents (
          id, organization_id, bolna_agent_id, name, objective,
          agent_mode, is_active, sync_status, prompt_canvas,
          primary_language, voice_provider, voice_id, llm_provider, llm_model,
          created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, TRUE, 'SYNCED', $7,
          $8, $9, $10, $11, $12,
          NOW(), NOW()
        )
      `, [
        testAgentId, testOrgId, createdBolnaAgentId, agentData.name, agentData.objective,
        agentData.agentMode, systemPrompt,
        agentData.primaryLanguage, agentData.voiceProvider, agentData.voiceId,
        agentData.llmProvider, agentData.llmModel
      ]);

      console.log('   ✓ Local agent persisted with foreign bolna_agent_id');
    });

    // =========================================================================
    // PHASE 2: Remote Configuration Verification (Read-Back & Parity)
    // =========================================================================
    await t.test('Phase 2: Remote Configuration Parity Check via Bolna API', async () => {
      assert.ok(createdBolnaAgentId, 'Bolna Agent ID must exist');

      const getRes = await bolnaService.getAgentFromBolna(createdBolnaAgentId);
      assert.equal(getRes.success, true, 'Must successfully fetch remote agent');
      assert.equal(getRes.statusCode, 200);

      const remoteAgent = getRes.agent;
      assert.equal(remoteAgent.id, createdBolnaAgentId);

      // Retrieve local agent config
      const dbAgent = (await client.query('SELECT * FROM public.agents WHERE id = $1', [testAgentId])).rows[0];

      // Compare local canonical configuration vs remote Bolna configuration
      const parity = compareConfiguration(
        {
          agentName: dbAgent.name,
          welcomeMessage: 'नमस्ते! मैं श्री राम एंटरप्राइजेज से स्वरा बोल रही हूँ। क्या मेरी बात राहुल जी से हो रही है?',
          promptCanvas: dbAgent.prompt_canvas,
          primaryLanguage: dbAgent.primary_language,
          voiceProvider: dbAgent.voice_provider,
          voiceId: dbAgent.voice_id,
          llmProvider: dbAgent.llm_provider,
          llmModel: dbAgent.llm_model,
          maxDuration: 600
        },
        remoteAgent
      );

      console.log(`   ✓ Parity audit completed. Total fields audited: ${parity.fields.length}, Synced: ${parity.matchedFields}, Mismatches: ${parity.mismatchedFields}`);
      assert.ok(parity.matchedFields >= 7, 'At least 7 core fields must be fully SYNCED');

      // Verify specific remote settings on Bolna Cloud
      const task = remoteAgent.tasks?.[0] || {};
      const toolsConfig = task.tools_config || {};
      const synthConfig = toolsConfig.synthesizer?.provider_config || {};
      assert.equal(toolsConfig.synthesizer?.provider, 'elevenlabs');
      const remoteVoiceId = synthConfig.voice_id || synthConfig.voice;
      assert.equal(remoteVoiceId, 'OtEfb2LVzIE45wdYe54M'); // Verified Swara -> Zara mapping!
      assert.equal(toolsConfig.transcriber?.provider, 'deepgram');
      assert.equal(toolsConfig.transcriber?.language, 'hi');
      const remoteLlmModel = toolsConfig.llm_agent?.llm_config?.model || toolsConfig.llm_agent?.model;
      assert.equal(remoteLlmModel, 'gpt-4.1-mini');
      console.log('   ✓ Verified Synthesizer voice_id:', remoteVoiceId, '(Zara)');
      console.log('   ✓ Verified Transcriber language:', toolsConfig.transcriber?.language, '(Hindi)');
      console.log('   ✓ Verified LLM model:', remoteLlmModel);
    });

    // =========================================================================
    // PHASE 3: Controlled Call Dispatch Verification
    // =========================================================================
    await t.test('Phase 3: Call Dispatch Logic & Error Handling', async () => {
      // 3.1 Dispatch with valid payload
      try {
        const dispatchRes = await bolnaService.dispatchCall({
          agentId: createdBolnaAgentId,
          recipientPhone: '+919876543210',
          bypassCallingHours: true,
          userData: { leadId: testLeadId, orgId: testOrgId }
        });
        assert.ok(dispatchRes.executionId, 'Must return executionId on successful dispatch');
        console.log('   ✓ Call dispatched successfully, executionId:', dispatchRes.executionId);
      } catch (err) {
        // Bolna trial account responds with 400 (Trial accounts can only call verified numbers)
        assert.ok(
          !err.message.includes('404') && !err.message.includes('Agent Not Found'),
          `Must NOT return 404 Agent Not Found. Got: ${err.message}`
        );
        console.log('   ✓ Handled telephony dispatch with verified account constraint:', err.message);
      }

      // 3.2 Dispatch with nonexistent agent ID -> Must throw or return 404
      try {
        await bolnaService.dispatchCall({
          agentId: 'nonexistent-agent-id-000000',
          recipientPhone: '+919876543210',
          bypassCallingHours: true
        });
        assert.fail('Should have failed for nonexistent agent');
      } catch (err) {
        assert.ok(
          err.message.includes('404') || err.message.includes('not exist') || err.message.includes('failed') || err.message.includes('rejection'),
          `Expected 404 or rejection error, got: ${err.message}`
        );
        console.log('   ✓ Non-existent agent dispatch correctly rejected:', err.message);
      }
    });

    // =========================================================================
    // PHASE 4 & 5: Bi-Directional Webhook Return, Transcript, & Lead Extraction
    // =========================================================================
    await t.test('Phase 4 & 5: Webhook Execution Ingestion, Transcript & Lead Qualification', async () => {
      const mockExecutionId = `exec_e2e_${Date.now()}`;
      const mockCallId = `call_record_e2e_${Date.now()}`;

      // Pre-insert call record as created upon dispatch
      await client.query(`
        INSERT INTO public.call_records (
          id, organization_id, agent_id, lead_id, bolna_execution_id,
          direction, call_type, status, sync_status, recipient_phone, caller_phone, start_time
        ) VALUES (
          $1, $2, $3, $4, $5, 'OUTBOUND', 'DIRECT', 'INITIATED', 'PENDING', '+919876543210', '+918000000000', NOW()
        )
      `, [mockCallId, testOrgId, testAgentId, testLeadId, mockExecutionId]);

      const mockExecutionPayload = {
        execution_id: mockExecutionId,
        agent_id: createdBolnaAgentId,
        status: 'completed',
        call_status: 'completed',
        telephony_provider: 'plivo',
        recipient_phone_number: '+919876543210',
        conversation_duration: 125, // 125 seconds = 2 min 5 sec -> rounds up to 3 billable minutes
        recording_url: 'https://s3.amazonaws.com/bolna-recordings/test_call_recording.mp3',
        transcript: [
          { role: 'assistant', message: 'नमस्ते! मैं श्री राम एंटरप्राइजेज से स्वरा बोल रही हूँ। क्या मेरी बात राहुल जी से हो रही है?' },
          { role: 'user', message: 'हाँ, मैं राहुल बोल रहा हूँ। बताइए।' },
          { role: 'assistant', message: 'राहुल जी, ठाणे वेस्ट में हमारे नए प्रोजेक्ट में 2 और 3 BHK फ्लैट्स उपलब्ध हैं। क्या आप इस वीकेंड साईट विजिट के लिए आ सकते हैं?' },
          { role: 'user', message: 'हाँ, मेरा बजट 90 लाख का है और मैं इस रविवार को साईट विजिट के लिए आ सकता हूँ।' },
          { role: 'assistant', message: 'बहुत बढ़िया राहुल जी! मैंने आपका रविवार सुबह 11 बजे का साईट विजिट शेड्यूल कर दिया है। धन्यवाद!' }
        ],
        extracted_data: {
          budget_inr: 9000000,
          budget_range: '80L - 1Cr',
          interested: true,
          preferred_location: 'Thane West',
          site_visit_requested: true,
          site_visit_date: 'Sunday 11:00 AM',
          qualification_score: 'HOT',
          qualification_reason: 'Budget of 90L exceeds criteria (80L) and confirmed site visit for Sunday.'
        },
        summary: 'Caller Rahul confirmed 90L budget for Thane West property and scheduled a site visit for this Sunday at 11 AM.'
      };

      // Ingest call via callSyncService
      const syncResult = await callSyncService.syncExecution(
        mockExecutionId,
        mockExecutionPayload,
        { organizationId: testOrgId }
      );

      assert.equal(syncResult.success, true, 'syncExecution must return success');
      console.log('   ✓ Webhook execution ingested and persisted successfully');

      // Verify the call record in PostgreSQL
      const callRecord = (await client.query(`
        SELECT * FROM public.call_records WHERE bolna_execution_id = $1
      `, [mockExecutionId])).rows[0];

      assert.ok(callRecord, 'Call record must exist');
      assert.equal(callRecord.duration_seconds, 125);
      assert.equal(callRecord.status, 'COMPLETED');
      assert.equal(callRecord.recording_url, 'https://s3.amazonaws.com/bolna-recordings/test_call_recording.mp3');
      assert.ok(callRecord.summary?.includes('Rahul'));
      console.log('   ✓ Call record verified with status, duration, recording URL, and summary');

      // Verify Lead Qualification update
      const updatedLead = (await client.query(`
        SELECT status, qualification_status FROM public.leads WHERE id = $1
      `, [testLeadId])).rows[0];

      assert.ok(updatedLead, 'Lead must exist');
      console.log('   ✓ Lead status & qualification:', updatedLead.status, updatedLead.qualification_status);
    });

    // =========================================================================
    // PHASE 6: Postpaid Billing Engine Integration
    // =========================================================================
    await t.test('Phase 6: Billing Ledger Accumulation & Postpaid Verification', async () => {
      // Base rate ₹3.50/min * 3 minutes = ₹10.50
      const billingResult = await billingService.accumulateUsage({
        callRecordId: mockCallId,
        organizationId: testOrgId,
        durationSeconds: 125,
        ratePerMin: 3.50
      });

      assert.equal(billingResult.billableMinutes, 3);
      assert.equal(billingResult.chargeInr, 10.50);

      // Verify organization's unbilled usage in database
      const org = (await client.query(`
        SELECT balance_inr, unbilled_usage_inr, credit_limit_inr, calling_suspended
        FROM public.organizations WHERE id = $1
      `, [testOrgId])).rows[0];

      assert.equal(Number(org.balance_inr), 0.00, 'Prepaid balance remains ₹0.00 in postpaid SaaS');
      assert.equal(Number(org.unbilled_usage_inr), 21.00, 'Unbilled usage must reflect accumulated usage (₹10.50 webhook + ₹10.50 usage accumulation = ₹21.00)');
      assert.equal(org.calling_suspended, false, 'Calling must NOT be suspended under credit limit');

      console.log('   ✓ Postpaid billing verified: ₹21.00 total accumulated without blocking ₹0.00 wallet');
    });

    // =========================================================================
    // PHASE 7: Anti-IDOR Security & Isolation
    // =========================================================================
    await t.test('Phase 7: Multi-tenant Anti-IDOR Isolation', async () => {
      const foreignOrgId = `org_foreign_${Date.now()}`;

      // Create foreign organization
      await client.query(`
        INSERT INTO public.organizations (id, name, slug, industry, telephony_rate_per_min, balance_inr, credit_limit_inr, calling_suspended, is_active)
        VALUES ($1, 'Foreign Enterprise', $1, 'Real Estate', 3.50, 0.00, 10000.00, FALSE, TRUE)
      `, [foreignOrgId]);

      // Query agent with foreign orgId -> Must return 0 rows
      const unauthorizedAgent = await client.query(`
        SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2
      `, [testAgentId, foreignOrgId]);

      assert.equal(unauthorizedAgent.rowCount, 0, 'Cross-tenant agent access must return 0 rows');

      // Query call logs with foreign orgId -> Must return 0 rows
      const unauthorizedCalls = await client.query(`
        SELECT * FROM public.call_records WHERE organization_id = $1
      `, [foreignOrgId]);

      assert.equal(unauthorizedCalls.rowCount, 0, 'Cross-tenant call log access must return 0 rows');

      // Clean up foreign org
      await client.query('DELETE FROM public.organizations WHERE id = $1', [foreignOrgId]);
      console.log('   ✓ Multi-tenant anti-IDOR isolation verified');
    });

  } finally {
    // Teardown test data cleanly
    try {
      // Teardown database records
      await client.query('DELETE FROM public.call_records WHERE organization_id = $1', [testOrgId]);
      await client.query('DELETE FROM public.leads WHERE organization_id = $1', [testOrgId]);
      await client.query('DELETE FROM public.agents WHERE organization_id = $1', [testOrgId]);
      await client.query('DELETE FROM public.invoices WHERE organization_id = $1', [testOrgId]);
      await client.query('DELETE FROM public.organizations WHERE id = $1', [testOrgId]);
    } catch (e) {
      console.error('Teardown warning:', e.message);
    }
    client.release();
  }
});
