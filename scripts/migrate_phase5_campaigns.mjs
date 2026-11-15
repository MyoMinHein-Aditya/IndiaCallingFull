import pg from 'pg';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

async function runMigration() {
  const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  const client = new Client({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log('Connected to PostgreSQL for Phase 5 Campaigns migration.');

    // 1. Add campaign configuration columns to public.campaigns
    await client.query(`
      ALTER TABLE public.campaigns 
      ADD COLUMN IF NOT EXISTS calling_days JSONB DEFAULT '["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"]'::jsonb,
      ADD COLUMN IF NOT EXISTS daily_start_time VARCHAR(10) DEFAULT '09:00',
      ADD COLUMN IF NOT EXISTS daily_end_time VARCHAR(10) DEFAULT '21:00',
      ADD COLUMN IF NOT EXISTS max_attempts_per_lead INT NOT NULL DEFAULT 2,
      ADD COLUMN IF NOT EXISTS retry_delay_minutes INT NOT NULL DEFAULT 60,
      ADD COLUMN IF NOT EXISTS retry_on_unanswered BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS retry_on_busy BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS retry_on_failed BOOLEAN NOT NULL DEFAULT FALSE;
    `);

    // 2. Add per-lead campaign tracking to public.leads
    await client.query(`
      ALTER TABLE public.leads 
      ADD COLUMN IF NOT EXISTS call_attempts INT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS last_dispatched_at TIMESTAMPTZ;
    `);

    // 3. Indexes for fast campaign lead querying
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_leads_campaign_status 
      ON public.leads(campaign_id, status, call_attempts);

      CREATE INDEX IF NOT EXISTS idx_call_records_campaign 
      ON public.call_records(campaign_id, status);
    `);

    console.log('Phase 5 database migration completed successfully.');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigration();
