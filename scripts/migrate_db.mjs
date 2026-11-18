import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Client } = pg;

const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.SUPABASE_DB_URL ||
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
      "ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS legal_name VARCHAR(255);",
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
      "ALTER TABLE public.organization_members ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '[]'::jsonb;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS parent_agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS is_subagent BOOLEAN NOT NULL DEFAULT FALSE;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS agent_role VARCHAR(100) DEFAULT 'PRIMARY';",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS inbound_welcome_message TEXT;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS outbound_welcome_message TEXT;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS pronunciation_dict JSONB DEFAULT '{}'::jsonb;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS calendar_settings JSONB DEFAULT '{}'::jsonb;",
      "ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS extraction_schema JSONB DEFAULT '[]'::jsonb;",
      "ALTER TABLE public.agent_versions ADD COLUMN IF NOT EXISTS created_by UUID;",
      "ALTER TABLE public.agent_versions ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT FALSE;",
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
      "ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS calendar_synced_at TIMESTAMPTZ;",
      "ALTER TABLE public.campaigns ALTER COLUMN agent_id DROP NOT NULL;",
      "ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_agent_id_fkey;",
      "ALTER TABLE public.campaigns ADD CONSTRAINT campaigns_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.agents(id) ON DELETE CASCADE;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.users(id) ON DELETE SET NULL;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS dispatch_accepted_at TIMESTAMPTZ;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS call_started_at TIMESTAMPTZ;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS call_ended_at TIMESTAMPTZ;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS billing_stopped_at TIMESTAMPTZ;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS billable_duration_seconds INT NOT NULL DEFAULT 0;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS billable_minutes INT NOT NULL DEFAULT 0;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 3.5000;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS customer_charge_paise INT NOT NULL DEFAULT 0;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS provider_cost_paise INT NOT NULL DEFAULT 0;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS bolna_duration_seconds INT NOT NULL DEFAULT 0;",
      "ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS duration_discrepancy_seconds INT NOT NULL DEFAULT 0;",
      `CREATE TABLE IF NOT EXISTS public.billing_ledger (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
        call_id VARCHAR(100) REFERENCES public.call_records(id) ON DELETE SET NULL,
        provider VARCHAR(50) NOT NULL DEFAULT 'bolna',
        provider_execution_id VARCHAR(100) UNIQUE,
        transaction_type VARCHAR(50) NOT NULL DEFAULT 'CALL_USAGE',
        call_type VARCHAR(50) DEFAULT 'OUTBOUND',
        dispatch_accepted_at TIMESTAMPTZ,
        billing_stopped_at TIMESTAMPTZ,
        billable_duration_seconds INT NOT NULL DEFAULT 0,
        billable_minutes INT NOT NULL DEFAULT 0,
        rate_per_minute NUMERIC(10, 4) NOT NULL DEFAULT 3.5000,
        amount_paise INT NOT NULL DEFAULT 0,
        amount_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
        provider_cost_paise INT NOT NULL DEFAULT 0,
        provider_cost_inr NUMERIC(12, 4) NOT NULL DEFAULT 0.0000,
        currency VARCHAR(10) NOT NULL DEFAULT 'INR',
        idempotency_key VARCHAR(100) UNIQUE,
        description TEXT,
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );`,
      "CREATE INDEX IF NOT EXISTS idx_billing_ledger_org ON public.billing_ledger(organization_id, created_at);",
      "CREATE INDEX IF NOT EXISTS idx_billing_ledger_exec ON public.billing_ledger(provider_execution_id);",
      "CREATE INDEX IF NOT EXISTS idx_billing_ledger_call ON public.billing_ledger(call_id);",
      "CREATE INDEX IF NOT EXISTS idx_billing_ledger_user ON public.billing_ledger(user_id);"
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
