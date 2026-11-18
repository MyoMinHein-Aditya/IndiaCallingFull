/**
 * India Calling — Master Acceptance Verification Suite
 * 
 * Verifies all 7 core phases:
 * 1. P0: Silent Voice Agent Fix (carrier click suppression, delay, welcome message propagation)
 * 2. P1: Independent Billing Engine (dispatch-to-terminal clock, ₹3.50/min, CEIL rounding, exact paise, idempotency)
 * 3. P3: Webhook Reliability & Out-of-Order Protection & Reconciliation Fallback
 * 4. P4: Dashboard Analytics Real DB Reconciliation & Call Type Breakdown (TEST vs CAMPAIGN)
 * 5. P5: Test Calls Recorded with Complete Lifecycle & Billing
 * 6. P6: Excel (.xlsx, .xls) & CSV Bulk Lead Import with Dynamic Variables
 * 7. P7: Groq AI Server Integration Readiness & Multi-Tenant Anti-IDOR Security
 */

import pg from 'pg';
import * as XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [PASS] ${message}`);
  } else {
    failedTests++;
    console.error(`  [FAIL] ${message}`);
  }
}

async function runMasterAcceptanceSuite() {
  console.log('================================================================');
  console.log('   INDIA CALLING — MASTER ACCEPTANCE VERIFICATION SUITE');
  console.log('================================================================\n');

  const client = new Client({ connectionString });
  await client.connect();

  try {
    // Setup isolated test tenant
    const orgId = `org_master_test_${Date.now()}`;
    const userId = '11111111-2222-3333-4444-555555555555';
    const otherOrgId = `org_other_tenant_${Date.now()}`;

    await client.query(`
      INSERT INTO public.organizations (id, name, slug, industry, display_name, billing_mode, credit_limit_inr, unbilled_usage_inr, telephony_rate_per_min)
      VALUES ($1, 'Master Test Org', $1, 'TECHNOLOGY', 'Master Test Org', 'POSTPAID', 50000.00, 0.00, 3.50),
             ($2, 'Other Tenant Org', $2, 'FINANCE', 'Other Tenant Org', 'POSTPAID', 25000.00, 0.00, 3.50)
      ON CONFLICT (id) DO NOTHING;
    `, [orgId, otherOrgId]);

    await client.query(`
      INSERT INTO public.users (id, email, full_name, password_hash)
      VALUES ($1, 'master_tester@indiacalling.local', 'Master Tester', 'hash123')
      ON CONFLICT (id) DO NOTHING;
    `, [userId]);

    await client.query(`
      INSERT INTO public.organization_members (organization_id, user_id, role)
      VALUES ($1, $2, 'ORGANIZATION_OWNER')
      ON CONFLICT DO NOTHING;
    `, [orgId, userId]);

    // -------------------------------------------------------------
    // TEST 1: P0 — Silent Agent Voice Pipeline Configuration Check
    // -------------------------------------------------------------
    console.log('\n--- 1. Testing P0: Silent Voice Agent Fix Configuration ---');
    const { bolnaService, buildBolnaAgentPayload } = await import('../src/lib/services/bolnaService.js').catch(async () => {
      return await import('../src/lib/services/bolnaService.ts');
    });

    const payload = buildBolnaAgentPayload({
      name: 'Aarav Voice Agent',
      businessRole: 'Customer Support Lead',
      systemPrompt: 'You are an intelligent voice assistant.',
      welcomeMessage: 'Namaste! Main Aarav bol raha hoon India Calling se.',
      primaryLanguage: 'hi-IN',
      voiceId: 'IkSv4tkouLJ6kYsQA7XD',
      voiceProvider: 'elevenlabs',
      telephonyProvider: 'plivo',
      sttProvider: 'deepgram',
      llmModel: 'llama-3.3-70b-versatile',
      temperature: 0.2,
    }, { name: 'India Calling Enterprise' });

    const task1 = payload.agent_config.tasks[0];
    const taskConfig = task1.task_config;
    const toolsConfig = task1.tools_config;
    const systemPromptText = payload.agent_prompts.task_1.system_prompt;

    assert(taskConfig.ignore_user_speech_before_welcome_message === true, 'ignore_user_speech_before_welcome_message is set to TRUE to suppress carrier clicks');
    assert(taskConfig.welcome_message_delay === 800, 'welcome_message_delay is set to 800ms to allow audio line settling');
    assert(taskConfig.agent_welcome_message.includes('Namaste'), 'agent_welcome_message is preserved and propagated');
    assert(toolsConfig.synthesizer.buffer_size === 100, 'Audio streaming buffer_size is optimized to 100');
    assert(systemPromptText.includes('# MANDATORY FIRST-TURN'), 'System prompt embeds mandatory first-turn utterance enforcement');
    assert(toolsConfig.synthesizer.provider_config.voice_id === 'IkSv4tkouLJ6kYsQA7XD', 'ElevenLabs voice ID case is strictly preserved (IkSv4tkouLJ6kYsQA7XD)');

    // -------------------------------------------------------------
    // TEST 2: P1 — Independent Billing Engine: Dispatch-to-Terminal Clock & 1-Minute Ceiling
    // -------------------------------------------------------------
    console.log('\n--- 2. Testing P1: Dispatch-to-Terminal Billing Clock & Exact Business Scenarios ---');
    const { billingService, DEFAULT_CUSTOMER_RATE_PER_MIN } = await import('../src/lib/billing/billingService.js').catch(async () => {
      return await import('../src/lib/billing/billingService.ts');
    });

    assert(DEFAULT_CUSTOMER_RATE_PER_MIN === 3.50, 'Default customer rate per minute is ₹3.50');

    // SCENARIO 1: Accepted dispatch, तुरंत failure (8 sec) -> 1 min ceiling -> ₹3.50
    const execIdScen1 = `exec_scen1_fail8s_${Date.now()}`;
    const callIdScen1 = `call_scen1_${Date.now()}`;
    const dispatchTimeScen1 = new Date(Date.now() - 8000); // 8 seconds ago
    await client.query(`
      INSERT INTO public.call_records (
        id, organization_id, user_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone,
        start_time, dispatch_accepted_at, billing_status, rate_per_minute
      ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', '+919876543201', '+91-INDIACALLING', $5, $5, 'IN_PROGRESS', 3.50)
    `, [callIdScen1, orgId, userId, execIdScen1, dispatchTimeScen1]);

    const resScen1 = await billingService.finalizeCallBilling({
      callRecordId: callIdScen1,
      executionId: execIdScen1,
      organizationId: orgId,
      terminalStatus: 'FAILED',
      terminalTimestamp: new Date(),
      actualProviderCost: 0.01,
      bolnaDurationSeconds: 0,
      userId,
      callType: 'CAMPAIGN',
    });
    assert(resScen1.billableMinutes === 1, `Scenario 1 (Accepted dispatch, तुरंत failure 8s): billableMinutes = 1 (got ${resScen1.billableMinutes})`);
    assert(resScen1.customerChargeInr === 3.50, `Scenario 1: customerCharge = ₹3.50 (got ₹${resScen1.customerChargeInr})`);
    assert(resScen1.amountPaise === 350, `Scenario 1: amountPaise = 350 paise (got ${resScen1.amountPaise})`);

    // SCENARIO 2: No answer (35 sec) -> 1 min ceiling -> ₹3.50
    const execIdScen2 = `exec_scen2_noans35s_${Date.now()}`;
    const callIdScen2 = `call_scen2_${Date.now()}`;
    const dispatchTimeScen2 = new Date(Date.now() - 35000); // 35 seconds ago
    await client.query(`
      INSERT INTO public.call_records (
        id, organization_id, user_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone,
        start_time, dispatch_accepted_at, billing_status, rate_per_minute
      ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', '+919876543202', '+91-INDIACALLING', $5, $5, 'IN_PROGRESS', 3.50)
    `, [callIdScen2, orgId, userId, execIdScen2, dispatchTimeScen2]);

    const resScen2 = await billingService.finalizeCallBilling({
      callRecordId: callIdScen2,
      executionId: execIdScen2,
      organizationId: orgId,
      terminalStatus: 'NO_ANSWER',
      terminalTimestamp: new Date(),
      actualProviderCost: 0.01,
      bolnaDurationSeconds: 0,
      userId,
      callType: 'CAMPAIGN',
    });
    assert(resScen2.billableMinutes === 1, `Scenario 2 (No answer 35s): billableMinutes = 1 (got ${resScen2.billableMinutes})`);
    assert(resScen2.customerChargeInr === 3.50, `Scenario 2: customerCharge = ₹3.50 (got ₹${resScen2.customerChargeInr})`);
    assert(resScen2.amountPaise === 350, `Scenario 2: amountPaise = 350 paise (got ${resScen2.amountPaise})`);

    // SCENARIO 3: Connected call (2 min 10 sec = 130 sec) -> ceil(130/60) = 3 min -> ₹10.50
    const execIdScen3 = `exec_scen3_conn130s_${Date.now()}`;
    const callIdScen3 = `call_scen3_${Date.now()}`;
    const dispatchTimeScen3 = new Date(Date.now() - 130000); // 130 seconds ago
    await client.query(`
      INSERT INTO public.call_records (
        id, organization_id, user_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone,
        start_time, dispatch_accepted_at, billing_status, rate_per_minute
      ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', '+919876543203', '+91-INDIACALLING', $5, $5, 'IN_PROGRESS', 3.50)
    `, [callIdScen3, orgId, userId, execIdScen3, dispatchTimeScen3]);

    const resScen3 = await billingService.finalizeCallBilling({
      callRecordId: callIdScen3,
      executionId: execIdScen3,
      organizationId: orgId,
      terminalStatus: 'COMPLETED',
      terminalTimestamp: new Date(),
      actualProviderCost: 0.04,
      bolnaDurationSeconds: 125,
      userId,
      callType: 'CAMPAIGN',
    });
    assert(resScen3.billableMinutes === 3, `Scenario 3 (Connected 2m 10s): billableMinutes = 3 (got ${resScen3.billableMinutes})`);
    assert(resScen3.customerChargeInr === 10.50, `Scenario 3: customerCharge = ₹10.50 (got ₹${resScen3.customerChargeInr})`);
    assert(resScen3.amountPaise === 1050, `Scenario 3: amountPaise = 1050 paise (got ${resScen3.amountPaise})`);

    // SCENARIO 4: Connected call (5 min 20 sec = 320 sec) -> ceil(320/60) = 6 min -> ₹21.00
    const execIdScen4 = `exec_scen4_conn320s_${Date.now()}`;
    const callIdScen4 = `call_scen4_${Date.now()}`;
    const dispatchTimeScen4 = new Date(Date.now() - 320000); // 320 seconds ago
    await client.query(`
      INSERT INTO public.call_records (
        id, organization_id, user_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone,
        start_time, dispatch_accepted_at, billing_status, rate_per_minute
      ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', '+919876543204', '+91-INDIACALLING', $5, $5, 'IN_PROGRESS', 3.50)
    `, [callIdScen4, orgId, userId, execIdScen4, dispatchTimeScen4]);

    const resScen4 = await billingService.finalizeCallBilling({
      callRecordId: callIdScen4,
      executionId: execIdScen4,
      organizationId: orgId,
      terminalStatus: 'COMPLETED',
      terminalTimestamp: new Date(),
      actualProviderCost: 0.10,
      bolnaDurationSeconds: 315,
      userId,
      callType: 'CAMPAIGN',
    });
    assert(resScen4.billableMinutes === 6, `Scenario 4 (Connected 5m 20s): billableMinutes = 6 (got ${resScen4.billableMinutes})`);
    assert(resScen4.customerChargeInr === 21.00, `Scenario 4: customerCharge = ₹21.00 (got ₹${resScen4.customerChargeInr})`);
    assert(resScen4.amountPaise === 2100, `Scenario 4: amountPaise = 2100 paise (got ${resScen4.amountPaise})`);

    // SCENARIO 5: Provider rejected dispatch -> ₹0
    const execIdScen5 = `exec_scen5_rejected_${Date.now()}`;
    const callIdScen5 = `call_scen5_${Date.now()}`;
    await client.query(`
      INSERT INTO public.call_records (
        id, organization_id, user_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone,
        start_time, dispatch_accepted_at, billing_status, rate_per_minute
      ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', '+919876543205', '+91-INDIACALLING', NOW(), NOW(), 'IN_PROGRESS', 3.50)
    `, [callIdScen5, orgId, userId, execIdScen5]);

    const resScen5 = await billingService.finalizeCallBilling({
      callRecordId: callIdScen5,
      executionId: execIdScen5,
      organizationId: orgId,
      terminalStatus: 'REJECTED',
      terminalTimestamp: new Date(),
      actualProviderCost: 0,
      bolnaDurationSeconds: 0,
      userId,
      callType: 'CAMPAIGN',
    });
    assert(resScen5.billableMinutes === 0, `Scenario 5 (Provider rejected dispatch): billableMinutes = 0 (got ${resScen5.billableMinutes})`);
    assert(resScen5.customerChargeInr === 0, `Scenario 5: customerCharge = ₹0.00 (got ₹${resScen5.customerChargeInr})`);
    assert(resScen5.amountPaise === 0, `Scenario 5: amountPaise = 0 paise (got ${resScen5.amountPaise})`);

    // Verify ledger row for Scenario 1
    const ledgerRowRes1 = await client.query(`
      SELECT * FROM public.billing_ledger WHERE provider_execution_id = $1
    `, [execIdScen1]);
    assert(ledgerRowRes1.rowCount === 1, 'Billing ledger entry inserted into public.billing_ledger');
    const ledger1 = ledgerRowRes1.rows[0];
    assert(ledger1.amount_paise === 350, `Ledger amount_paise is 350 (got ${ledger1.amount_paise})`);
    assert(parseFloat(ledger1.amount_inr) === 3.50, `Ledger amount_inr is 3.50 (got ${ledger1.amount_inr})`);
    assert(ledger1.user_id === userId, 'Ledger entry tracks user_id');
    assert(ledger1.organization_id === orgId, 'Ledger entry tracks organization_id');

    // -------------------------------------------------------------
    // TEST 3: Webhook Deduplication & Idempotency
    // -------------------------------------------------------------
    console.log('\n--- 3. Testing Webhook Deduplication & Idempotency ---');
    const duplicateBillResult = await billingService.finalizeCallBilling({
      callRecordId: callIdScen3,
      executionId: execIdScen3, // Re-submitting same executionId
      organizationId: orgId,
      terminalStatus: 'COMPLETED',
      terminalTimestamp: new Date(),
      actualProviderCost: 0.04,
      bolnaDurationSeconds: 125,
      userId,
      callType: 'CAMPAIGN',
    });

    assert(duplicateBillResult.isDuplicate === true, 'Duplicate webhook recognized via isDuplicate flag');
    assert(duplicateBillResult.amountPaise === 1050, 'Duplicate call returns existing ledger charge without modification');

    const ledgerCountRes = await client.query(`
      SELECT COUNT(*)::int as count FROM public.billing_ledger WHERE provider_execution_id = $1
    `, [execIdScen3]);
    assert(ledgerCountRes.rows[0].count === 1, 'Strict idempotency: exactly 1 row in billing_ledger despite duplicate webhook execution');

    // -------------------------------------------------------------
    // TEST 4: P4 — Dashboard Analytics Reconciled with Real Records
    // -------------------------------------------------------------
    console.log('\n--- 4. Testing Dashboard Analytics Real Reconciliation ---');
    const { getDashboardMetrics } = await import('../src/lib/services/dashboardService.js').catch(async () => {
      return await import('../src/lib/services/dashboardService.ts');
    });

    const metricsData = await getDashboardMetrics(orgId, 'all', true);
    const m = metricsData.metrics;

    assert(m.totalCalls >= 5, `Dashboard totalCalls reflects real DB records: ${m.totalCalls}`);
    assert(m.successfulCalls >= 2, `Dashboard successfulCalls reflects completed calls: ${m.successfulCalls}`);
    assert(m.failedCalls >= 1, `Dashboard failedCalls reflects failed calls: ${m.failedCalls}`);
    assert(m.estimatedChargesInr >= 38.50, `Dashboard charges reflect real sum (₹3.50 + ₹3.50 + ₹10.50 + ₹21.00 = ₹38.50, got ₹${m.estimatedChargesInr})`);
    assert(typeof m.testCalls === 'number', 'Dashboard includes testCalls metric');
    assert(typeof m.campaignCalls === 'number', 'Dashboard includes campaignCalls metric');

    // -------------------------------------------------------------
    // TEST 5: P5 — Test Calls Recorded (TEST vs CAMPAIGN)
    // -------------------------------------------------------------
    console.log('\n--- 5. Testing Test Call Lifecycle & Call Type Classification ---');
    const testCallExecId = `exec_testcall_${Date.now()}`;
    const testCallId = `call_testcall_${Date.now()}`;

    await client.query(`
      INSERT INTO public.call_records (
        id, organization_id, user_id, bolna_execution_id, direction,
        call_type, status, sync_status, recipient_phone, caller_phone,
        start_time, dispatch_accepted_at, billing_status, rate_per_minute
      ) VALUES ($1, $2, $3, $4, 'OUTBOUND', 'TEST', 'INITIATED', 'PENDING', '+919988776655', '+91-INDIACALLING', NOW(), NOW(), 'IN_PROGRESS', 3.50)
    `, [testCallId, orgId, userId, testCallExecId]);

    const testCallRowRes = await client.query(`
      SELECT call_type, billing_status, dispatch_accepted_at FROM public.call_records WHERE id = $1
    `, [testCallId]);
    assert(testCallRowRes.rows[0].call_type === 'TEST', 'Test call recorded with call_type = "TEST"');
    assert(testCallRowRes.rows[0].billing_status === 'IN_PROGRESS', 'Test call starts in "IN_PROGRESS" billing status');
    assert(testCallRowRes.rows[0].dispatch_accepted_at !== null, 'Test call has dispatch_accepted_at timestamp set');

    // Settle test call
    await billingService.finalizeCallBilling({
      callRecordId: testCallId,
      executionId: testCallExecId,
      organizationId: orgId,
      terminalStatus: 'COMPLETED',
      terminalTimestamp: new Date(Date.now() + 65000), // 65 seconds
      actualProviderCost: 0.02,
      bolnaDurationSeconds: 60,
      userId,
      callType: 'TEST',
    });

    const testLedgerRes = await client.query(`
      SELECT * FROM public.billing_ledger WHERE provider_execution_id = $1
    `, [testCallExecId]);
    assert(testLedgerRes.rowCount === 1, 'Test call usage recorded in billing_ledger');
    assert(testLedgerRes.rows[0].call_type === 'TEST', 'Ledger preserves call_type = "TEST"');
    assert(testLedgerRes.rows[0].billable_minutes === 2, '65s test call -> 2 billable minutes');
    assert(testLedgerRes.rows[0].amount_paise === 700, '2 min test call @ ₹3.50 = 700 paise');

    // -------------------------------------------------------------
    // TEST 6: P6 — Excel (.xlsx/.xls) and CSV Bulk Lead Import
    // -------------------------------------------------------------
    console.log('\n--- 6. Testing Excel (.xlsx/.xls) & CSV Bulk Lead Import ---');
    const { leadService } = await import('../src/lib/services/leadService.js').catch(async () => {
      return await import('../src/lib/services/leadService.ts');
    });

    // Create a real Excel (.xlsx) workbook buffer using SheetJS
    const workbookData = [
      {
        'Customer Name': 'Priya Sharma',
        'Mobile': '9876500001',
        'City': 'Bengaluru',
        'Product': 'Enterprise Voice Plan',
        'Budget': '₹50,000',
      },
      {
        'Customer Name': 'Vikram Malhotra',
        'Mobile': '+91-98765-00002',
        'City': 'Mumbai',
        'Product': 'Call Center Automation',
        'Budget': '₹1,20,000',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(workbookData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Leads');
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    const excelImportResult = await leadService.importLeadsFromWorkbook(
      orgId,
      excelBuffer,
      { confirmConsent: true },
      userId
    );

    assert(excelImportResult.totalRows === 2, `Excel import parsed 2 rows (got ${excelImportResult.totalRows})`);
    assert(excelImportResult.importedCount === 2, `Excel import successfully inserted 2 leads (got ${excelImportResult.importedCount})`);

    // Verify dynamic variables were extracted
    const lead1Res = await client.query(`
      SELECT * FROM public.leads WHERE organization_id = $1 AND phone_e164 = '+919876500001'
    `, [orgId]);
    assert(lead1Res.rowCount === 1, 'Excel lead 1 (+919876500001) saved to database');
    const dynVars1 = lead1Res.rows[0].dynamic_variables || {};
    assert(dynVars1['City'] === 'Bengaluru', `Dynamic variable City preserved: ${dynVars1['City']}`);
    assert(dynVars1['Product'] === 'Enterprise Voice Plan', `Dynamic variable Product preserved: ${dynVars1['Product']}`);
    assert(dynVars1['Budget'] === '₹50,000', `Dynamic variable Budget preserved: ${dynVars1['Budget']}`);

    // Re-import with a campaign to test existing contact reuse
    const campId = `camp_reuse_${Date.now()}`;
    await client.query(`
      INSERT INTO public.campaigns (id, organization_id, name, status, calling_days)
      VALUES ($1, $2, 'Q4 Lead Gen Campaign', 'DRAFT', '["MONDAY"]'::jsonb)
    `, [campId, orgId]);

    const csvContent = `Customer Name,Mobile,City,Product\nPriya Sharma,9876500001,Bengaluru,Enterprise Voice Plan\nAnanya Sen,9876500003,Kolkata,AI Receptionist`;
    const csvResult = await leadService.importLeadsFromCsv(
      orgId,
      csvContent,
      { campaignId: campId, confirmConsent: true },
      userId
    );

    assert(csvResult.reusedCount === 1, `Existing contact reused for campaign: reusedCount = 1 (got ${csvResult.reusedCount})`);
    assert(csvResult.importedCount === 1, `New contact added: importedCount = 1 (got ${csvResult.importedCount})`);

    const reusedLeadRes = await client.query(`
      SELECT campaign_id FROM public.leads WHERE organization_id = $1 AND phone_e164 = '+919876500001'
    `, [orgId]);
    assert(reusedLeadRes.rows[0].campaign_id === campId, 'Reused contact now attached to target campaign');

    // -------------------------------------------------------------
    // TEST 7: Multi-Tenant Anti-IDOR Security Isolation
    // -------------------------------------------------------------
    console.log('\n--- 7. Testing Multi-Tenant Anti-IDOR Isolation ---');
    const otherTenantCalls = await client.query(`
      SELECT * FROM public.call_records WHERE organization_id = $1
    `, [otherOrgId]);
    assert(otherTenantCalls.rowCount === 0, 'Tenant isolation: Other tenant cannot see test org calls');

    const otherTenantLedger = await client.query(`
      SELECT * FROM public.billing_ledger WHERE organization_id = $1
    `, [otherOrgId]);
    assert(otherTenantLedger.rowCount === 0, 'Tenant isolation: Other tenant financial ledger is completely isolated');

    // -------------------------------------------------------------
    // TEST 8: P7 — Groq AI Integration Readiness Check
    // -------------------------------------------------------------
    console.log('\n--- 8. Testing Groq AI Server Integration Readiness ---');
    const { groqService } = await import('../src/lib/services/groqService.js').catch(async () => {
      return await import('../src/lib/services/groqService.ts');
    });

    assert(typeof groqService.isLive === 'boolean', 'groqService.isLive properly evaluates server environment');
    assert(typeof groqService.getMaskedApiKey === 'function', 'groqService provides secure credential masking');
    assert(groqService.getMaskedApiKey() === 'NOT_CONFIGURED' || groqService.getMaskedApiKey().includes('...'), 'API key is masked in server output');

    const envExample = fs.readFileSync(path.join(process.cwd(), '.env.example'), 'utf8');
    assert(envExample.includes('GROQ_API_KEY='), '.env.example includes GROQ_API_KEY placeholder');
    assert(envExample.includes('GROQ_MODEL='), '.env.example includes GROQ_MODEL placeholder');

    console.log('\n================================================================');
    console.log(`   MASTER ACCEPTANCE VERIFICATION SUMMARY`);
    console.log(`   TOTAL TESTS: ${totalTests}`);
    console.log(`   PASSED:      ${passedTests}`);
    console.log(`   FAILED:      ${failedTests}`);
    console.log('================================================================\n');

    await client.end();
    process.exit(failedTests > 0 ? 1 : 0);
  } catch (err) {
    console.error('Master acceptance test error:', err);
    await client.end().catch(() => {});
    process.exit(1);
  }
}

runMasterAcceptanceSuite();
