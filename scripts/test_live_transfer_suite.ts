import * as fs from 'fs';
import * as path from 'path';

// Load env
const envContent = fs.readFileSync(path.resolve(process.cwd(), '.env.local'), 'utf8');
for (const line of envContent.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eqIdx = trimmed.indexOf('=');
  if (eqIdx !== -1) {
    const k = trimmed.substring(0, eqIdx).trim();
    const v = trimmed.substring(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    process.env[k] = v;
  }
}

import { buildBolnaAgentPayload } from '../src/lib/services/bolnaService';
import { callSyncService } from '../src/lib/services/callSyncService';
import { callHistoryService } from '../src/lib/services/callHistoryService';
import { query } from '../src/lib/db/db';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, details?: any) {
  if (condition) {
    console.log(`  ✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${testName}`, details ? details : '');
    failed++;
  }
}

async function runTestSuite() {
  console.log('================================================================');
  console.log('  INDIA CALLING — COMPREHENSIVE LIVE CALL TRANSFER TEST SUITE   ');
  console.log('================================================================\n');

  // ----------------------------------------------------------------
  // TEST 1: Agent Transfer Disabled Payload
  // ----------------------------------------------------------------
  console.log('--- TEST 1: Transfer Disabled Payload Generation ---');
  const disabledPayload = buildBolnaAgentPayload(
    { name: 'Agent Disabled', transferEnabled: false },
    { name: 'NexuxStudio' }
  );
  const task0Disabled = disabledPayload.agent_config?.tasks?.[0];
  const disabledApiTools = task0Disabled?.tools_config?.api_tools;
  const disabledPrompt = disabledPayload.agent_prompts?.task_1?.system_prompt || '';

  assert(
    !disabledApiTools || !disabledApiTools.tools || disabledApiTools.tools.length === 0,
    'Transfer disabled payload does not include transfer_call in api_tools'
  );
  assert(
    !disabledPrompt.includes('transfer_call({'),
    'Prompt does not instruct LLM to invoke transfer_call when transfer is disabled'
  );

  // ----------------------------------------------------------------
  // TEST 2: Agent Transfer Enabled with E.164 Phone
  // ----------------------------------------------------------------
  console.log('\n--- TEST 2: Transfer Enabled with Valid E.164 Phone ---');
  const enabledPayload = buildBolnaAgentPayload(
    {
      name: 'Agent Transfer Phone',
      transferEnabled: true,
      transferDestination: '+919146922610',
      transferDestinationType: 'phone',
      transferPrompt: 'If customer requests human advisor, transfer immediately.',
      transferPreToolMessage: 'Connecting you to our senior executive. Please hold.',
    },
    { name: 'NexuxStudio' }
  );
  const task0Enabled = enabledPayload.agent_config?.tasks?.[0];
  const apiToolsEnabled = task0Enabled?.tools_config?.api_tools;
  const transferTool = apiToolsEnabled?.tools?.find((t: any) => t.name === 'transfer_call');
  const transferParams = apiToolsEnabled?.tools_params?.transfer_call;
  const promptEnabled = enabledPayload.agent_prompts?.task_1?.system_prompt || '';

  assert(Boolean(transferTool), 'transfer_call tool is registered in api_tools.tools');
  assert(
    transferTool?.parameters?.properties?.call_sid?.type === 'string' &&
    transferTool?.parameters?.required?.includes('call_sid'),
    'transfer_call tool requires call_sid parameter'
  );
  assert(
    transferParams?.param?.call_transfer_number === '+919146922610',
    'transfer_call tools_params maps call_transfer_number to +919146922610'
  );
  assert(
    transferParams?.param?.call_sid === '%(call_sid)s',
    'transfer_call tools_params uses %(call_sid)s python interpolation'
  );
  assert(
    promptEnabled.includes('MANDATORY LIVE CALL TRANSFER & HUMAN ESCALATION PROTOCOL') &&
    promptEnabled.includes('STRICT 3-STEP EXECUTION & FALLBACK PROTOCOL') &&
    promptEnabled.includes('Step 1: Deliver Spoken Pre-Transfer Announcement') &&
    promptEnabled.includes('Step 2: Immediate Tool Invocation') &&
    promptEnabled.includes('Step 3: Transfer Failure Fallback'),
    'System prompt enforces strict 3-step transfer execution protocol'
  );

  // ----------------------------------------------------------------
  // TEST 3: Agent Transfer Enabled with SIP Trunk Destination
  // ----------------------------------------------------------------
  console.log('\n--- TEST 3: Transfer Enabled with SIP Trunk Destination ---');
  const sipPayload = buildBolnaAgentPayload(
    {
      name: 'Agent Transfer SIP',
      transferEnabled: true,
      transferDestination: 'sip:support@sip.indiacalling.ai',
      transferDestinationType: 'sip',
    },
    { name: 'NexuxStudio' }
  );
  const sipApiTools = sipPayload.agent_config?.tasks?.[0]?.tools_config?.api_tools;
  assert(
    sipApiTools?.tools_params?.transfer_call?.param?.call_transfer_number === 'sip:support@sip.indiacalling.ai',
    'SIP URI correctly populated in call_transfer_number'
  );

  // ----------------------------------------------------------------
  // TEST 4: Destination Phone & SIP Validation
  // ----------------------------------------------------------------
  console.log('\n--- TEST 4: Destination Phone & SIP Validation ---');
  const isE164 = (num: string) => /^\+[1-9]\d{6,14}$/.test(num);
  const isSip = (uri: string) => /^sips?:[a-zA-Z0-9_.!~*'();&=+$,%#-]+@[a-zA-Z0-9_.-]+/.test(uri);

  assert(isE164('+919146922610'), 'Valid E.164 phone number passes validation');
  assert(!isE164('1234'), 'Short invalid phone number is rejected');
  assert(!isE164('invalid-phone-num'), 'Alphanumeric invalid phone number is rejected');
  assert(!isE164('09146922610'), 'Local 0-prefixed number without plus is rejected (requires international E.164)');
  assert(isSip('sip:support@sip.indiacalling.ai'), 'Valid SIP URI passes validation');
  assert(!isSip('invalid-sip-string'), 'Malformed SIP URI is rejected');

  // ----------------------------------------------------------------
  // TEST 5: Stage 1 — AI Transfer Request (REQUESTED)
  // ----------------------------------------------------------------
  console.log('\n--- TEST 5: State Machine Stage 1 — AI Transfer Request (REQUESTED) ---');
  const testCallId = `test_transfer_${Date.now()}`;
  const stage1ExecutionId = `exec_test_stage1_${Date.now()}`;

  await query(`
    INSERT INTO public.call_records (
      id, organization_id, agent_id, bolna_execution_id,
      recipient_phone, status, transfer_status, transfer_destination
    ) VALUES (
      $1, 'org_1794513153100_wni8a2', 'agent_1794991316776_nabot', $2,
      '+919876543210', 'IN_PROGRESS', 'NOT_REQUESTED', '+919146922610'
    )
  `, [testCallId, stage1ExecutionId]);

  const stage1Execution = {
    id: stage1ExecutionId,
    execution_id: stage1ExecutionId,
    agent_id: 'agent_1794991316776_nabot',
    status: 'in-progress',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    recording_url: 'https://cdn.bolna.ai/recordings/test.wav',
    transcript: 'User: Connect me to sales. Assistant: Connecting you right now.',
    conversation_time: 15,
    telephony_data: {
      to_number: '+919876543210',
      duration: 15,
      recording_url: 'https://cdn.bolna.ai/recordings/test.wav',
    },
    extracted_data: {
      transfer_call: {
        reason: 'Customer requested human supervisor',
      },
    },
    transcripts: [
      { speaker: 'human', text: 'I want to speak with a manager' },
      { speaker: 'assistant', text: 'Sure, connecting you to a manager.' },
    ],
  };

  const syncResult1 = await callSyncService.syncExecution(stage1ExecutionId, stage1Execution, {
    organizationId: 'org_1794513153100_wni8a2',
  });

  const checkDb1 = await query(`SELECT transfer_status, transfer_destination FROM public.call_records WHERE id = $1`, [testCallId]);
  assert(
    syncResult1.transferStatus === 'REQUESTED' || checkDb1.rows[0]?.transfer_status === 'REQUESTED',
    'Stage 1 correctly evaluated to REQUESTED when transfer tool is detected in extraction',
    { syncResultStatus: syncResult1.transferStatus, dbStatus: checkDb1.rows[0]?.transfer_status }
  );

  // ----------------------------------------------------------------
  // TEST 6: Stage 2 — Provider Transfer Initiation (INITIATED)
  // ----------------------------------------------------------------
  console.log('\n--- TEST 6: State Machine Stage 2 — Provider Handoff (INITIATED) ---');
  const stage2Execution = {
    ...stage1Execution,
    telephony_data: {
      ...stage1Execution.telephony_data,
      transfer_call_data: {
        status: 'in-progress',
        to_number: '+919146922610',
      },
    },
  };

  const syncResult2 = await callSyncService.syncExecution(stage1ExecutionId, stage2Execution, {
    organizationId: 'org_1794513153100_wni8a2',
  });

  const checkDb2 = await query(`SELECT transfer_status FROM public.call_records WHERE id = $1`, [testCallId]);
  assert(
    syncResult2.transferStatus === 'INITIATED' || checkDb2.rows[0]?.transfer_status === 'INITIATED',
    'Stage 2 correctly evaluated to INITIATED when provider transfer is in-progress',
    { syncResultStatus: syncResult2.transferStatus, dbStatus: checkDb2.rows[0]?.transfer_status }
  );

  // ----------------------------------------------------------------
  // TEST 7: Stage 3 — Successful Bridge Completion (TRANSFERRED)
  // ----------------------------------------------------------------
  console.log('\n--- TEST 7: State Machine Stage 3 — Destination Answered (TRANSFERRED) ---');
  const stage3Execution = {
    ...stage1Execution,
    status: 'completed',
    conversation_duration: 52,
    telephony_data: {
      ...stage1Execution.telephony_data,
      duration: 52,
      termination_reason: 'destination_hung_up',
      transfer_call_data: {
        status: 'completed',
        duration: 52,
        to_number: '+919146922610',
        provider_call_id: 'CA_PLIVO_BRIDGE_99182',
        termination_reason: 'destination_hung_up',
      },
    },
  };

  const syncResult3 = await callSyncService.syncExecution(stage1ExecutionId, stage3Execution, {
    organizationId: 'org_1794513153100_wni8a2',
  });

  const checkDb3 = await query(`SELECT transfer_status, provider_metadata FROM public.call_records WHERE id = $1`, [testCallId]);
  assert(
    syncResult3.transferStatus === 'TRANSFERRED' && checkDb3.rows[0]?.transfer_status === 'TRANSFERRED',
    'Stage 3 correctly evaluated to TRANSFERRED upon verified provider completion',
    { syncResultStatus: syncResult3.transferStatus, dbStatus: checkDb3.rows[0]?.transfer_status }
  );
  assert(
    checkDb3.rows[0]?.provider_metadata?.transfer_call_data?.provider_call_id === 'CA_PLIVO_BRIDGE_99182',
    'Provider bridge leg ID and transfer duration persisted in metadata'
  );

  // ----------------------------------------------------------------
  // TEST 8: Failure Handling — Destination Busy (BUSY)
  // ----------------------------------------------------------------
  console.log('\n--- TEST 8: Failure Handling — Destination Busy ---');
  const busyCallId = `test_busy_${Date.now()}`;
  const busyExecId = `exec_busy_${Date.now()}`;
  await query(`
    INSERT INTO public.call_records (
      id, organization_id, agent_id, bolna_execution_id,
      recipient_phone, status, transfer_status, transfer_destination
    ) VALUES (
      $1, 'org_1794513153100_wni8a2', 'agent_1794991316776_nabot', $2,
      '+919876543210', 'IN_PROGRESS', 'NOT_REQUESTED', '+919146922610'
    )
  `, [busyCallId, busyExecId]);

  const busyExecution = {
    id: busyExecId,
    execution_id: busyExecId,
    agent_id: 'agent_1794991316776_nabot',
    status: 'completed',
    recording_url: 'https://cdn.bolna.ai/recordings/busy.wav',
    transcript: 'Destination busy',
    conversation_duration: 10,
    telephony_data: {
      to_number: '+919876543210',
      duration: 10,
      recording_url: 'https://cdn.bolna.ai/recordings/busy.wav',
      transfer_call_data: {
        status: 'busy',
        to_number: '+919146922610',
        termination_reason: 'destination_busy',
      },
    },
  };

  const busySync = await callSyncService.syncExecution(busyExecId, busyExecution, {
    organizationId: 'org_1794513153100_wni8a2',
  });
  const checkBusyDb = await query(`SELECT transfer_status FROM public.call_records WHERE id = $1`, [busyCallId]);

  assert(
    busySync.transferStatus === 'BUSY' && checkBusyDb.rows[0]?.transfer_status === 'BUSY',
    'Destination busy correctly recorded as BUSY without fake success'
  );

  // ----------------------------------------------------------------
  // TEST 9: Failure Handling — Destination No Answer (NO_ANSWER)
  // ----------------------------------------------------------------
  console.log('\n--- TEST 9: Failure Handling — Destination No Answer ---');
  const noAnsCallId = `test_noans_${Date.now()}`;
  const noAnsExecId = `exec_noans_${Date.now()}`;
  await query(`
    INSERT INTO public.call_records (
      id, organization_id, agent_id, bolna_execution_id,
      recipient_phone, status, transfer_status, transfer_destination
    ) VALUES (
      $1, 'org_1794513153100_wni8a2', 'agent_1794991316776_nabot', $2,
      '+919876543210', 'IN_PROGRESS', 'NOT_REQUESTED', '+919146922610'
    )
  `, [noAnsCallId, noAnsExecId]);

  const noAnsExecution = {
    id: noAnsExecId,
    execution_id: noAnsExecId,
    agent_id: 'agent_1794991316776_nabot',
    status: 'completed',
    recording_url: 'https://cdn.bolna.ai/recordings/noans.wav',
    transcript: 'No answer',
    conversation_duration: 25,
    telephony_data: {
      to_number: '+919876543210',
      duration: 25,
      recording_url: 'https://cdn.bolna.ai/recordings/noans.wav',
      transfer_call_data: {
        status: 'no-answer',
        to_number: '+919146922610',
        termination_reason: 'no_answer',
      },
    },
  };

  const noAnsSync = await callSyncService.syncExecution(noAnsExecId, noAnsExecution, {
    organizationId: 'org_1794513153100_wni8a2',
  });
  const checkNoAnsDb = await query(`SELECT transfer_status FROM public.call_records WHERE id = $1`, [noAnsCallId]);

  assert(
    noAnsSync.transferStatus === 'NO_ANSWER' && checkNoAnsDb.rows[0]?.transfer_status === 'NO_ANSWER',
    'Destination timeout/no-answer correctly recorded as NO_ANSWER'
  );

  // ----------------------------------------------------------------
  // TEST 10: Failure Handling — Provider Transfer Failure (FAILED)
  // ----------------------------------------------------------------
  console.log('\n--- TEST 10: Failure Handling — Provider Transfer Failure ---');
  const failCallId = `test_fail_${Date.now()}`;
  const failExecId = `exec_fail_${Date.now()}`;
  await query(`
    INSERT INTO public.call_records (
      id, organization_id, agent_id, bolna_execution_id,
      recipient_phone, status, transfer_status, transfer_destination
    ) VALUES (
      $1, 'org_1794513153100_wni8a2', 'agent_1794991316776_nabot', $2,
      '+919876543210', 'IN_PROGRESS', 'NOT_REQUESTED', '+919146922610'
    )
  `, [failCallId, failExecId]);

  const failExecution = {
    id: failExecId,
    execution_id: failExecId,
    agent_id: 'agent_1794991316776_nabot',
    status: 'completed',
    recording_url: 'https://cdn.bolna.ai/recordings/fail.wav',
    transcript: 'Transfer failed',
    conversation_duration: 12,
    telephony_data: {
      to_number: '+919876543210',
      duration: 12,
      recording_url: 'https://cdn.bolna.ai/recordings/fail.wav',
      transfer_call_data: {
        status: 'failed',
        to_number: '+919146922610',
        termination_reason: 'carrier_rejected_transfer',
      },
    },
  };

  const failSync = await callSyncService.syncExecution(failExecId, failExecution, {
    organizationId: 'org_1794513153100_wni8a2',
  });
  const checkFailDb = await query(`SELECT transfer_status FROM public.call_records WHERE id = $1`, [failCallId]);

  assert(
    failSync.transferStatus === 'FAILED' && checkFailDb.rows[0]?.transfer_status === 'FAILED',
    'Carrier/provider transfer failure correctly recorded as FAILED'
  );

  // ----------------------------------------------------------------
  // TEST 11: Webhook Idempotency Check
  // ----------------------------------------------------------------
  console.log('\n--- TEST 11: Webhook Idempotency ---');
  const syncResultDuplicate = await callSyncService.syncExecution(stage1ExecutionId, stage3Execution, {
    organizationId: 'org_1794513153100_wni8a2',
  });
  const countRes = await query(`SELECT COUNT(*) as cnt FROM public.call_records WHERE bolna_execution_id = $1`, [stage1ExecutionId]);
  assert(
    parseInt(countRes.rows[0]?.cnt, 10) === 1,
    'Duplicate webhook arrival preserves idempotent single call record'
  );
  assert(
    syncResultDuplicate.transferStatus === 'TRANSFERRED',
    'Duplicate webhook returns identical status without state corruption'
  );

  // ----------------------------------------------------------------
  // TEST 12: Call History API Query Filtering
  // ----------------------------------------------------------------
  console.log('\n--- TEST 12: Call History API Query Filtering ---');
  const transferredCalls = await callHistoryService.listCalls('org_1794513153100_wni8a2', {
    transferStatus: 'TRANSFERRED',
    limit: 5,
  });
  const hasTransferredRecord = transferredCalls.calls.some((c: any) => c.id === testCallId);
  assert(
    hasTransferredRecord,
    'callHistoryService.listCalls with transferStatus=TRANSFERRED returns the transferred call'
  );

  const callDetails = await callHistoryService.getCallDetails(testCallId, 'org_1794513153100_wni8a2');
  assert(
    callDetails?.transferStatus === 'TRANSFERRED' &&
    callDetails?.transferDestination === '+919146922610' &&
    callDetails?.transferData?.provider_call_id === 'CA_PLIVO_BRIDGE_99182',
    'callHistoryService.getCallDetails returns comprehensive transfer telemetry'
  );

  // Clean up test rows
  await query(`DELETE FROM public.call_records WHERE id IN ($1, $2, $3, $4)`, [
    testCallId,
    busyCallId,
    noAnsCallId,
    failCallId,
  ]);

  console.log('\n================================================================');
  console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTestSuite().catch(err => {
  console.error('Unhandled exception in test suite:', err);
  process.exit(1);
});
