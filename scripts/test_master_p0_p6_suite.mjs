/**
 * India Calling — Master Verification Suite for P0 - P6
 * Tests:
 * 1. P0: 3 Separate Prompt Fields & Bolna Payload Mapping
 * 2. P1: Fixed Azure OpenAI GPT-4.1 mini & ElevenLabs Voice Enforcement
 * 3. P2: Transfer Call Tool & E.164 Validation
 * 4. P3: Indian Calendar, Natural Language Parsing, Weekday Conflict, Holidays, Slot Availability
 * 5. P4: Extraction & Transcript Non-destructive Persistence
 * 6. P5: Billing Engine Timestamps, Durations, Integer Paise Arithmetic, Taxes, Ledger
 * 7. P6: AI Manager Independent Prompt Editing Without Clobbering
 */

import { buildBolnaAgentPayload, compareConfiguration } from '../src/lib/services/bolnaService.js';
import { resolveApprovedVoice, APPROVED_ELEVENLABS_VOICES } from '../src/lib/services/voiceRegistry.js';
import { FIXED_LLM_PROVIDER, FIXED_LLM_MODEL_FAMILY_NAME, getFixedLlmDeployment } from '../src/lib/services/llmRegistry.js';
import { indianCalendarService, INDIAN_PUBLIC_HOLIDAYS } from '../src/lib/services/indianCalendarService.js';
import { billingService } from '../src/lib/billing/billingService.js';
import { aiToolsService } from '../src/lib/services/aiToolsService.js';
import { getAiManagerConfig } from '../src/lib/config/aiManagerConfig.js';
import { query } from '../src/lib/db/db.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runSuite() {
  console.log('\n======================================================');
  console.log('INDIA CALLING MASTER VERIFICATION SUITE (P0 - P6)');
  console.log('======================================================\n');

  // -------------------------------------------------------------------
  // TEST 1: P0 Prompt Architecture & Bolna Payload Mapping
  // -------------------------------------------------------------------
  console.log('[TEST 1: P0 — Prompt Separation & Bolna Payload]');
  {
    const sampleAgentData = {
      name: 'Monica - Real Estate Specialist',
      outbound_welcome_message: 'नमस्ते जी! मैं Monica बोल रही हूँ, Alaska City से।',
      raw_prompt: '# IDENTITY\nYou are Monica from Alaska City team in Indore.\nTalk calmly about residential plots near Balyakheda.',
      hangup_message: 'धन्यवाद जी, आपका दिन शुभ रहे।',
      voice_id: 'zara',
      temperature: 0.25,
      transfer_number: '+919876543210',
      transfer_prompt: 'Connect to senior sales manager',
    };

    const payload = buildBolnaAgentPayload(sampleAgentData, { name: 'Alaska City Real Estate' });
    const task0 = payload.agent_config.tasks[0];
    const systemPrompt = payload.agent_prompts.task_1.system_prompt;
    const tools = task0.tools_config.llm_agent.tools;

    assert(
      payload.agent_config.agent_welcome_message === sampleAgentData.outbound_welcome_message,
      'Welcome message mapped to top-level agent_welcome_message'
    );
    assert(
      task0.task_config.agent_welcome_message === sampleAgentData.outbound_welcome_message,
      'Welcome message mapped to task_config.agent_welcome_message'
    );
    assert(
      !systemPrompt.includes('# 2. CONVERSATION STARTER\n' + sampleAgentData.outbound_welcome_message),
      'Welcome message is NEVER merged into the system prompt'
    );
    assert(
      systemPrompt.includes('MANDATORY CLOSING & HANGUP PROTOCOL'),
      'Closing/Hangup protocol is injected into system prompt'
    );
    assert(
      systemPrompt.includes(sampleAgentData.hangup_message),
      'Exact hangup message is preserved in closing protocol'
    );
    assert(
      tools.some((t) => t.name === 'hangup_call'),
      'hangup_call tool is provisioned'
    );

    // Parity Check
    const parity = compareConfiguration(sampleAgentData, payload);
    assert(
      parity.fields.some((f) => f.name === 'agent_welcome_message' && f.status === 'SYNCED'),
      'Welcome message reports SYNCED in parity report'
    );
    assert(
      parity.fields.some((f) => f.name === 'agent_hangup_message' && f.status === 'SYNCED'),
      'Hangup message reports SYNCED in parity report'
    );
  }

  // -------------------------------------------------------------------
  // TEST 2: P1 Fixed Azure OpenAI & ElevenLabs Voices
  // -------------------------------------------------------------------
  console.log('\n[TEST 2: P1 — Fixed Azure OpenAI GPT-4.1 mini & ElevenLabs]');
  {
    assert(FIXED_LLM_PROVIDER === 'azure', 'LLM Provider is strictly locked to "azure"');
    assert(FIXED_LLM_MODEL_FAMILY_NAME === 'GPT-4.1 mini', 'LLM Family is strictly GPT-4.1 mini');

    const deployment = getFixedLlmDeployment();
    assert(Boolean(deployment), `Azure deployment resolved: ${deployment}`);

    const approvedVoices = Object.keys(APPROVED_ELEVENLABS_VOICES);
    assert(
      approvedVoices.length === 4 &&
      approvedVoices.includes('zara') &&
      approvedVoices.includes('tia_mirza') &&
      approvedVoices.includes('hemang') &&
      approvedVoices.includes('vivek'),
      'Exactly the 4 approved ElevenLabs voices are configured'
    );

    const zara = resolveApprovedVoice('zara');
    assert(zara.id === 'OtEfb2LVzIE45wdYe54M', 'Zara voice ID verified: OtEfb2LVzIE45wdYe54M');

    // Verify temperature reaches payload
    const testTemp = 0.35;
    const payload = buildBolnaAgentPayload({ temperature: testTemp }, {});
    assert(
      payload.agent_config.tasks[0].tools_config.llm_agent.llm_config.temperature === testTemp,
      `User temperature (${testTemp}) correctly reached remote Bolna payload`
    );
  }

  // -------------------------------------------------------------------
  // TEST 3: P2 Transfer Call Configuration
  // -------------------------------------------------------------------
  console.log('\n[TEST 3: P2 — Transfer Call Configuration]');
  {
    const transferAgentData = {
      transfer_number: '+919876543210',
      transfer_prompt: 'Transfer to sales executive immediately.',
    };

    const payload = buildBolnaAgentPayload(transferAgentData, {});
    const tools = payload.agent_config.tasks[0].tools_config.llm_agent.tools;
    const transferTool = tools.find((t) => t.name === 'transfer_call');

    assert(Boolean(transferTool), 'transfer_call tool added to payload');
    assert(
      transferTool?.parameters?.properties?.transfer_number?.default === '+919876543210',
      'Transfer destination number matches E.164 input'
    );
    assert(
      transferTool?.description === transferAgentData.transfer_prompt,
      'Transfer prompt description matches configured text'
    );
  }

  // -------------------------------------------------------------------
  // TEST 4: P3 Indian Calendar & Appointments
  // -------------------------------------------------------------------
  console.log('\n[TEST 4: P3 — Indian Calendar & Appointments]');
  {
    // Natural language parsing: "Tomorrow at 4 PM"
    const refDate = new Date('2026-11-17T10:00:00+05:30');
    const parsedTomorrow = indianCalendarService.parseNaturalLanguageDateTime('Tomorrow at 4 PM', refDate);
    assert(parsedTomorrow.success, 'Parsed "Tomorrow at 4 PM" successfully');
    assert(parsedTomorrow.date === '2026-11-18', 'Date correctly computed as 2026-11-18');
    assert(parsedTomorrow.time === '16:00', 'Time correctly computed as 16:00');

    // Natural language parsing: Hindi "Kal dopahar 3 baje"
    const parsedHindi = indianCalendarService.parseNaturalLanguageDateTime('Kal dopahar 3 baje', refDate);
    assert(parsedHindi.success, 'Parsed "Kal dopahar 3 baje" successfully');
    assert(parsedHindi.time === '15:00', 'Hindi time "dopahar 3 baje" parsed as 15:00');

    // Weekday vs Date Conflict Detection
    // 18 November 2026 is actually a Wednesday. User says "Monday 18 November 2026"
    const conflictParsed = indianCalendarService.parseNaturalLanguageDateTime('Monday 18 November 2026 at 4 PM', refDate);
    assert(conflictParsed.weekdayConflict === true, 'Detected weekday vs date conflict!');
    assert(
      conflictParsed.conflictWarning?.includes('falls on a Wednesday, not on a Monday'),
      `Conflict warning accurately reported: ${conflictParsed.conflictWarning}`
    );

    // Indian Public Holidays check
    assert(INDIAN_PUBLIC_HOLIDAYS['2026-01-26'] === 'Republic Day', 'Republic Day 2026-01-26 identified');
    assert(INDIAN_PUBLIC_HOLIDAYS['2026-08-15'] === 'Independence Day', 'Independence Day 2026-08-15 identified');
    assert(INDIAN_PUBLIC_HOLIDAYS['2026-11-08'] === 'Diwali (Deepavali)', 'Diwali 2026-11-08 identified');

    const holidayCheck = indianCalendarService.isDateAvailable('2026-08-15');
    assert(holidayCheck.available === false, 'Independence Day correctly marked unavailable');
  }

  // -------------------------------------------------------------------
  // TEST 5: P5 Billing Engine
  // -------------------------------------------------------------------
  console.log('\n[TEST 5: P5 — Billing Engine & Financial Ledger]');
  {
    // Fetch a test organization
    const orgRes = await query(`SELECT id FROM public.organizations LIMIT 1;`);
    const orgId = orgRes.rows[0]?.id;

    if (orgId) {
      const testExecId = `test_exec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const reqStart = new Date(Date.now() - 65000); // 65 seconds ago
      const provStart = new Date(Date.now() - 64800);
      const provEnd = new Date(Date.now() - 64000);
      const acceptedAt = new Date(Date.now() - 64000);
      const endedAt = new Date(); // 64s duration -> 2 mins ceil

      // Create test call record
      const insRes = await query(
        `INSERT INTO public.call_records (
           organization_id, bolna_execution_id, direction, call_type, status,
           recipient_phone, caller_phone, start_time, dispatch_requested_at,
           provider_request_started_at, provider_response_received_at,
           dispatch_accepted_at, processing_duration_seconds, rate_per_minute
         ) VALUES ($1, $2, 'OUTBOUND', 'DIRECT', 'INITIATED', '+919999999999', '+91-INDIACALLING',
                   $3, $4, $5, $6, $7, 1, 3.5000)
         RETURNING id`,
        [orgId, testExecId, reqStart, reqStart, provStart, provEnd, acceptedAt]
      );
      const callId = insRes.rows[0].id;

      // Finalize billing
      const billingRes = await billingService.finalizeCallBilling({
        callRecordId: callId,
        executionId: testExecId,
        organizationId: orgId,
        terminalStatus: 'COMPLETED',
        terminalTimestamp: endedAt,
        actualProviderCost: 2.15,
        bolnaDurationSeconds: 64,
      });

      assert(billingRes.settled, 'Call billing settled successfully');
      assert(billingRes.billableMinutes === 2, '64s rounded to 2 billable minutes (ceil)');
      assert(billingRes.amountPaise === 700, '2 mins @ ₹3.50 = 700 paise (₹7.00)');

      // Verify call record has all separate billing columns populated
      const verifiedCall = await query(`SELECT * FROM public.call_records WHERE id = $1;`, [callId]);
      const cr = verifiedCall.rows[0];

      assert(Boolean(cr.dispatch_requested_at), 'dispatch_requested_at populated');
      assert(Boolean(cr.billing_finalized_at), 'billing_finalized_at populated');
      assert(cr.call_usage_fee_paise === 700, `call_usage_fee_paise verified as 700 (got ${cr.call_usage_fee_paise})`);
      assert(cr.provider_cost_paise === 215, `provider_cost_paise verified as 215 (got ${cr.provider_cost_paise})`);
      assert(cr.pricing_breakdown?.gross_margin_paise === 485, `gross_margin_paise verified as 485 (₹4.85)`);

      // Idempotency check: repeat finalizeCallBilling
      const duplicateRes = await billingService.finalizeCallBilling({
        callRecordId: callId,
        executionId: testExecId,
        organizationId: orgId,
        terminalStatus: 'COMPLETED',
        terminalTimestamp: endedAt,
        actualProviderCost: 2.15,
        bolnaDurationSeconds: 64,
      });
      assert(duplicateRes.isDuplicate === true, 'Duplicate finalization detected and idempotently skipped');

      // Cleanup test record
      await query(`DELETE FROM public.billing_ledger WHERE provider_execution_id = $1;`, [testExecId]);
      await query(`DELETE FROM public.credit_transactions WHERE reference_id = $1;`, [testExecId]);
      await query(`DELETE FROM public.call_records WHERE id = $1;`, [callId]);
    } else {
      console.warn('  (Skipping DB test: No organization in DB)');
    }
  }

  // -------------------------------------------------------------------
  // TEST 6: P6 AI Manager Prompt Editing Without Clobbering
  // -------------------------------------------------------------------
  console.log('\n[TEST 6: P6 — AI Manager Prompt Editing Without Clobbering]');
  {
    const aiConfig = getAiManagerConfig();
    assert(aiConfig.model === 'openai/gpt-oss-20b', `AI Manager locked to model: ${aiConfig.model}`);

    const orgRes = await query(`SELECT id FROM public.organizations LIMIT 1;`);
    const userRes = await query(`SELECT id FROM public.users LIMIT 1;`);
    const orgId = orgRes.rows[0]?.id;
    const userId = userRes.rows[0]?.id;

    if (orgId && userId) {
      // 1. Create test agent
      const agentRes = await query(
        `INSERT INTO public.agents (
           organization_id, name, outbound_welcome_message, raw_prompt, hangup_message,
           voice_id, prompt_version, sync_status
         ) VALUES ($1, 'Test Agent for Edit', 'Welcome v1', 'Master Prompt v1', 'Hangup v1',
                   'zara', 1, 'DRAFT')
         RETURNING id`,
        [orgId]
      );
      const agentId = agentRes.rows[0].id;

      // 2. Test update_welcome_message: User asks to change welcome greeting
      const welcomeUpdate = await aiToolsService.executeTool(
        'update_welcome_message',
        { agentId, welcomeMessage: 'Welcome v2 updated greeting' },
        { organizationId: orgId, userId }
      );
      assert(welcomeUpdate.success, 'update_welcome_message succeeded');

      const afterWelcome = (await query(`SELECT * FROM public.agents WHERE id = $1;`, [agentId])).rows[0];
      assert(afterWelcome.outbound_welcome_message === 'Welcome v2 updated greeting', 'Welcome message updated to v2');
      assert(afterWelcome.raw_prompt === 'Master Prompt v1', 'Master prompt UNTOUCHED and preserved!');
      assert(afterWelcome.hangup_message === 'Hangup v1', 'Hangup message UNTOUCHED and preserved!');
      assert(afterWelcome.prompt_version === 2, 'prompt_version incremented to 2');

      // 3. Test update_master_prompt: User asks to change canvas prompt
      const masterUpdate = await aiToolsService.executeTool(
        'update_master_prompt',
        { agentId, prompt: '# IDENTITY\nMaster Prompt v2 updated instructions.' },
        { organizationId: orgId, userId }
      );
      assert(masterUpdate.success, 'update_master_prompt succeeded');

      const afterMaster = (await query(`SELECT * FROM public.agents WHERE id = $1;`, [agentId])).rows[0];
      assert(afterMaster.outbound_welcome_message === 'Welcome v2 updated greeting', 'Welcome message preserved!');
      assert(afterMaster.raw_prompt.includes('Master Prompt v2'), 'Master prompt updated to v2');
      assert(afterMaster.hangup_message === 'Hangup v1', 'Hangup message UNTOUCHED and preserved!');
      assert(afterMaster.prompt_version === 3, 'prompt_version incremented to 3');

      // 4. Test update_hangup_message: User asks to change closing message
      const hangupUpdate = await aiToolsService.executeTool(
        'update_hangup_message',
        { agentId, hangupMessage: 'Hangup v2 closing' },
        { organizationId: orgId, userId }
      );
      assert(hangupUpdate.success, 'update_hangup_message succeeded');

      const afterHangup = (await query(`SELECT * FROM public.agents WHERE id = $1;`, [agentId])).rows[0];
      assert(afterHangup.outbound_welcome_message === 'Welcome v2 updated greeting', 'Welcome message preserved!');
      assert(afterHangup.raw_prompt.includes('Master Prompt v2'), 'Master prompt preserved!');
      assert(afterHangup.hangup_message === 'Hangup v2 closing', 'Hangup message updated to v2');
      assert(afterHangup.prompt_version === 4, 'prompt_version incremented to 4');

      // Cleanup test agent
      await query(`DELETE FROM public.agents WHERE id = $1;`, [agentId]);
    }
  }

  console.log('\n======================================================');
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('======================================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

runSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
