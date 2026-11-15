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
    console.log('Connected to PostgreSQL for Phase 4 migration.');

    // 1. Add qualification_status, consent_status, source, notes to public.leads
    await client.query(`
      ALTER TABLE public.leads 
      ADD COLUMN IF NOT EXISTS qualification_status VARCHAR(50) DEFAULT 'UNQUALIFIED',
      ADD COLUMN IF NOT EXISTS consent_status VARCHAR(50) DEFAULT 'PENDING_CONSENT',
      ADD COLUMN IF NOT EXISTS consent_recorded_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS consent_source VARCHAR(100),
      ADD COLUMN IF NOT EXISTS source VARCHAR(100) DEFAULT 'MANUAL',
      ADD COLUMN IF NOT EXISTS notes TEXT;
    `);

    // Add constraint if not exists
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'leads_qualification_status_check'
        ) THEN
          ALTER TABLE public.leads 
          ADD CONSTRAINT leads_qualification_status_check 
          CHECK (qualification_status IN ('HOT', 'WARM', 'COLD', 'CALLBACK_REQUESTED', 'APPOINTMENT_REQUESTED', 'NOT_INTERESTED', 'UNQUALIFIED', 'NEEDS_REVIEW'));
        END IF;
      END $$;
    `);

    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'leads_consent_status_check'
        ) THEN
          ALTER TABLE public.leads 
          ADD CONSTRAINT leads_consent_status_check 
          CHECK (consent_status IN ('CONSENT_GRANTED', 'PENDING_CONSENT', 'REVOKED', 'EXEMPT'));
        END IF;
      END $$;
    `);

    // 2. Create lead_activities table
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.lead_activities (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        lead_id VARCHAR(100) NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        activity_type VARCHAR(50) NOT NULL,
        description TEXT NOT NULL,
        performed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );
      CREATE INDEX IF NOT EXISTS idx_lead_activities_lead ON public.lead_activities(lead_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_lead_activities_org ON public.lead_activities(organization_id);
    `);

    // 3. Create lead_notes table
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.lead_notes (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        lead_id VARCHAR(100) NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );
      CREATE INDEX IF NOT EXISTS idx_lead_notes_lead ON public.lead_notes(lead_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_lead_notes_org ON public.lead_notes(organization_id);
    `);

    // 4. Indexes
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_leads_org_phone ON public.leads(organization_id, phone_e164);
      CREATE INDEX IF NOT EXISTS idx_leads_qualification ON public.leads(organization_id, qualification_status);
      CREATE INDEX IF NOT EXISTS idx_leads_campaign ON public.leads(organization_id, campaign_id);
    `);

    console.log('Phase 4 database migration completed successfully.');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigration();
