import pg from 'pg';
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) {
    process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
  }
});

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function runMigration() {
  console.log('>>> Running Master Database Migration (P0 to P6)...');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Agents table: Three independent prompt fields & transfer fields
    console.log('1. Migrating public.agents columns...');
    await client.query(`
      ALTER TABLE public.agents
      ADD COLUMN IF NOT EXISTS hangup_message TEXT DEFAULT 'धन्यवाद जी, आपका दिन शुभ रहे।',
      ADD COLUMN IF NOT EXISTS transfer_prompt TEXT DEFAULT 'बिल्कुल जी, मैं आपकी कॉल हमारी sales team से connect करवा देती हूँ। एक पल रुकिए।',
      ADD COLUMN IF NOT EXISTS transfer_number VARCHAR(50) DEFAULT '+919876543210',
      ADD COLUMN IF NOT EXISTS prompt_version INT NOT NULL DEFAULT 1,
      ADD COLUMN IF NOT EXISTS temperature NUMERIC(3, 2) NOT NULL DEFAULT 0.20,
      ADD COLUMN IF NOT EXISTS azure_deployment VARCHAR(100) DEFAULT 'gpt-4.1-mini';
    `);

    // 2. Call records table: Detailed dispatch & processing timestamps and integer paise pricing
    console.log('2. Migrating public.call_records columns...');
    await client.query(`
      ALTER TABLE public.call_records
      ADD COLUMN IF NOT EXISTS dispatch_requested_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS provider_request_started_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS provider_response_received_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS billing_finalized_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS processing_duration_seconds INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS processing_fee_paise INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS call_usage_fee_paise INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS tax_amount_paise INT,
      ADD COLUMN IF NOT EXISTS total_customer_charge_paise INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS tax_breakdown JSONB DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS pricing_breakdown JSONB DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS provider_cost_status VARCHAR(50) DEFAULT 'PENDING_PROVIDER_COST';
    `);

    // 3. Billing pricing configs table: Processing fee and GST breakdown
    console.log('3. Migrating public.billing_pricing_configs...');
    await client.query(`
      ALTER TABLE public.billing_pricing_configs
      ADD COLUMN IF NOT EXISTS processing_pricing_type VARCHAR(50) NOT NULL DEFAULT 'FIXED_PER_DISPATCH',
      ADD COLUMN IF NOT EXISTS processing_fee_inr NUMERIC(10, 4) NOT NULL DEFAULT 0.0000,
      ADD COLUMN IF NOT EXISTS tax_configured BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS cgst_rate_percent NUMERIC(5, 2) DEFAULT 9.00,
      ADD COLUMN IF NOT EXISTS sgst_rate_percent NUMERIC(5, 2) DEFAULT 9.00,
      ADD COLUMN IF NOT EXISTS igst_rate_percent NUMERIC(5, 2) DEFAULT 18.00,
      ADD COLUMN IF NOT EXISTS tax_mode VARCHAR(20) NOT NULL DEFAULT 'EXCLUSIVE',
      ADD COLUMN IF NOT EXISTS gstin VARCHAR(50);
    `);

    // 4. Appointments table: Indian calendar constraints & audit
    console.log('4. Migrating public.appointments...');
    await client.query(`
      ALTER TABLE public.appointments
      ADD COLUMN IF NOT EXISTS appointment_type VARCHAR(50) NOT NULL DEFAULT 'SITE_VISIT',
      ADD COLUMN IF NOT EXISTS sales_rep_name VARCHAR(100),
      ADD COLUMN IF NOT EXISTS sales_rep_id VARCHAR(100),
      ADD COLUMN IF NOT EXISTS notes TEXT,
      ADD COLUMN IF NOT EXISTS booking_source VARCHAR(50) DEFAULT 'VOICE_AGENT';
    `);

    // 5. Billing ledger table: Ensure proper indexes and transaction types
    console.log('5. Migrating public.billing_ledger...');
    await client.query(`
      ALTER TABLE public.billing_ledger
      ADD COLUMN IF NOT EXISTS processing_fee_paise INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS call_usage_fee_paise INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS tax_amount_paise INT,
      ADD COLUMN IF NOT EXISTS provider_cost_paise INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS gross_margin_paise INT;
    `);

    await client.query('COMMIT');
    console.log('>>> Master Database Migration completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration().catch(err => {
  console.error(err);
  process.exit(1);
});
