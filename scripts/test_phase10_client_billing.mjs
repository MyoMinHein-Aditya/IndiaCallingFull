import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/lib/db/db.ts';
import { billingService } from '../src/lib/billing/billingService.ts';

test('Phase 10: Client Postpaid Billing Integration Suite', async (t) => {
  const client = await db.pool.connect();
  const testOrgA = `org_phase10_a_${Date.now()}`;
  const testOrgB = `org_phase10_b_${Date.now()}`;

  try {
    // 1. Provision Test Organization A & B with Postpaid Pay-As-You-Go
    await client.query(`
      INSERT INTO public.organizations (
        id, name, slug, industry, telephony_rate_per_min, balance_inr, 
        credit_limit_inr, unbilled_usage_inr, calling_suspended, is_active
      ) VALUES 
        ($1, 'Tenant Alpha Corp', $1, 'FINTECH', 3.50, 0.0000, 25000.00, 0.0000, FALSE, TRUE),
        ($2, 'Tenant Beta Corp', $2, 'HEALTHCARE', 3.50, 0.0000, 25000.00, 0.0000, FALSE, TRUE)
    `, [testOrgA, testOrgB]);

    // Ensure schema is fully primed
    await billingService.ensureSchema();

    await t.test('1. Billing Overview: Server-side single source of truth without wallet requirement', async () => {
      const overview = await billingService.getBillingOverview(testOrgA);
      assert.equal(overview.billingMode, 'POSTPAID');
      assert.equal(overview.currentPeriodUsage, 0);
      assert.equal(overview.currentPeriodMinutes, 0);
      assert.equal(overview.totalBillableMinutes, 0);
      assert.equal(overview.outstandingAmount, 0);
      assert.equal(overview.paymentStatus, 'UP_TO_DATE');
      assert.equal(overview.callingSuspended, false);
      assert.ok(Array.isArray(overview.taxBreakdown), 'Tax breakdown must be present');
      assert.equal(overview.taxBreakdown.length, 2);
      // Margin must NEVER be exposed in billing overview
      assert.equal(overview.marginPerMinuteInr, undefined, 'Internal profit margin must NEVER be exposed to customer');
      assert.equal(overview.adminMarginRate, undefined, 'Internal margin rate must NEVER be exposed to customer');
    });

    await t.test('2. Call-Wise Usage History: Correct billable duration and charges without frontend re-computation', async () => {
      const agentId = `agent_p10_${Date.now()}`;
      await client.query(`
        INSERT INTO public.agents (id, organization_id, name)
        VALUES ($1, $2, 'Support AI Agent')
      `, [agentId, testOrgA]);

      // Call 1: 145 seconds -> 3 billable minutes
      const callId1 = `call_p10_1_${Date.now()}`;
      await client.query(`
        INSERT INTO public.call_records (
          id, organization_id, agent_id, direction, status, recipient_phone,
          duration_seconds, billable_seconds, billable_amount_inr, billing_status, created_at
        ) VALUES (
          $1, $2, $3, 'OUTBOUND', 'COMPLETED', '+919876543210',
          145, 145, 0, 'UNBILLED', NOW()
        )
      `, [callId1, testOrgA, agentId]);

      // Call 2: Unanswered / failed call -> 0 seconds -> ₹0.00 charge
      const callId2 = `call_p10_2_${Date.now()}`;
      await client.query(`
        INSERT INTO public.call_records (
          id, organization_id, agent_id, direction, status, recipient_phone,
          duration_seconds, billable_seconds, billable_amount_inr, billing_status, created_at
        ) VALUES (
          $1, $2, $3, 'OUTBOUND', 'NO_ANSWER', '+919876543211',
          0, 0, 0, 'UNBILLED', NOW()
        )
      `, [callId2, testOrgA, agentId]);

      // Accumulate usage via server engine (Provider cost = ₹2.50, Margin = ₹1.00/min x 3m = ₹3.00, Subtotal = ₹5.50)
      const res1 = await billingService.accumulateUsage({
        callRecordId: callId1,
        organizationId: testOrgA,
        durationSeconds: 145,
        actualProviderCost: 2.50,
      });

      assert.equal(res1.billableMinutes, 3, '145 seconds must round up to 3 billable minutes');
      assert.equal(res1.calc.providerCostInr, 2.50);
      assert.equal(res1.calc.marginInr, 3.00);
      assert.equal(res1.chargeInr, 5.50, 'Pre-tax subtotal = Actual Provider Cost (₹2.50) + Margin (₹3.00)');

      // Fetch call-wise usage through customer service method
      const usageHistory = await billingService.getCallWiseUsage(testOrgA);
      assert.equal(usageHistory.totalCalls, 2);
      assert.equal(usageHistory.totalBillableMinutes, 3);
      assert.equal(usageHistory.totalExpenditure, 5.50);

      // Verify privacy and data masking
      const callItem1 = usageHistory.calls.find((c) => c.id === callId1);
      assert.ok(callItem1, 'Call 1 must exist');
      assert.equal(callItem1.billableMinutes, 3);
      assert.equal(callItem1.billableAmountInr, 5.50);
      assert.match(callItem1.recipientPhone, /\+9198 XXXXXX10/, 'Recipient phone must be masked');

      // Verify NO wholesale provider cost or internal margin is exposed in customer call list
      assert.equal(callItem1.provider_cost, undefined, 'Provider cost must not leak to customer call item');
      assert.equal(callItem1.provider_metadata, undefined, 'Provider metadata must not leak to customer call item');
      assert.equal(callItem1.applied_margin_inr, undefined, 'Applied margin must not leak to customer call item');
    });

    await t.test('3. Postpaid Invoicing: Subtotal, GST Tax Breakdown, and Net-7 Due Date', async () => {
      // Generate invoice for accumulated usage
      const genResult = await billingService.generateInvoice({
        organizationId: testOrgA,
        billingCycle: 'MONTHLY',
      });

      assert.equal(genResult.generated, true);
      const invoice = genResult.invoice;
      assert.ok(invoice, 'Invoice must be created');
      assert.match(invoice.invoice_number, /^INV-\d{6}-\d{4}$/);
      assert.equal(invoice.status, 'ISSUED');
      assert.equal(invoice.subtotal_inr, '5.5000');
      // GST: 18% of 5.50 = 0.99
      assert.equal(invoice.tax_inr, '0.9900');
      assert.equal(invoice.total_amount_inr, '6.4900');
      assert.equal(invoice.outstanding_balance_inr, '6.4900');
      assert.equal(invoice.amount_paid_inr, '0.0000');

      // Due date must be issue_date + 7 days
      const issueDateMs = new Date(invoice.issue_date).getTime();
      const dueDateMs = new Date(invoice.due_date).getTime();
      const diffDays = Math.round((dueDateMs - issueDateMs) / (1000 * 60 * 60 * 24));
      assert.equal(diffDays, 7, 'Due date must be Net-7 days');

      // Check tax breakdown
      const taxBreakdown = invoice.tax_breakdown;
      assert.ok(Array.isArray(taxBreakdown));
      assert.equal(taxBreakdown.length, 2);
      assert.equal(taxBreakdown[0].taxType, 'CGST (9%)');
      assert.equal(taxBreakdown[1].taxType, 'SGST (9%)');
    });

    await t.test('4. Payment History & Partial Payments: Server-side validation and balance tracking', async () => {
      // Fetch the issued invoice
      const invCheck = await client.query(
        `SELECT id, invoice_number, total_amount_inr, outstanding_balance_inr 
         FROM public.invoices WHERE organization_id = $1 LIMIT 1`,
        [testOrgA]
      );
      const inv = invCheck.rows[0];
      const invId = inv.id;

      // 4a. Record Partial Payment of ₹3.00
      const partialPay = await billingService.recordPayment({
        invoiceId: invId,
        organizationId: testOrgA,
        amount: 3.00,
        paymentMethod: 'NEFT',
        paymentReference: 'UTR-TEST-PARTIAL-001',
      });

      assert.equal(partialPay.success, true);
      assert.equal(partialPay.invoice.status, 'PARTIALLY_PAID');
      assert.equal(parseFloat(partialPay.invoice.amount_paid_inr), 3.00);
      assert.equal(parseFloat(partialPay.invoice.outstanding_balance_inr), 3.49);

      // Verify payment ledger record
      const payLedger1 = await client.query(
        `SELECT * FROM public.invoice_payments WHERE invoice_id = $1`,
        [invId]
      );
      assert.equal(payLedger1.rowCount, 1);
      assert.equal(parseFloat(payLedger1.rows[0].amount_inr), 3.00);

      // 4b. Record Remaining Settlement of ₹3.49
      const finalPay = await billingService.recordPayment({
        invoiceId: invId,
        organizationId: testOrgA,
        amount: 3.49,
        paymentMethod: 'UPI',
        paymentReference: 'UPI-TEST-FINAL-002',
      });

      assert.equal(finalPay.success, true);
      assert.equal(finalPay.invoice.status, 'PAID');
      assert.equal(parseFloat(finalPay.invoice.amount_paid_inr), 6.49);
      assert.equal(parseFloat(finalPay.invoice.outstanding_balance_inr), 0.00);

      // Verify payment ledger now has 2 entries
      const payLedger2 = await client.query(
        `SELECT * FROM public.invoice_payments WHERE invoice_id = $1 ORDER BY created_at ASC`,
        [invId]
      );
      assert.equal(payLedger2.rowCount, 2);
    });

    await t.test('5. Multi-Tenant Isolation: Tenant B cannot access Tenant A invoices, payments, or usage', async () => {
      // Organization B tries to query usage or invoices
      const orgBUsage = await billingService.getCallWiseUsage(testOrgB);
      assert.equal(orgBUsage.totalCalls, 0, 'Tenant B must see 0 calls');
      assert.equal(orgBUsage.calls.length, 0);

      const orgBOverview = await billingService.getBillingOverview(testOrgB);
      assert.equal(orgBOverview.currentPeriodUsage, 0);
      assert.equal(orgBOverview.outstandingAmount, 0);

      // Attempting to record payment on Org A invoice using Org B credentials must throw
      const invA = (await client.query(`SELECT id FROM public.invoices WHERE organization_id = $1 LIMIT 1`, [testOrgA])).rows[0];
      await assert.rejects(
        async () => {
          await billingService.recordPayment({
            invoiceId: invA.id,
            organizationId: testOrgB, // Cross-tenant breach attempt
            amount: 10.00,
          });
        },
        /Invoice not found/,
        'Cross-tenant payment recording must be rejected'
      );
    });

  } finally {
    // Teardown
    await client.query(`DELETE FROM public.invoice_payments WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]);
    await client.query(`DELETE FROM public.invoices WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]);
    await client.query(`DELETE FROM public.call_records WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]);
    await client.query(`DELETE FROM public.agents WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]);
    await client.query(`DELETE FROM public.billing_pricing_configs WHERE organization_id IN ($1, $2)`, [testOrgA, testOrgB]);
    await client.query(`DELETE FROM public.organizations WHERE id IN ($1, $2)`, [testOrgA, testOrgB]);
    client.release();
    await db.pool.end();
  }
});
