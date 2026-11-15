import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Client } = pg;

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

async function migrate() {
  console.log('Connecting to PostgreSQL database:', connectionString.replace(/:[^:@]+@/, ':***@'));
  const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  const client = new Client({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log('Connected to PostgreSQL successfully.');

    const sqlPath = path.join(process.cwd(), 'src', 'lib', 'db', 'schema.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    console.log('Applying multi-tenant schema from src/lib/db/schema.sql...');
    await client.query(sqlContent);
    console.log('Schema applied successfully.');

    console.log('Ensuring all schema columns and alter statements are applied...');
    const alterStatements = [
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS logo_url TEXT;",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS business_category VARCHAR(100);",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS display_name VARCHAR(255);",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS description TEXT;",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS contact_email VARCHAR(255);",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(50);",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS website VARCHAR(255);",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS address TEXT;",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS phone_config JSONB DEFAULT '{}'::jsonb;",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS billing_mode VARCHAR(50) DEFAULT 'PREPAID';",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS billing_cycle VARCHAR(50) DEFAULT 'MONTHLY';",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS credit_limit_inr NUMERIC(12, 4) DEFAULT 0;",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS unbilled_usage_inr NUMERIC(12, 4) DEFAULT 0;",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS calling_suspended BOOLEAN DEFAULT FALSE;",
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspension_reason TEXT;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS parent_agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS is_subagent BOOLEAN NOT NULL DEFAULT FALSE;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS agent_role VARCHAR(100) DEFAULT 'PRIMARY';",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS inbound_welcome_message TEXT;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS outbound_welcome_message TEXT;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS pronunciation_dict JSONB DEFAULT '{}'::jsonb;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS calendar_settings JSONB DEFAULT '{}'::jsonb;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS extraction_schema JSONB DEFAULT '[]'::jsonb;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS evidence_citations JSONB DEFAULT '[]'::jsonb;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS transfer_status VARCHAR(50);",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS transfer_destination VARCHAR(50);",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS billing_status VARCHAR(50);",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS invoice_id VARCHAR(100);",
      "ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS qualification_status VARCHAR(50) DEFAULT 'UNQUALIFIED';",
      "ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS consent_status VARCHAR(50) DEFAULT 'PENDING_CONSENT';",
      "ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS consent_recorded_at TIMESTAMPTZ;",
      "ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS consent_source VARCHAR(100);",
      "ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS source VARCHAR(100) DEFAULT 'MANUAL';",
      "ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS notes TEXT;",
      "ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS call_attempts INT NOT NULL DEFAULT 0;",
      "ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS last_dispatched_at TIMESTAMPTZ;",
      "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS calling_days JSONB DEFAULT '[\"MONDAY\",\"TUESDAY\",\"WEDNESDAY\",\"THURSDAY\",\"FRIDAY\",\"SATURDAY\"]'::jsonb;",
      "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS daily_start_time VARCHAR(10) DEFAULT '09:00';",
      "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS daily_end_time VARCHAR(10) DEFAULT '21:00';",
      "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS max_attempts_per_lead INT NOT NULL DEFAULT 2;",
      "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS retry_delay_minutes INT NOT NULL DEFAULT 60;",
      "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS retry_on_unanswered BOOLEAN NOT NULL DEFAULT TRUE;",
      "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS retry_on_busy BOOLEAN NOT NULL DEFAULT TRUE;",
      "ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS retry_on_failed BOOLEAN NOT NULL DEFAULT FALSE;",
      "ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT 'Asia/Kolkata';",
      "ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS duration_minutes INT DEFAULT 30;",
      "ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL;",
      "ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;",
      "ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS calendar_sync_status VARCHAR(50) DEFAULT 'NOT_CONFIGURED';",
      "ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS calendar_synced_at TIMESTAMPTZ;"
    ];

    for (const stmt of alterStatements) {
      try {
        await client.query(stmt);
      } catch (err) {
        // Safe warning on constraint re-adds
      }
    }

    // Query tables
    const res = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);

    console.log('\nVerified Public Tables in indiacalling_v2:');
    res.rows.forEach((r, idx) => {
      console.log(`  ${idx + 1}. ${r.table_name}`);
    });

    console.log('\nDatabase migration completed successfully.');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

migrate();
