import pg from 'pg';
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  console.log('--- STARTING BILLING ENGINE DATABASE MIGRATION ---');

  // 1. Add support_category and support_charge_inr to organizations
  console.log('1. Adding support columns to public.organizations...');
  await pool.query(`
    ALTER TABLE public.organizations
    ADD COLUMN IF NOT EXISTS support_category VARCHAR(50),
    ADD COLUMN IF NOT EXISTS support_charge_inr NUMERIC(10, 2) DEFAULT 0.00;

    ALTER TABLE public.organizations 
    ALTER COLUMN telephony_rate_per_min SET DEFAULT 5.00;
  `);

  // 2. Add invoice_id and billing_status to billing_ledger
  console.log('2. Updating public.billing_ledger columns & defaults...');
  await pool.query(`
    ALTER TABLE public.billing_ledger
    ADD COLUMN IF NOT EXISTS invoice_id VARCHAR(100),
    ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) DEFAULT 'UNBILLED';

    ALTER TABLE public.billing_ledger
    ALTER COLUMN rate_per_minute SET DEFAULT 5.0000;
  `);

  // 3. Update call_records default rate
  console.log('3. Updating public.call_records default rate...');
  await pool.query(`
    ALTER TABLE public.call_records
    ALTER COLUMN rate_per_minute SET DEFAULT 5.0000;
  `);

  // 4. Update billing_pricing_configs
  console.log('4. Updating public.billing_pricing_configs defaults...');
  await pool.query(`
    UPDATE public.billing_pricing_configs
    SET is_active = TRUE
    WHERE is_active IS NOT TRUE;
  `);

  // 5. Link already invoiced ledger entries to INV-202611-4881
  console.log('5. Reconciling historical ledger entries with existing finalized invoice...');
  await pool.query(`
    UPDATE public.billing_ledger bl
    SET billing_status = 'INVOICED',
        invoice_id = 'INV-202611-4881'
    FROM public.call_records cr
    WHERE bl.call_id = cr.id
      AND cr.billing_status = 'INVOICED'
      AND (bl.billing_status = 'UNBILLED' OR bl.billing_status IS NULL);

    UPDATE public.billing_ledger
    SET billing_status = 'INVOICED',
        invoice_id = 'INV-202611-4881'
    WHERE transaction_type IN ('PAYMENT', 'REVERSAL')
      AND created_at <= '2026-11-21T02:00:00Z';
  `);

  // 6. Set NexuxStudio support category to QUICK_SETUP (matching its ₹500 setup support entry)
  console.log('6. Setting NexuxStudio support category to QUICK_SETUP...');
  await pool.query(`
    UPDATE public.organizations
    SET support_category = 'QUICK_SETUP',
        support_charge_inr = 500.00,
        telephony_rate_per_min = 5.00
    WHERE id = 'org_1794513153100_wni8a2';

    UPDATE public.organizations
    SET telephony_rate_per_min = 5.00
    WHERE telephony_rate_per_min IS NULL OR telephony_rate_per_min = 3.50;
  `);

  // 7. Verify call cdbefb78-882a-4f20-82a1-4e5ca0f206ae billable_amount_inr consistency
  // (rate was 5.0000, 1 min, paise 500 -> billable_amount_inr should be 5.0000)
  await pool.query(`
    UPDATE public.call_records
    SET billable_amount_inr = 5.0000
    WHERE id = 'cdbefb78-882a-4f20-82a1-4e5ca0f206ae'
      AND rate_per_minute = 5.0000
      AND billable_minutes = 1;
  `);

  console.log('✅ DATABASE MIGRATION COMPLETED SUCCESSFULLY!');
  await pool.end();
}

migrate().catch(e => {
  console.error('Migration failed:', e);
  process.exit(1);
});
