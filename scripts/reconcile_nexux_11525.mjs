import pg from 'pg';
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function reconcile() {
  const orgId = 'org_1794513153100_wni8a2';
  console.log(`Starting auditable billing reconciliation for organization: ${orgId}...`);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Check if reversals already exist
    const checkReversals = await client.query(
      `SELECT id FROM public.billing_ledger 
       WHERE organization_id = $1 AND transaction_type = 'REVERSAL'`,
      [orgId]
    );

    if (checkReversals.rowCount && checkReversals.rowCount > 0) {
      console.log('Reversal entries already present. Checking current balance...');
    } else {
      console.log('Inserting 3 auditable reversal entries...');

      // Reversal 1: Execution f1af5cac-ce78-4146-a93c-5c556eaf395f
      // Original amount: 380100 paise (₹3801.00), correct: 700 paise (₹7.00), diff: -379400 paise (-₹3794.00)
      await client.query(`
        INSERT INTO public.billing_ledger (
          organization_id, user_id, call_id, provider, provider_execution_id,
          transaction_type, call_type, billable_duration_seconds, billable_minutes,
          rate_per_minute, amount_paise, amount_inr, provider_cost_paise, provider_cost_inr,
          processing_fee_paise, call_usage_fee_paise, tax_amount_paise, gross_margin_paise,
          call_charge_paise, reversal_reference_id,
          currency, idempotency_key, description, metadata, created_at, billing_finalized_at
        ) VALUES (
          $1, NULL, '4f05a7dd-e904-4ca8-963c-4924e9c1eb24', 'bolna', 'reversal_f1af5cac-ce78-4146-a93c-5c556eaf395f',
          'REVERSAL', 'CAMPAIGN', -65052, -1084,
          3.5000, -379400, -3794.0000, 0, 0.0000,
          0, -379400, 0, -379400,
          -379400, 'df3bf8ee-0b73-4d07-8f48-663584a42998',
          'INR', 'reversal_f1af5cac-ce78-4146-a93c-5c556eaf395f',
          'Auditable correction of duration discrepancy: 86s actual duration (2 min @ ₹3.50/min = ₹7.00)',
          $2::jsonb, NOW(), NOW()
        )
      `, [
        orgId,
        JSON.stringify({
          original_ledger_id: 'df3bf8ee-0b73-4d07-8f48-663584a42998',
          original_amount_inr: 3801.00,
          corrected_amount_inr: 7.00,
          reversal_amount_inr: -3794.00,
          bolna_duration_seconds: 86,
          billable_minutes: 2,
          reason: 'Corrected from delayed sync duration evaluation'
        })
      ]);

      // Reversal 2: Execution f74434c8-00ab-4072-8dde-d0b2513a68ca
      // Original amount: 384300 paise (₹3843.00), correct: 350 paise (₹3.50), diff: -383950 paise (-₹3839.50)
      await client.query(`
        INSERT INTO public.billing_ledger (
          organization_id, user_id, call_id, provider, provider_execution_id,
          transaction_type, call_type, billable_duration_seconds, billable_minutes,
          rate_per_minute, amount_paise, amount_inr, provider_cost_paise, provider_cost_inr,
          processing_fee_paise, call_usage_fee_paise, tax_amount_paise, gross_margin_paise,
          call_charge_paise, reversal_reference_id,
          currency, idempotency_key, description, metadata, created_at, billing_finalized_at
        ) VALUES (
          $1, '81e47d37-27a5-45d9-8dcb-9b49a132f471', '728e9f64-d5f3-41fe-a5f8-40a8e74545e0', 'bolna', 'reversal_f74434c8-00ab-4072-8dde-d0b2513a68ca',
          'REVERSAL', 'TEST', -65800, -1097,
          3.5000, -383950, -3839.5000, 0, 0.0000,
          0, -383950, 0, -383950,
          -383950, 'fc3883e6-3b69-44e9-b942-bb18130d863d',
          'INR', 'reversal_f74434c8-00ab-4072-8dde-d0b2513a68ca',
          'Auditable correction of duration discrepancy: 55s actual duration (1 min @ ₹3.50/min = ₹3.50)',
          $2::jsonb, NOW(), NOW()
        )
      `, [
        orgId,
        JSON.stringify({
          original_ledger_id: 'fc3883e6-3b69-44e9-b942-bb18130d863d',
          original_amount_inr: 3843.00,
          corrected_amount_inr: 3.50,
          reversal_amount_inr: -3839.50,
          bolna_duration_seconds: 55,
          billable_minutes: 1,
          reason: 'Corrected from delayed sync duration evaluation'
        })
      ]);

      // Reversal 3: Execution 92102d78-8c78-4020-8593-e498c4dc06b8
      // Original amount: 388150 paise (₹3881.50), correct: 350 paise (₹3.50), diff: -387800 paise (-₹3878.00)
      await client.query(`
        INSERT INTO public.billing_ledger (
          organization_id, user_id, call_id, provider, provider_execution_id,
          transaction_type, call_type, billable_duration_seconds, billable_minutes,
          rate_per_minute, amount_paise, amount_inr, provider_cost_paise, provider_cost_inr,
          processing_fee_paise, call_usage_fee_paise, tax_amount_paise, gross_margin_paise,
          call_charge_paise, reversal_reference_id,
          currency, idempotency_key, description, metadata, created_at, billing_finalized_at
        ) VALUES (
          $1, '81e47d37-27a5-45d9-8dcb-9b49a132f471', '8b2b36a3-9a0b-4577-ba95-9920dc64cd25', 'bolna', 'reversal_92102d78-8c78-4020-8593-e498c4dc06b8',
          'REVERSAL', 'TEST', -66486, -1108,
          3.5000, -387800, -3878.0000, 0, 0.0000,
          0, -387800, 0, -387800,
          -387800, '35f85acb-3bbc-48e7-895a-1db393da6987',
          'INR', 'reversal_92102d78-8c78-4020-8593-e498c4dc06b8',
          'Auditable correction of duration discrepancy: 5s actual duration (1 min @ ₹3.50/min = ₹3.50)',
          $2::jsonb, NOW(), NOW()
        )
      `, [
        orgId,
        JSON.stringify({
          original_ledger_id: '35f85acb-3bbc-48e7-895a-1db393da6987',
          original_amount_inr: 3881.50,
          corrected_amount_inr: 3.50,
          reversal_amount_inr: -3878.00,
          bolna_duration_seconds: 5,
          billable_minutes: 1,
          reason: 'Corrected from delayed sync duration evaluation'
        })
      ]);
    }

    // 2. Update call records to accurate values
    console.log('Updating call_records with corrected billing values...');
    await client.query(`
      UPDATE public.call_records
      SET duration_seconds = 86,
          actual_call_duration_seconds = 86,
          billing_duration_seconds = 86,
          billable_seconds = 120,
          billable_minutes = 2,
          billable_amount_inr = 7.0000,
          customer_charge_paise = 700,
          call_charge_paise = 700,
          rate_per_minute = 3.5000,
          billing_status = 'UNBILLED',
          billing_finalized_at = COALESCE(billing_finalized_at, NOW())
      WHERE id = '4f05a7dd-e904-4ca8-963c-4924e9c1eb24';

      UPDATE public.call_records
      SET duration_seconds = 55,
          actual_call_duration_seconds = 55,
          billing_duration_seconds = 55,
          billable_seconds = 60,
          billable_minutes = 1,
          billable_amount_inr = 3.5000,
          customer_charge_paise = 350,
          call_charge_paise = 350,
          rate_per_minute = 3.5000,
          billing_status = 'UNBILLED',
          billing_finalized_at = COALESCE(billing_finalized_at, NOW())
      WHERE id = '728e9f64-d5f3-41fe-a5f8-40a8e74545e0';

      UPDATE public.call_records
      SET duration_seconds = 5,
          actual_call_duration_seconds = 5,
          billing_duration_seconds = 5,
          billable_seconds = 60,
          billable_minutes = 1,
          billable_amount_inr = 3.5000,
          customer_charge_paise = 350,
          call_charge_paise = 350,
          rate_per_minute = 3.5000,
          billing_status = 'UNBILLED',
          billing_finalized_at = COALESCE(billing_finalized_at, NOW())
      WHERE id = '8b2b36a3-9a0b-4577-ba95-9920dc64cd25';
    `);

    // 3. Update organizations.unbilled_usage_inr to exactly ₹14.0000
    console.log('Updating organizations.unbilled_usage_inr to 14.0000...');
    await client.query(`
      UPDATE public.organizations
      SET unbilled_usage_inr = 14.0000,
          updated_at = NOW()
      WHERE id = $1
    `, [orgId]);

    await client.query('COMMIT');
    console.log('✅ Reversal and reconciliation transaction committed successfully!');

    // 4. Verify results
    const ledgerSum = await client.query(`
      SELECT 
        SUM(amount_inr) as net_ledger_inr,
        SUM(amount_paise) as net_ledger_paise,
        SUM(billable_minutes) as net_minutes,
        COUNT(*) as total_entries
      FROM public.billing_ledger
      WHERE organization_id = $1
    `, [orgId]);

    const orgCheck = await client.query(`
      SELECT id, name, unbilled_usage_inr FROM public.organizations WHERE id = $1
    `, [orgId]);

    console.log('=== VERIFICATION RESULT ===');
    console.log('Net Ledger:', ledgerSum.rows[0]);
    console.log('Organization unbilled usage:', orgCheck.rows[0]);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Reconciliation failed, rolled back:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

reconcile().catch(err => {
  console.error(err);
  process.exit(1);
});
