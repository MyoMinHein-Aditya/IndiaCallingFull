import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/lib/db/db.ts';
import { billingService } from '../src/lib/billing/billingService.ts';

test('Postpaid Pay-As-You-Go Billing Verification Suite', async (t) => {
  const client = await db.pool.connect();
  const testOrgId = `org_postpaid_test_${Date.now()}`;

  try {
    // 1. Create a test organization with exactly ₹0.00 wallet balance
    await client.query(`
      INSERT INTO public.organizations (
        id, name, slug, industry, telephony_rate_per_min, balance_inr, 
        credit_limit_inr, unbilled_usage_inr, calling_suspended, is_active
      ) VALUES (
        $1, 'Postpaid Test Corp', $1, 'FINTECH', 3.50, 0.0000,
        25000.00, 0.0000, FALSE, TRUE
      )
    `, [testOrgId]);

    await t.test('1. Calling access is GRANTED with ₹0.00 wallet balance', async () => {
      const access = await billingService.verifyCallingAccess(testOrgId);
      assert.equal(access.allowed, true, 'Zero wallet balance must NEVER block calling');
      assert.equal(access.creditLimit, 25000);
      assert.equal(access.unbilledUsage, 0);
    });

    await t.test('2. Call charge calculation conforms to ₹3.50/min rate', async () => {
      // 0 seconds -> ₹0.00
      const c0 = billingService.calculateCallCharge(0);
      assert.equal(c0.chargeInr, 0);

      // 45 seconds -> 1 billable minute -> ₹3.50
      const c1 = billingService.calculateCallCharge(45);
      assert.equal(c1.billableMinutes, 1);
      assert.equal(c1.chargeInr, 3.50);

      // 61 seconds -> 2 billable minutes -> ₹7.00
      const c2 = billingService.calculateCallCharge(61);
      assert.equal(c2.billableMinutes, 2);
      assert.equal(c2.chargeInr, 7.00);

      // 180 seconds -> 3 billable minutes -> ₹10.50
      const c3 = billingService.calculateCallCharge(180);
      assert.equal(c3.billableMinutes, 3);
      assert.equal(c3.chargeInr, 10.50);
    });

    await t.test('3. Postpaid usage accumulation increases unbilled usage without wallet deduction', async () => {
      const agentId = `agent_postpaid_${Date.now()}`;
      await client.query(`
        INSERT INTO public.agents (id, organization_id, name, prompt_canvas)
        VALUES ($1, $2, 'Postpaid Agent', 'You are a test agent')
      `, [agentId, testOrgId]);

      const callId = `call_postpaid_${Date.now()}`;
      await client.query(`
        INSERT INTO public.call_records (
          id, organization_id, agent_id, direction, status, recipient_phone,
          duration_seconds, billable_seconds, billable_amount_inr, billing_status
        ) VALUES (
          $1, $2, $3, 'OUTBOUND', 'COMPLETED', '+919876543210',
          125, 125, 0, 'UNBILLED'
        )
      `, [callId, testOrgId, agentId]);

      // Accumulate 125s (3 minutes = ₹10.50)
      const res = await billingService.accumulateUsage({
        callRecordId: callId,
        organizationId: testOrgId,
        durationSeconds: 125,
        ratePerMin: 3.50,
      });

      assert.equal(res.billableMinutes, 3);
      assert.equal(res.chargeInr, 10.50);

      // Verify organization record
      const orgCheck = await client.query(
        `SELECT balance_inr, unbilled_usage_inr FROM public.organizations WHERE id = $1`,
        [testOrgId]
      );
      assert.equal(parseFloat(orgCheck.rows[0].balance_inr), 0.00, 'Balance must remain ₹0.00');
      assert.equal(parseFloat(orgCheck.rows[0].unbilled_usage_inr), 10.50, 'Unbilled usage must accumulate');
    });

    await t.test('4. Overdue invoice past due date suspends calling; payment immediately restores it', async () => {
      const invoiceId = `inv_test_${Date.now()}`;
      // Insert an invoice that is OVERDUE and past due date
      await client.query(`
        INSERT INTO public.invoices (
          id, organization_id, invoice_number, billing_cycle,
          period_start, period_end, total_calls, connected_calls,
          billable_seconds, billable_minutes, subtotal_inr, tax_inr,
          total_amount_inr, status, issue_date, due_date
        ) VALUES (
          $1, $2, 'INV-OVERDUE-01', 'MONTHLY',
          NOW() - INTERVAL '40 days', NOW() - INTERVAL '10 days',
          5, 5, 300, 5, 17.50, 3.15, 20.65, 'OVERDUE',
          NOW() - INTERVAL '10 days', NOW() - INTERVAL '3 days'
        )
      `, [invoiceId, testOrgId]);

      const accessBlocked = await billingService.verifyCallingAccess(testOrgId);
      assert.equal(accessBlocked.allowed, false, 'Overdue invoice must suspend calling access');
      assert.match(accessBlocked.reason || '', /INV-OVERDUE-01/);

      // Settle the invoice
      await client.query(`
        UPDATE public.invoices SET status = 'PAID', paid_at = NOW() WHERE id = $1
      `, [invoiceId]);

      const accessRestored = await billingService.verifyCallingAccess(testOrgId);
      assert.equal(accessRestored.allowed, true, 'Settling overdue invoice must immediately restore calling');
    });

  } finally {
    // Cleanup
    await client.query(`DELETE FROM public.invoices WHERE organization_id = $1`, [testOrgId]);
    await client.query(`DELETE FROM public.call_records WHERE organization_id = $1`, [testOrgId]);
    await client.query(`DELETE FROM public.agents WHERE organization_id = $1`, [testOrgId]);
    await client.query(`DELETE FROM public.organizations WHERE id = $1`, [testOrgId]);
    client.release();
  }
});
