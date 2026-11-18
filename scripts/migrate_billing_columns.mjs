import pg from 'pg';
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
  console.log('Running billing columns migration...');
  await pool.query(`
    -- 1. Ensure required timestamps and columns on public.call_records
    ALTER TABLE public.call_records
    ADD COLUMN IF NOT EXISTS campaign_started_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS dispatch_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS provider_request_started_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS dispatch_accepted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS provider_execution_id VARCHAR(100),
    ADD COLUMN IF NOT EXISTS call_started_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS call_ended_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS transcript_available_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS transcript_received_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS billing_duration_seconds INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS actual_call_duration_seconds INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS billable_minutes INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 3.5000,
    ADD COLUMN IF NOT EXISTS call_charge_paise INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS billing_finalized_at TIMESTAMPTZ;

    -- Sync provider_execution_id with bolna_execution_id where missing
    UPDATE public.call_records
    SET provider_execution_id = bolna_execution_id
    WHERE provider_execution_id IS NULL AND bolna_execution_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_call_records_provider_exec 
    ON public.call_records (provider_execution_id);

    -- 2. Ensure billing_ledger columns
    ALTER TABLE public.billing_ledger
    ADD COLUMN IF NOT EXISTS call_charge_paise INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS billing_finalized_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    ADD COLUMN IF NOT EXISTS reversal_reference_id VARCHAR(100);

    CREATE INDEX IF NOT EXISTS idx_billing_ledger_reversal
    ON public.billing_ledger (reversal_reference_id);
  `);

  console.log('✅ Billing columns migration completed successfully.');
  await pool.end();
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
