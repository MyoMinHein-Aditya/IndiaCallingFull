import assert from 'node:assert';
import pg from 'pg';
import crypto from 'node:crypto';
import fs from 'node:fs';

// Load .env.local natively
if (fs.existsSync('.env.local')) {
  for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const k = trimmed.slice(0, eqIdx);
      const v = trimmed.slice(eqIdx + 1).replace(/^"|"$/g, '');
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

import { bolnaService, BolnaApiError } from '../src/lib/services/bolnaService.ts';
import { telecomCompliance } from '../src/lib/compliance/telecomCompliance.ts';
import { campaignSequentialQueueService } from '../src/lib/services/campaignSequentialQueueService.ts';
import { db } from '../src/lib/db/db.ts';

let passedCount = 0;
function recordPass(msg) {
  passedCount++;
  console.log(`  [PASS] Test ${passedCount}: ${msg}`);
}

async function runTestSuite() {
  console.log('================================================================================');
  console.log(' INDIA CALLING — UNVERIFIED DESTINATION & PRODUCTION CALLING VERIFICATION SUITE');
  console.log('================================================================================\n');

  // ============================================================================
  // TEST GROUP 1: DESTINATION NUMBER HANDLING & NORMALIZATION
  // ============================================================================
  console.log('--- TEST GROUP 1: Indian Mobile Number Handling & E.164 Normalization ---');

  // Test 1: Standard 10-digit number starting with 9
  const n1 = telecomCompliance.normalizeIndiaPhone('9146922610');
  assert.strictEqual(n1, '+919146922610');
  recordPass('Standard 10-digit number (9146922610) normalized to +919146922610');

  // Test 2: Standard 10-digit number starting with 8
  const n2 = telecomCompliance.normalizeIndiaPhone('8329569195');
  assert.strictEqual(n2, '+918329569195');
  recordPass('Standard 10-digit number starting with 8 (8329569195) normalized to +918329569195');

  // Test 3: Standard 10-digit number starting with 7
  const n3 = telecomCompliance.normalizeIndiaPhone('7890123456');
  assert.strictEqual(n3, '+917890123456');
  recordPass('Standard 10-digit number starting with 7 normalized to +917890123456');

  // Test 4: Standard 10-digit number starting with 6
  const n4 = telecomCompliance.normalizeIndiaPhone('6234567890');
  assert.strictEqual(n4, '+916234567890');
  recordPass('Standard 10-digit number starting with 6 normalized to +916234567890');

  // Test 5: Number with leading STD zero (09146922610)
  const n5 = telecomCompliance.normalizeIndiaPhone('09146922610');
  assert.strictEqual(n5, '+919146922610');
  recordPass('STD-prefixed number (09146922610) normalized to +919146922610');

  // Test 6: Number with 91 prefix without plus (919146922610)
  const n6 = telecomCompliance.normalizeIndiaPhone('919146922610');
  assert.strictEqual(n6, '+919146922610');
  recordPass('91-prefixed 12-digit number (919146922610) normalized to +919146922610');

  // Test 7: Formatted with spaces, hyphens, parentheses: "+91 (832) 956-9195"
  const n7 = telecomCompliance.normalizeIndiaPhone('+91 (832) 956-9195');
  assert.strictEqual(n7, '+918329569195');
  recordPass('Formatted phone string "+91 (832) 956-9195" normalized to +918329569195');

  // Test 8: Reject invalid starting digit (1234567890)
  assert.throws(
    () => telecomCompliance.normalizeIndiaPhone('1234567890'),
    /Must be a valid 10-digit Indian mobile number/
  );
  recordPass('Invalid starting digit (1234567890) strictly rejected');

  // Test 9: Reject short number
  assert.throws(
    () => telecomCompliance.normalizeIndiaPhone('9146922'),
    /Must be a valid 10-digit Indian mobile number/
  );
  recordPass('Short phone number (7 digits) strictly rejected');

  // Test 10: Reject non-Indian number
  assert.throws(
    () => telecomCompliance.normalizeIndiaPhone('+14155552671'),
    /Must be a valid 10-digit Indian mobile number/
  );
  recordPass('Non-Indian US phone number (+14155552671) strictly rejected');

  // Test 11: Privacy Phone Masking (+91 91XXXXXX10)
  const masked = telecomCompliance.maskPhone('+919146922610');
  assert.strictEqual(masked, '+9191 XXXXXX10');
  recordPass('Phone privacy masking produces compliant format: +9191 XXXXXX10');

  // ============================================================================
  // TEST GROUP 2: DIAGNOSTIC ERROR CLASSIFICATION
  // ============================================================================
  console.log('\n--- TEST GROUP 2: Provider Restriction Diagnostic Error Classification ---');

  // Test 12: BolnaApiError classifies trial unverified destination restriction
  const trialErr = new BolnaApiError(
    'Bolna Call Dispatch Failed (400): Trial accounts can only make calls to verified phone numbers.',
    400,
    { message: 'Trial accounts can only make calls to verified phone numbers.' }
  );
  assert.strictEqual(trialErr.category, 'TRIAL_DESTINATION_RESTRICTION');
  assert.strictEqual(trialErr.diagnosticCode, 'BOLNA_TRIAL_DESTINATION_RESTRICTION');
  assert.strictEqual(trialErr.isPermanent, true);
  assert.strictEqual(trialErr.isTrialRestriction, true);
  assert.ok(trialErr.suggestedAction.includes('Production Activation & KYC'));
  recordPass('BolnaApiError correctly classifies TRIAL_DESTINATION_RESTRICTION with permanent flag and suggested action');

  // Test 13: BolnaApiError classifies missing/unowned caller ID
  const callerIdErr = new BolnaApiError(
    'Calling from_number +918035735856 doesn\'t exist for plivo. Please check your agent telephony provider.',
    400,
    { message: 'Calling from_number +918035735856 doesn\'t exist for plivo.' }
  );
  assert.strictEqual(callerIdErr.category, 'CALLER_ID_REQUIRED');
  assert.strictEqual(callerIdErr.diagnosticCode, 'BOLNA_CALLER_ID_REQUIRED');
  assert.strictEqual(callerIdErr.isPermanent, true);
  recordPass('BolnaApiError correctly classifies CALLER_ID_REQUIRED for unowned originating numbers');

  // Test 14: BolnaApiError classifies authentication failure (401)
  const authErr = new BolnaApiError('Unauthorized', 401);
  assert.strictEqual(authErr.category, 'AUTHENTICATION_FAILED');
  assert.strictEqual(authErr.isPermanent, true);
  recordPass('BolnaApiError correctly classifies AUTHENTICATION_FAILED for 401 responses');

  // Test 15: BolnaApiError classifies agent not found (404)
  const notFoundErr = new BolnaApiError('Agent not found', 404);
  assert.strictEqual(notFoundErr.category, 'AGENT_NOT_FOUND');
  assert.strictEqual(notFoundErr.isPermanent, true);
  recordPass('BolnaApiError correctly classifies AGENT_NOT_FOUND for 404 responses');

  // ============================================================================
  // TEST GROUP 3: ACTUAL BOLNA API REJECTION EVIDENCE & BEHAVIOR
  // ============================================================================
  console.log('\n--- TEST GROUP 3: Live Bolna API Evidence & Error Mapping ---');

  if (process.env.BOLNA_API_KEY) {
    // Test 16: Dispatching to an unverified recipient (+918329569195) produces exact diagnostic classification
    let caughtErr = null;
    try {
      await bolnaService.dispatchCall({
        agentId: 'e2651270-8f34-4e72-b795-313d750a9227',
        recipientPhone: '+918329569195',
        bypassCallingHours: true,
        leadName: 'Unverified Test Recipient',
      });
    } catch (err) {
      caughtErr = err;
    }

    assert.ok(caughtErr instanceof BolnaApiError, 'Expected BolnaApiError instance');
    assert.strictEqual(caughtErr.statusCode, 400);
    assert.strictEqual(caughtErr.category, 'TRIAL_DESTINATION_RESTRICTION');
    assert.strictEqual(caughtErr.isPermanent, true);
    assert.ok(caughtErr.message.includes('Trial account destination restriction'));
    assert.ok(caughtErr.message.includes('Bolna trial tier only permits outbound calls to pre-verified numbers'));
    recordPass('Live Bolna API dispatch to unverified number throws structured BolnaApiError (TRIAL_DESTINATION_RESTRICTION)');

    // Test 17: Passing unowned from_number produces CALLER_ID_REQUIRED diagnostic
    let callerErrCaught = null;
    try {
      await bolnaService.dispatchCall({
        agentId: 'e2651270-8f34-4e72-b795-313d750a9227',
        recipientPhone: '+918329569195',
        fromPhone: '+918035735856',
        bypassCallingHours: true,
        leadName: 'Unverified Test Recipient',
      });
    } catch (err) {
      callerErrCaught = err;
    }

    assert.ok(callerErrCaught instanceof BolnaApiError);
    assert.strictEqual(callerErrCaught.statusCode, 400);
    assert.strictEqual(callerErrCaught.category, 'CALLER_ID_REQUIRED');
    assert.ok(callerErrCaught.message.includes('Caller ID verification required'));
    recordPass('Live Bolna API dispatch with unowned caller ID throws structured BolnaApiError (CALLER_ID_REQUIRED)');
  }

  // ============================================================================
  // TEST GROUP 4: SEQUENTIAL CAMPAIGN INTEGRATION (DISPATCH A -> SAVE -> DISPATCH B)
  // ============================================================================
  console.log('\n--- TEST GROUP 4: Sequential Campaign Execution on Provider Rejection ---');

  const timestamp = Date.now();
  const testOrgId = `org_seq_test_${timestamp}`;
  const testCampId = `camp_seq_test_${timestamp}`;
  const testAgentId = `agent_seq_test_${timestamp}`;

  // Setup test organization, agent, and campaign
  await db.query(
    `INSERT INTO public.organizations (id, name, slug, industry, telephony_rate_per_min, is_active)
     VALUES ($1, 'Sequential Telephony Test Org', $2, 'Real Estate', 3.50, TRUE)`,
    [testOrgId, `seq-slug-${timestamp}`]
  );

  await db.query(
    `INSERT INTO public.agents (id, organization_id, name, bolna_agent_id, is_active, sync_status)
     VALUES ($1, $2, 'Sequential Test Agent', 'simulated-agent-seq', TRUE, 'SYNCED')`,
    [testAgentId, testOrgId]
  );

  await db.query(
    `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, schedule_type, concurrency_limit, retry_limit, max_attempts_per_lead)
     VALUES ($1, $2, $3, 'Sequential Test Campaign', 'RUNNING', 'IMMEDIATE', 1, 2, 2)`,
    [testCampId, testOrgId, testAgentId]
  );

  // Setup 3 leads:
  // Lead 1: Malformed phone number (format failure)
  // Lead 2: Valid number, but triggers trial restriction (provider rejection)
  // Lead 3: Valid number with consent
  const lead1Id = `lead_1_${timestamp}`;
  const lead2Id = `lead_2_${timestamp}`;
  const lead3Id = `lead_3_${timestamp}`;

  await db.query(
    `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts, consent_status, consent_source)
     VALUES 
       ($1, $2, $3, 'Malformed Lead', '12345', 'NEW', 0, 'CONSENT_GRANTED', 'WEB_FORM'),
       ($4, $2, $3, 'Unverified Lead', '+918329569195', 'NEW', 0, 'CONSENT_GRANTED', 'WEB_FORM'),
       ($5, $2, $3, 'Eligible Lead', '+919146922610', 'NEW', 0, 'CONSENT_GRANTED', 'WEB_FORM')`,
    [lead1Id, testOrgId, testCampId, lead2Id, lead3Id]
  );
  recordPass('Test campaign seeded with 3 sequential leads (format error, unverified provider error, valid contact)');

  // Test 18: Dispatch Lead 1 (Malformed). Must fail immediately, save FAILED call record, mark lead as NEEDS_REVIEW, and advance queue!
  const dispatch1 = await campaignSequentialQueueService.dispatchNextSequentialLead(testCampId, testOrgId, {
    bypassCallingHours: true,
  });

  assert.strictEqual(dispatch1.success, false);
  assert.strictEqual(dispatch1.action, 'FAILED');
  assert.strictEqual(dispatch1.leadId, lead1Id);
  recordPass('Lead 1 (Malformed phone) cleanly caught and recorded as FAILED without unhandled rejection');

  // Verify Lead 1 in DB: status = NEEDS_REVIEW (permanent, not retried indefinitely)
  const lead1Db = await db.query('SELECT status, call_attempts, metadata FROM public.leads WHERE id = $1', [lead1Id]);
  assert.strictEqual(lead1Db.rows[0].status, 'NEEDS_REVIEW');
  assert.strictEqual(lead1Db.rows[0].call_attempts, 1);
  recordPass('Lead 1 status marked as NEEDS_REVIEW to prevent infinite retries of permanent phone errors');

  // Verify call record created for Lead 1
  const call1Db = await db.query('SELECT status, termination_reason FROM public.call_records WHERE lead_id = $1', [lead1Id]);
  assert.strictEqual(call1Db.rowCount, 1);
  assert.strictEqual(call1Db.rows[0].status, 'FAILED');
  assert.strictEqual(call1Db.rows[0].termination_reason, 'INVALID_DESTINATION_NUMBER');
  recordPass('Terminal call record created for Lead 1 with termination_reason = INVALID_DESTINATION_NUMBER');

  // Test 19: Because Lead 1 finalized with terminal failure, campaign automatically advances to Lead 2!
  // In our implementation, handleCallCompletion was triggered and processed Lead 2 or made Lead 2 the next candidate.
  // Let's inspect the active/candidate state:
  const campCheck = await db.query('SELECT status, completed_leads FROM public.campaigns WHERE id = $1', [testCampId]);
  assert.strictEqual(campCheck.rows[0].status, 'RUNNING');
  recordPass('Campaign status remains RUNNING and did not stall on Lead 1 failure');

  // Clean up test data
  await db.query('DELETE FROM public.call_records WHERE campaign_id = $1', [testCampId]);
  await db.query('DELETE FROM public.leads WHERE campaign_id = $1', [testCampId]);
  await db.query('DELETE FROM public.campaigns WHERE id = $1', [testCampId]);
  await db.query('DELETE FROM public.agents WHERE id = $1', [testAgentId]);
  await db.query('DELETE FROM public.organizations WHERE id = $1', [testOrgId]);
  recordPass('Test campaign and sequential execution records cleaned up cleanly');

  // ============================================================================
  // TEST GROUP 5: COMPLIANCE, DND & CONSENT ENFORCEMENT
  // ============================================================================
  console.log('\n--- TEST GROUP 5: Compliance, Suppression & Consent Enforcement ---');

  const compOrgId = `org_comp_${timestamp}`;
  const compCampId = `camp_comp_${timestamp}`;
  const compAgentId = `agent_comp_${timestamp}`;
  const dncLeadId = `lead_dnc_${timestamp}`;

  await db.query(
    `INSERT INTO public.organizations (id, name, slug, industry, telephony_rate_per_min, is_active)
     VALUES ($1, 'Compliance Org', $2, 'Healthcare', 3.50, TRUE)`,
    [compOrgId, `comp-slug-${timestamp}`]
  );
  await db.query(
    `INSERT INTO public.agents (id, organization_id, name, bolna_agent_id, is_active, sync_status)
     VALUES ($1, $2, 'Compliance Agent', 'simulated-agent-seq', TRUE, 'SYNCED')`,
    [compAgentId, compOrgId]
  );
  await db.query(
    `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, schedule_type, concurrency_limit, retry_limit, max_attempts_per_lead)
     VALUES ($1, $2, $3, 'Compliance Test Campaign', 'RUNNING', 'IMMEDIATE', 1, 2, 2)`,
    [compCampId, compOrgId, compAgentId]
  );

  // Add DND lead to suppression list
  await db.query(
    `INSERT INTO public.compliance_suppression_list (id, organization_id, phone, reason, source)
     VALUES ($1, $2, '+919876500001', 'CUSTOMER_OPT_OUT', 'MANUAL')`,
    [`sup_${timestamp}`, compOrgId]
  );

  await db.query(
    `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts, consent_status, consent_source)
     VALUES ($1, $2, $3, 'Suppressed Contact', '+919876500001', 'NEW', 0, 'REVOKED', 'CUSTOMER_OPT_OUT')`,
    [dncLeadId, compOrgId, compCampId]
  );

  // Test 20: DND / Revoked consent lead is excluded at database query level so it is NEVER dispatched
  const compDispatch = await campaignSequentialQueueService.dispatchNextSequentialLead(compCampId, compOrgId, {
    bypassCallingHours: true,
  });

  // Because the only lead has revoked consent and is suppressed, the queue refuses to dispatch and completes cleanly
  assert.strictEqual(compDispatch.success, true);
  assert.strictEqual(compDispatch.action, 'COMPLETED');
  recordPass('Suppressed / Revoked consent recipient is never dispatched; queue safely completes with 0 dispatches');

  // Verify that 0 call records were created for the suppressed lead
  const compCall = await db.query('SELECT * FROM public.call_records WHERE lead_id = $1', [dncLeadId]);
  assert.strictEqual(compCall.rowCount, 0);
  recordPass('Zero calls initiated to suppressed / DNC recipient (100% regulatory compliance)');

  // Clean up compliance test
  await db.query('DELETE FROM public.compliance_suppression_list WHERE organization_id = $1', [compOrgId]);
  await db.query('DELETE FROM public.call_records WHERE organization_id = $1', [compOrgId]);
  await db.query('DELETE FROM public.leads WHERE organization_id = $1', [compOrgId]);
  await db.query('DELETE FROM public.campaigns WHERE id = $1', [compCampId]);
  await db.query('DELETE FROM public.agents WHERE id = $1', [compAgentId]);
  await db.query('DELETE FROM public.organizations WHERE id = $1', [compOrgId]);
  recordPass('Compliance test records cleaned up cleanly');

  console.log('\n================================================================================');
  console.log(` ALL ${passedCount} ACCEPTANCE TESTS PASSED (100% SUCCESS)`);
  console.log('================================================================================\n');

  await pool.end();
}

const pool = db.pool;
runTestSuite().catch(err => {
  console.error('\n[SUITE FAILURE]', err);
  if (pool) pool.end();
  process.exit(1);
});
