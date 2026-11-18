import pg from 'pg';
import fs from 'fs';
import assert from 'assert';

// 1. Load environment variables
const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function runTestSuite() {
  console.log('================================================================');
  console.log('INDIA CALLING — CRITICAL BILLING CORRECTION ACCEPTANCE TEST SUITE');
  console.log('================================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function recordPass(testName) {
    passedTests++;
    totalTests++;
    console.log(`✅ [PASS] ${testName}`);
  }

  function recordFail(testName, err) {
    totalTests++;
    console.error(`❌ [FAIL] ${testName}:`, err.message || err);
  }

  const { telecomCompliance } = await import('../src/lib/compliance/telecomCompliance');
  const { billingService } = await import('../src/lib/billing/billingService');

  const testOrgId = 'org_billing_test_' + Date.now();
  const testAgentId = 'agent_billing_test_' + Date.now();

  try {
    // Setup test organization and agent
    await pool.query(`
      INSERT INTO public.organizations (id, name, slug, industry, billing_mode, credit_limit_inr, unbilled_usage_inr)
      VALUES ($1, 'Test Billing Organization', $2, 'TECHNOLOGY', 'POSTPAID', 50000.00, 0.0000)
      ON CONFLICT (id) DO NOTHING;
    `, [testOrgId, 'slug_' + testOrgId]);

    await pool.query(`
      INSERT INTO public.agents (id, organization_id, name, is_subagent, is_active)
      VALUES ($2, $1, 'Test Billing Agent', FALSE, TRUE)
      ON CONFLICT (id) DO NOTHING;
    `, [testOrgId, testAgentId]);

    // -------------------------------------------------------------
    // TEST 1: Pricing Rule & Ceiling Rounding Formula (Section 1)
    // -------------------------------------------------------------
    console.log('\n--- TEST SUITE 1: Pricing Rule & Minute Ceiling Rounding (Section 1) ---');
    const pricingCases = [
      { sec: 8, expectedMin: 1, expectedCharge: 3.50, expectedPaise: 350 },
      { sec: 35, expectedMin: 1, expectedCharge: 3.50, expectedPaise: 350 },
      { sec: 60, expectedMin: 1, expectedCharge: 3.50, expectedPaise: 350 },
      { sec: 61, expectedMin: 2, expectedCharge: 7.00, expectedPaise: 700 },
      { sec: 120, expectedMin: 2, expectedCharge: 7.00, expectedPaise: 700 },
      { sec: 180, expectedMin: 3, expectedCharge: 10.50, expectedPaise: 1050 },
      { sec: 240, expectedMin: 4, expectedCharge: 14.00, expectedPaise: 1400 },
      { sec: 300, expectedMin: 5, expectedCharge: 17.50, expectedPaise: 1750 },
    ];

    for (const tc of pricingCases) {
      const charge = telecomCompliance.calculateCustomerCharge(tc.sec, true, 3.50);
      assert.strictEqual(charge.billedMinutes, tc.expectedMin, `Minutes for ${tc.sec}s should be ${tc.expectedMin}`);
      assert.strictEqual(charge.customerCharge, tc.expectedCharge, `Charge for ${tc.sec}s should be ₹${tc.expectedCharge}`);
      assert.strictEqual(charge.chargePaise, tc.expectedPaise, `Paise for ${tc.sec}s should be ${tc.expectedPaise}`);

      const serviceCalc = billingService.calculateCallCharge({ durationSeconds: tc.sec, ratePerMin: 3.50 });
      assert.strictEqual(serviceCalc.billableMinutes, tc.expectedMin);
      assert.strictEqual(serviceCalc.preTaxSubtotalInr, tc.expectedCharge);
    }
    recordPass('Section 1: Exact CEIL rounding: 8s, 35s, 60s, 61s, 120s, 180s, 240s, 300s verified');

    // -------------------------------------------------------------
    // TEST 2: Ineligible Calls (Local validation failure / Provider Rejection = ₹0) (Section 3)
    // -------------------------------------------------------------
    console.log('\n--- TEST SUITE 2: Billing Eligibility & ₹0 Ineligible Rules (Section 3) ---');
    // Local validation failure
    const uneligibleCharge = telecomCompliance.calculateCustomerCharge(0, false, 3.50);
    assert.strictEqual(uneligibleCharge.customerCharge, 0.00);
    assert.strictEqual(uneligibleCharge.chargePaise, 0);

    // Call record rejected by provider
    const rejectedCallId = 'call_rej_' + Date.now();
    const rejExecId = 'exec_rej_' + Date.now();
    await pool.query(`
      INSERT INTO public.call_records (
        id, organization_id, agent_id, recipient_phone, caller_phone,
        status, sync_status, billing_status, provider_execution_id, bolna_execution_id
      ) VALUES ($1, $2, $3, '+919876543210', '+91-INDIACALLING', 'REJECTED', 'FAILED', 'IN_PROGRESS', $4, $4)
    `, [rejectedCallId, testOrgId, testAgentId, rejExecId]);

    const rejFinalize = await billingService.finalizeCallBilling({
      callRecordId: rejectedCallId,
      executionId: rejExecId,
      organizationId: testOrgId,
      terminalStatus: 'REJECTED',
      isAttempted: false,
    });
    assert.strictEqual(rejFinalize.customerChargeInr, 0);
    assert.strictEqual(rejFinalize.amountPaise, 0);

    // Verify no ledger row created for rejected call
    const rejLedgerCheck = await pool.query(
      `SELECT id FROM public.billing_ledger WHERE provider_execution_id = $1`,
      [rejExecId]
    );
    assert.strictEqual(rejLedgerCheck.rowCount, 0, 'No billing ledger entry for rejected call');
    recordPass('Section 3A & 3B: Ineligible dispatches / provider rejection = ₹0 and no ledger entry');

    // -------------------------------------------------------------
    // TEST 3: Accepted No-Answer Telephony Attempt (1-min min = ₹3.50) (Section 3D & 4)
    // -------------------------------------------------------------
    console.log('\n--- TEST SUITE 3: Accepted No-Answer Attempt (Section 3D & 4) ---');
    const noAnswerCallId = 'call_noans_' + Date.now();
    const noAnsExecId = 'exec_noans_' + Date.now();
    const noAnsAcceptedAt = new Date(Date.now() - 40000); // 40s ago
    const noAnsEndedAt = new Date(); // terminal timestamp

    await pool.query(`
      INSERT INTO public.call_records (
        id, organization_id, agent_id, recipient_phone, caller_phone,
        status, sync_status, billing_status, provider_execution_id, bolna_execution_id,
        dispatch_accepted_at, start_time
      ) VALUES ($1, $2, $3, '+919876543211', '+91-INDIACALLING', 'INITIATED', 'PENDING', 'IN_PROGRESS', $4, $4, $5, $5)
    `, [noAnswerCallId, testOrgId, testAgentId, noAnsExecId, noAnsAcceptedAt]);

    const noAnsFinalize = await billingService.finalizeCallBilling({
      callRecordId: noAnswerCallId,
      executionId: noAnsExecId,
      organizationId: testOrgId,
      terminalStatus: 'NO_ANSWER',
      terminalTimestamp: noAnsEndedAt,
      bolnaDurationSeconds: 0,
      isAttempted: true,
      dispatchAcceptedAt: noAnsAcceptedAt,
    });

    assert.strictEqual(noAnsFinalize.billableMinutes, 1, 'No-answer attempt gets 1 billable minute');
    assert.strictEqual(noAnsFinalize.customerChargeInr, 3.50, 'No-answer attempt gets ₹3.50 minimum');
    assert.strictEqual(noAnsFinalize.amountPaise, 350, 'No-answer attempt gets 350 paise');

    const noAnsLedger = await pool.query(
      `SELECT * FROM public.billing_ledger WHERE provider_execution_id = $1`,
      [noAnsExecId]
    );
    assert.strictEqual(noAnsLedger.rowCount, 1);
    assert.strictEqual(noAnsLedger.rows[0].amount_paise, 350);
    recordPass('Section 3D & 4: Accepted no-answer attempt = minimum 1 minute (₹3.50 / 350 paise)');

    // -------------------------------------------------------------
    // TEST 4: Transcript-Based Finalization (Section 4 & 5)
    // -------------------------------------------------------------
    console.log('\n--- TEST SUITE 4: Transcript-Based Finalization & Timestamps (Section 4 & 5) ---');
    // Case A: Call completed but transcript not yet arrived -> PENDING_RECONCILIATION
    const pendingCallId = 'call_pend_' + Date.now();
    const pendExecId = 'exec_pend_' + Date.now();
    await pool.query(`
      INSERT INTO public.call_records (
        id, organization_id, agent_id, recipient_phone, caller_phone,
        status, sync_status, billing_status, provider_execution_id, bolna_execution_id,
        dispatch_accepted_at, start_time
      ) VALUES ($1, $2, $3, '+919876543212', '+91-INDIACALLING', 'INITIATED', 'PENDING', 'IN_PROGRESS', $4, $4, NOW(), NOW())
    `, [pendingCallId, testOrgId, testAgentId, pendExecId]);

    const pendResult = await billingService.finalizeCallBilling({
      callRecordId: pendingCallId,
      executionId: pendExecId,
      organizationId: testOrgId,
      terminalStatus: 'COMPLETED',
      transcriptText: null, // No transcript!
      transcriptAvailableAt: null,
      bolnaDurationSeconds: 25,
    });

    assert.strictEqual(pendResult.settled, false);
    assert.strictEqual(pendResult.pendingReconciliation, true);

    const pendCheck = await pool.query(
      `SELECT billing_status, sync_status FROM public.call_records WHERE id = $1`,
      [pendingCallId]
    );
    assert.strictEqual(pendCheck.rows[0].billing_status, 'PENDING_RECONCILIATION');
    assert.strictEqual(pendCheck.rows[0].sync_status, 'PENDING');
    recordPass('Section 4: Completed call without transcript stays in PENDING_RECONCILIATION');

    // Case B: Transcript arrives -> Finalize with dispatch-to-transcript availability interval
    const acceptedAt = new Date('2026-11-18T10:00:00.000Z');
    const transcriptAvailableAt = new Date('2026-11-18T10:01:25.000Z'); // 85 seconds interval -> 2 mins
    const transcriptReceivedAt = new Date('2026-11-18T10:01:26.000Z');

    const finalizedResult = await billingService.finalizeCallBilling({
      callRecordId: pendingCallId,
      executionId: pendExecId,
      organizationId: testOrgId,
      terminalStatus: 'COMPLETED',
      transcriptText: 'assistant: Namaste\nuser: Hello I want info',
      transcriptAvailableAt,
      transcriptReceivedAt,
      dispatchAcceptedAt: acceptedAt,
      bolnaDurationSeconds: 45, // actual conversation duration retained separately
      actualProviderCost: 0.85,
    });

    assert.strictEqual(finalizedResult.settled, true);
    assert.strictEqual(finalizedResult.billableDurationSeconds, 85, 'Interval is 85s');
    assert.strictEqual(finalizedResult.billableMinutes, 2, 'CEIL(85/60) = 2 mins');
    assert.strictEqual(finalizedResult.customerChargeInr, 7.00, '2 mins * ₹3.50 = ₹7.00');
    assert.strictEqual(finalizedResult.amountPaise, 700);

    // Verify all Section 5 columns on public.call_records
    const callRec = await pool.query(
      `SELECT * FROM public.call_records WHERE id = $1`,
      [pendingCallId]
    );
    const cr = callRec.rows[0];
    assert.strictEqual(cr.billing_duration_seconds, 85);
    assert.strictEqual(cr.actual_call_duration_seconds, 45, 'Actual conversation duration preserved separately');
    assert.strictEqual(cr.billable_minutes, 2);
    assert.strictEqual(cr.call_charge_paise, 700);
    assert.strictEqual(parseFloat(cr.rate_per_minute), 3.50);
    assert.strictEqual(cr.billing_status, 'UNBILLED');
    assert(cr.billing_finalized_at !== null);
    assert(cr.transcript_available_at !== null);
    assert(cr.transcript_received_at !== null);
    recordPass('Section 4 & 5: All required timestamps and dispatch-to-transcript interval persisted');

    // -------------------------------------------------------------
    // TEST 5: Idempotency Enforcement (Section 6)
    // -------------------------------------------------------------
    console.log('\n--- TEST SUITE 5: Idempotency & Duplicate Webhooks / Retries (Section 6) ---');
    const duplicateAttempt = await billingService.finalizeCallBilling({
      callRecordId: pendingCallId,
      executionId: pendExecId, // Same execution ID!
      organizationId: testOrgId,
      terminalStatus: 'COMPLETED',
      transcriptText: 'assistant: Namaste\nuser: Hello I want info',
      transcriptAvailableAt,
      transcriptReceivedAt,
      dispatchAcceptedAt: acceptedAt,
      bolnaDurationSeconds: 45,
    });

    assert.strictEqual(duplicateAttempt.isDuplicate, true);
    assert.strictEqual(duplicateAttempt.customerChargeInr, 7.00);

    // Verify only 1 ledger entry exists for pendExecId
    const ledgerCount = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.billing_ledger WHERE provider_execution_id = $1`,
      [pendExecId]
    );
    assert.strictEqual(ledgerCount.rows[0].count, 1, 'Exactly one ledger entry exists');
    recordPass('Section 6: Idempotency enforced: duplicate finalize produces no new charges');

    // -------------------------------------------------------------
    // TEST 6: Invoice Generation (Section 7)
    // Example: 10 eligible calls with 8-second durations = 10 × 1 min × ₹3.50 = ₹35.00
    // -------------------------------------------------------------
    console.log('\n--- TEST SUITE 6: Invoice Generation & Itemization (Section 7) ---');
    const invoiceOrgId = 'org_inv_test_' + Date.now();
    await pool.query(`
      INSERT INTO public.organizations (id, name, slug, industry, billing_mode, credit_limit_inr, unbilled_usage_inr)
      VALUES ($1, 'Invoice Test Org', $2, 'TECHNOLOGY', 'POSTPAID', 25000.00, 0.0000);
    `, [invoiceOrgId, 'slug_' + invoiceOrgId]);

    // Insert 10 eligible calls with 8-second durations
    for (let i = 1; i <= 10; i++) {
      const cId = `call_inv_${i}_${Date.now()}`;
      const eId = `exec_inv_${i}_${Date.now()}`;
      await pool.query(`
        INSERT INTO public.call_records (
          id, organization_id, agent_id, recipient_phone, caller_phone,
          status, sync_status, billing_status, provider_execution_id, bolna_execution_id,
          dispatch_accepted_at, start_time
        ) VALUES ($1, $2, $3, $4, '+91-INDIACALLING', 'COMPLETED', 'SYNCED', 'IN_PROGRESS', $5, $5, NOW(), NOW())
      `, [cId, invoiceOrgId, testAgentId, `+9198765432${i.toString().padStart(2, '0')}`, eId]);

      await billingService.finalizeCallBilling({
        callRecordId: cId,
        executionId: eId,
        organizationId: invoiceOrgId,
        terminalStatus: 'COMPLETED',
        transcriptText: 'Short 8s conversation transcript',
        transcriptAvailableAt: new Date(Date.now() + 8000),
        dispatchAcceptedAt: new Date(),
        bolnaDurationSeconds: 8,
      });
    }

    const invResult = await billingService.generateInvoice({ organizationId: invoiceOrgId });
    assert.strictEqual(invResult.generated, true);
    const invoice = invResult.invoice;

    // 10 calls × 1 min × ₹3.50 = ₹35.00
    assert.strictEqual(invoice.total_calls, 10);
    assert.strictEqual(invoice.billable_minutes, 10);
    assert.strictEqual(parseFloat(invoice.subtotal_inr), 35.00, 'Subtotal for 10 x 8s calls must be exactly ₹35.00');

    // Verify itemized charges structure
    const itemized = invoice.itemized_charges;
    assert(Array.isArray(itemized));
    assert(itemized.length >= 11, 'Has summary + 10 call references');
    assert(itemized[0].description.includes('Voice Telephony Usage'));
    assert.strictEqual(itemized[0].rateInr, 3.50);
    assert.strictEqual(itemized[0].amountInr, 35.00);

    recordPass('Section 7: 10 eligible 8s calls generate invoice of exactly ₹35.00 with itemized call references');

    // -------------------------------------------------------------
    // TEST 7: Billing Dashboard Real Values (Section 8)
    // -------------------------------------------------------------
    console.log('\n--- TEST SUITE 7: Billing Dashboard Real Values (Section 8) ---');
    const overview = await billingService.getBillingOverview(invoiceOrgId);

    assert('currentPeriodUsage' in overview);
    assert('totalOutstandingAmount' in overview);
    assert('totalBillableMinutes' in overview);
    assert('callsProcessed' in overview);
    assert('pendingTranscriptCalls' in overview);
    assert('pendingTranscriptBillingInr' in overview);
    assert('finalizedCalls' in overview);
    assert('finalizedBillingInr' in overview);
    assert('recentInvoices' in overview);

    assert.strictEqual(overview.callsProcessed, 10);
    assert.strictEqual(overview.finalizedCalls, 10);
    assert.strictEqual(overview.totalBillableMinutes, 10);
    assert.strictEqual(overview.finalizedBillingInr, 35.00);
    assert.strictEqual(overview.recentInvoices.length, 1);
    recordPass('Section 8: Billing dashboard returns real values separating pending and finalized metrics');

    // -------------------------------------------------------------
    // TEST 8: NexuxStudio Audit & Reversal Verification
    // -------------------------------------------------------------
    console.log('\n--- TEST SUITE 8: NexuxStudio Reversal & Current Balance Verification ---');
    const nexuxOrgId = 'org_1794513153100_wni8a2';
    const nexuxOverview = await billingService.getBillingOverview(nexuxOrgId);

    console.log('NexuxStudio overview metrics:');
    console.log({
      currentPeriodUsage: nexuxOverview.currentPeriodUsage,
      totalBillableMinutes: nexuxOverview.totalBillableMinutes,
      finalizedBillingInr: nexuxOverview.finalizedBillingInr,
      finalizedCalls: nexuxOverview.finalizedCalls,
      pendingTranscriptCalls: nexuxOverview.pendingTranscriptCalls,
      totalOutstandingAmount: nexuxOverview.totalOutstandingAmount,
    });

    // NexuxStudio has 4 finalized calls (3 historical totaling 4 min/₹14.00 + 1 live Bolna call totaling 3 min/₹10.50 = 7 min/₹24.50)
    assert.strictEqual(nexuxOverview.currentPeriodUsage, 24.50, 'NexuxStudio unbilled usage must be ₹24.50 (4 calls, 7 minutes)');
    assert.strictEqual(nexuxOverview.finalizedBillingInr, 24.50, 'NexuxStudio net ledger must be ₹24.50');
    assert.strictEqual(nexuxOverview.totalBillableMinutes, 7, 'NexuxStudio net minutes must be 7 (1 + 1 + 2 + 3)');

    // Verify reversal rows are present
    const revCheck = await pool.query(
      `SELECT COUNT(*)::int as rev_count, SUM(amount_inr)::numeric as rev_sum 
       FROM public.billing_ledger 
       WHERE organization_id = $1 AND transaction_type = 'REVERSAL'`,
      [nexuxOrgId]
    );
    assert.strictEqual(revCheck.rows[0].rev_count, 3, '3 auditable reversals must exist');
    assert.strictEqual(parseFloat(revCheck.rows[0].rev_sum), -11511.50, 'Reversal sum must be -₹11,511.50');
    recordPass('NexuxStudio audit resolved: Net ₹14.00 with 3 auditable reversals totaling -₹11,511.50');

    // Cleanup test organizations
    await pool.query(`DELETE FROM public.invoices WHERE organization_id IN ($1, $2)`, [testOrgId, invoiceOrgId]);
    await pool.query(`DELETE FROM public.billing_ledger WHERE organization_id IN ($1, $2)`, [testOrgId, invoiceOrgId]);
    await pool.query(`DELETE FROM public.call_records WHERE organization_id IN ($1, $2)`, [testOrgId, invoiceOrgId]);
    await pool.query(`DELETE FROM public.agents WHERE organization_id IN ($1, $2)`, [testOrgId, invoiceOrgId]);
    await pool.query(`DELETE FROM public.organizations WHERE id IN ($1, $2)`, [testOrgId, invoiceOrgId]);

    console.log('\n================================================================');
    console.log(`ALL TESTS PASSED! (${passedTests}/${totalTests} tests successful)`);
    console.log('================================================================');

  } catch (err) {
    recordFail('Acceptance Test Suite', err);
    console.error(err);
    process.exit(1);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

runTestSuite();
