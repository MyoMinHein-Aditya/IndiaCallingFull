import pg from 'pg';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

async function migratePhase8() {
  const client = new Client({ connectionString });
  await client.connect();

  console.log('Applying Phase 8 CRM Webhook schema updates...');

  // 1. Create public.crm_webhook_configs table
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.crm_webhook_configs (
      id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
      name VARCHAR(255) NOT NULL DEFAULT 'Primary CRM Webhook',
      url TEXT NOT NULL,
      secret_encrypted TEXT NOT NULL,
      secret_prefix VARCHAR(50) NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      events JSONB NOT NULL DEFAULT '["lead.created", "call.completed", "appointment.created"]'::jsonb,
      rate_limit_per_minute INT NOT NULL DEFAULT 60,
      consecutive_failures INT NOT NULL DEFAULT 0,
      last_delivery_at TIMESTAMPTZ,
      last_delivery_status VARCHAR(50),
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
      CONSTRAINT uq_crm_webhook_org UNIQUE (organization_id)
    );
  `);

  // 2. Create public.crm_webhook_deliveries table
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.crm_webhook_deliveries (
      id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
      config_id VARCHAR(100) REFERENCES public.crm_webhook_configs(id) ON DELETE CASCADE,
      event_type VARCHAR(100) NOT NULL,
      event_id VARCHAR(100) NOT NULL,
      destination_url TEXT NOT NULL,
      request_headers JSONB NOT NULL,
      request_payload JSONB NOT NULL,
      response_status INT,
      response_headers JSONB,
      response_body TEXT,
      duration_ms INT,
      status VARCHAR(50) NOT NULL CHECK (status IN ('DELIVERED', 'FAILED', 'PENDING_RETRY')),
      attempt_number INT NOT NULL DEFAULT 1,
      max_attempts INT NOT NULL DEFAULT 3,
      next_retry_at TIMESTAMPTZ,
      error_message TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
    );
  `);

  // 3. Create indexes
  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_crm_webhook_deliveries_org 
    ON public.crm_webhook_deliveries(organization_id, created_at DESC);
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_crm_webhook_deliveries_event 
    ON public.crm_webhook_deliveries(event_id);
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_crm_webhook_deliveries_retry 
    ON public.crm_webhook_deliveries(status, next_retry_at);
  `);

  console.log('Phase 8 schema updates applied successfully.');
  await client.end();
}

migratePhase8().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
