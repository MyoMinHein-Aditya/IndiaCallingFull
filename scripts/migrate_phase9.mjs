import pg from 'pg';
const { Pool } = pg;

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';
const pool = new Pool({ connectionString });

async function migrate() {
  console.log('--- Running Phase 9 Notifications & Preferences Migration ---');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Table for user-level notification preferences
    console.log('Creating table public.user_notification_preferences...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.user_notification_preferences (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        
        -- In-App toggles
        in_app_campaigns BOOLEAN NOT NULL DEFAULT true,
        in_app_calls BOOLEAN NOT NULL DEFAULT true,
        in_app_appointments BOOLEAN NOT NULL DEFAULT true,
        in_app_billing BOOLEAN NOT NULL DEFAULT true,
        in_app_integrations BOOLEAN NOT NULL DEFAULT true,
        
        -- Email toggles
        email_campaigns BOOLEAN NOT NULL DEFAULT false,
        email_calls BOOLEAN NOT NULL DEFAULT false,
        email_appointments BOOLEAN NOT NULL DEFAULT true,
        email_billing BOOLEAN NOT NULL DEFAULT true,
        email_integrations BOOLEAN NOT NULL DEFAULT true,
        
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        CONSTRAINT uq_user_org_notification_pref UNIQUE (user_id, organization_id)
      );
    `);

    // 2. Table for notifications
    console.log('Creating table public.notifications...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.notifications (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
        category VARCHAR(50) NOT NULL CHECK (category IN ('CAMPAIGN', 'CALL', 'APPOINTMENT', 'BILLING', 'INTEGRATION', 'SYSTEM')),
        type VARCHAR(100) NOT NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        priority VARCHAR(20) NOT NULL DEFAULT 'INFO' CHECK (priority IN ('INFO', 'WARNING', 'CRITICAL', 'SUCCESS')),
        link VARCHAR(255),
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        is_read BOOLEAN NOT NULL DEFAULT false,
        read_at TIMESTAMPTZ,
        idempotency_key VARCHAR(255),
        email_status VARCHAR(50) NOT NULL DEFAULT 'NOT_CONFIGURED' CHECK (email_status IN ('NOT_CONFIGURED', 'PENDING', 'SENT', 'FAILED', 'DISABLED_BY_PREFERENCE')),
        email_sent_at TIMESTAMPTZ,
        email_error TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );
    `);

    // 3. Indexes
    console.log('Creating notification indexes...');
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_notifications_user_org_read 
        ON public.notifications(organization_id, user_id, is_read, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_notifications_org_unread 
        ON public.notifications(organization_id, is_read);
      CREATE INDEX IF NOT EXISTS idx_notifications_category 
        ON public.notifications(category);
      CREATE INDEX IF NOT EXISTS idx_notifications_idempotency 
        ON public.notifications(organization_id, idempotency_key) 
        WHERE idempotency_key IS NOT NULL;
    `);

    await client.query('COMMIT');
    console.log('✅ Phase 9 migration completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
