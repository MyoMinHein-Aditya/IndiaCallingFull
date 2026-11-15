import pg from 'pg';
const { Pool } = pg;

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';
const pool = new Pool({ connectionString });

async function migrate() {
  console.log('--- Running Phase 11 Client Legal & Compliance Controls Migration ---');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Organization Compliance Settings
    console.log('Creating table public.organization_compliance_settings...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.organization_compliance_settings (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        
        -- DLT Registration Details (TRAI / TCCCPR 2018)
        dlt_entity_id VARCHAR(100),
        dlt_telemarketer_id VARCHAR(100),
        dlt_header_id VARCHAR(20),
        dlt_registration_status VARCHAR(50) NOT NULL DEFAULT 'PENDING' 
          CHECK (dlt_registration_status IN ('REGISTERED', 'PENDING', 'NOT_REGISTERED', 'EXEMPT_INTERNAL')),
        
        -- AI Disclosure Safeguards
        ai_disclosure_enabled BOOLEAN NOT NULL DEFAULT true,
        ai_disclosure_text TEXT NOT NULL DEFAULT 'Namaste, this is an automated AI calling assistant from {{organization_name}}.',
        
        -- Call Recording & Privacy Notice
        call_recording_notice_enabled BOOLEAN NOT NULL DEFAULT true,
        call_recording_notice_text TEXT NOT NULL DEFAULT 'This call is recorded for quality, service training, and regulatory compliance purposes.',
        recording_consent_mode VARCHAR(50) NOT NULL DEFAULT 'MANDATORY_NOTICE'
          CHECK (recording_consent_mode IN ('MANDATORY_NOTICE', 'EXPLICIT_OPT_IN')),
        
        -- Calling Categories & Statutory Time Windows
        default_calling_category VARCHAR(50) NOT NULL DEFAULT 'SERVICE_IMPLICIT'
          CHECK (default_calling_category IN ('TRANSACTIONAL', 'SERVICE_IMPLICIT', 'SERVICE_EXPLICIT', 'PROMOTIONAL')),
        enforce_trai_hours BOOLEAN NOT NULL DEFAULT true,
        sunday_calling_enabled BOOLEAN NOT NULL DEFAULT false,
        national_holidays_restricted BOOLEAN NOT NULL DEFAULT true,
        
        -- DPDP Act 2023 Data Retention
        data_retention_days INT NOT NULL DEFAULT 180,
        telephony_cdr_statutory_retention_days INT NOT NULL DEFAULT 730,
        dpdp_dpo_contact VARCHAR(255),
        
        -- Regulatory flags & disclaimer
        legal_disclaimer_acknowledged BOOLEAN NOT NULL DEFAULT true,
        regulatory_review_flagged BOOLEAN NOT NULL DEFAULT false,
        regulatory_review_notes TEXT,
        
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        CONSTRAINT uq_org_compliance_settings UNIQUE (organization_id)
      );
    `);

    // 2. Suppression & DND List
    console.log('Creating table public.compliance_suppression_list...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.compliance_suppression_list (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        phone VARCHAR(50) NOT NULL,
        reason VARCHAR(100) NOT NULL DEFAULT 'CUSTOMER_OPT_OUT'
          CHECK (reason IN ('CUSTOMER_OPT_OUT', 'TRAI_DND_REGISTRY', 'VOICE_KEYPRESS_STOP', 'LEGAL_REQUEST', 'ADMIN_ACTION')),
        source VARCHAR(100) NOT NULL DEFAULT 'MANUAL'
          CHECK (source IN ('MANUAL', 'CALL_OPT_OUT', 'API', 'CSV_IMPORT', 'CUSTOMER_PORTAL')),
        notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        CONSTRAINT uq_org_phone_suppression UNIQUE (organization_id, phone)
      );
    `);

    // 3. Deletion Requests (DPDP Act 2023 - Right to Erasure)
    console.log('Creating table public.compliance_deletion_requests...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.compliance_deletion_requests (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        requested_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
        customer_phone VARCHAR(50) NOT NULL,
        customer_email VARCHAR(255),
        status VARCHAR(50) NOT NULL DEFAULT 'PENDING'
          CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED')),
        reason TEXT NOT NULL,
        rejection_reason TEXT,
        statutory_retention_notes TEXT,
        processed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );
    `);

    // 4. Consent Records
    console.log('Creating table public.compliance_consent_records...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.compliance_consent_records (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        lead_id VARCHAR(100) REFERENCES public.leads(id) ON DELETE SET NULL,
        phone VARCHAR(50) NOT NULL,
        consent_status VARCHAR(50) NOT NULL
          CHECK (consent_status IN ('CONSENT_GRANTED', 'PENDING_CONSENT', 'REVOKED', 'EXPIRED')),
        consent_source VARCHAR(100) NOT NULL,
        consent_scope VARCHAR(100) NOT NULL DEFAULT 'SERVICE_AND_PROMOTIONAL',
        proof_reference VARCHAR(255),
        recorded_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        expires_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );
    `);

    // Indexes
    console.log('Creating compliance indexes...');
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_suppression_org_phone ON public.compliance_suppression_list(organization_id, phone);
      CREATE INDEX IF NOT EXISTS idx_deletion_requests_org_status ON public.compliance_deletion_requests(organization_id, status);
      CREATE INDEX IF NOT EXISTS idx_consent_records_org_phone ON public.compliance_consent_records(organization_id, phone, consent_status);
    `);

    await client.query('COMMIT');
    console.log('✅ Phase 11 migration completed successfully.');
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
