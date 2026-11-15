import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function runMigration() {
  const client = await pool.connect();
  try {
    console.log('Starting Agent Studio & Sub-Agent Database Migration...');
    await client.query('BEGIN');

    // 1. Add columns to agents table
    await client.query(`
      ALTER TABLE public.agents 
      ADD COLUMN IF NOT EXISTS parent_agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS is_subagent BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS agent_role VARCHAR(100) DEFAULT 'PRIMARY',
      ADD COLUMN IF NOT EXISTS inbound_welcome_message TEXT,
      ADD COLUMN IF NOT EXISTS outbound_welcome_message TEXT,
      ADD COLUMN IF NOT EXISTS pronunciation_dict JSONB DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS calendar_settings JSONB DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS extraction_schema JSONB DEFAULT '[]'::jsonb;
    `);

    // 2. Update agents_sync_status_check
    await client.query(`
      ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_sync_status_check;
      ALTER TABLE public.agents ADD CONSTRAINT agents_sync_status_check 
        CHECK (sync_status IN ('DRAFT', 'SYNCED', 'PENDING', 'FAILED', 'MISMATCH', 'UNSUPPORTED', 'UNVERIFIABLE'));
    `);

    // 3. Add columns to call_records
    await client.query(`
      ALTER TABLE public.call_records 
      ADD COLUMN IF NOT EXISTS evidence_citations JSONB DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS transfer_status VARCHAR(50),
      ADD COLUMN IF NOT EXISTS transfer_destination VARCHAR(50);
    `);

    // 4. Update call_records_qualification_status_check
    await client.query(`
      ALTER TABLE public.call_records DROP CONSTRAINT IF EXISTS call_records_qualification_status_check;
      ALTER TABLE public.call_records ADD CONSTRAINT call_records_qualification_status_check 
        CHECK (qualification_status IN ('HOT', 'WARM', 'COLD', 'NOT_INTERESTED', 'CALLBACK_REQUIRED', 'INVALID_LEAD', 'QUALIFICATION_INCOMPLETE', 'NEEDS_REVIEW', 'UNKNOWN'));
    `);

    // 5. Add index on parent_agent_id
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_agents_parent_agent ON public.agents(parent_agent_id);
    `);

    await client.query('COMMIT');
    console.log('Agent Studio & Sub-Agent Migration completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();
