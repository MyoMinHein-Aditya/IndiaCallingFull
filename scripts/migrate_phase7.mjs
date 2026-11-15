import pg from 'pg';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

async function migratePhase7() {
  const client = new Client({ connectionString });
  await client.connect();

  console.log('Applying Phase 7 schema updates...');

  // 1. Update status check constraint on public.appointments
  await client.query('ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_status_check;');
  await client.query(`
    ALTER TABLE public.appointments 
    ADD CONSTRAINT appointments_status_check 
    CHECK (status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'SCHEDULED'));
  `);

  // 2. Add columns to public.appointments
  await client.query(`
    ALTER TABLE public.appointments
    ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    ADD COLUMN IF NOT EXISTS duration_minutes INT DEFAULT 30,
    ADD COLUMN IF NOT EXISTS agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
    ADD COLUMN IF NOT EXISTS calendar_sync_status VARCHAR(50) DEFAULT 'NOT_CONFIGURED',
    ADD COLUMN IF NOT EXISTS calendar_synced_at TIMESTAMPTZ;
  `);

  // 3. Create public.calendar_settings table
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.calendar_settings (
      organization_id VARCHAR(100) PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
      timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
      working_days JSONB NOT NULL DEFAULT '[1,2,3,4,5,6]'::jsonb,
      sunday_available BOOLEAN NOT NULL DEFAULT false,
      working_hours_start VARCHAR(10) NOT NULL DEFAULT '09:30',
      working_hours_end VARCHAR(10) NOT NULL DEFAULT '18:30',
      slot_duration_minutes INT NOT NULL DEFAULT 30,
      allow_holiday_booking BOOLEAN NOT NULL DEFAULT false,
      custom_holidays JSONB NOT NULL DEFAULT '[]'::jsonb,
      custom_blocked_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
      google_calendar_connected BOOLEAN NOT NULL DEFAULT false,
      google_calendar_id VARCHAR(255),
      google_calendar_auth JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
    );
  `);

  // 4. Create index for fast conflict checking & date range queries
  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_appointments_org_times 
    ON public.appointments(organization_id, start_time, end_time);
  `);

  console.log('Phase 7 schema updates applied successfully.');
  await client.end();
}

migratePhase7().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
