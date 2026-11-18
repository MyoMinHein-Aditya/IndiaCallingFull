import pg from 'pg';

async function migrate() {
  const pool = new pg.Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

  const stmts = [
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS company VARCHAR(255);`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS location VARCHAR(255);`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS assigned_sales_rep VARCHAR(255);`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_analysis JSONB;`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS lead_temperature VARCHAR(50);`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_confidence NUMERIC(4, 2);`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS recommended_next_action TEXT;`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS follow_up_required BOOLEAN DEFAULT FALSE;`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS follow_up_status VARCHAR(50) DEFAULT 'PENDING';`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS last_analyzed_call_id VARCHAR(100);`,
    `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_analysis_status VARCHAR(50) DEFAULT 'PENDING';`,
    `CREATE TABLE IF NOT EXISTS public.transcript_lead_analyses (
      id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      call_id VARCHAR(100) NOT NULL REFERENCES public.call_records(id) ON DELETE CASCADE,
      organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
      campaign_id VARCHAR(100) REFERENCES public.campaigns(id) ON DELETE SET NULL,
      lead_id VARCHAR(100) REFERENCES public.leads(id) ON DELETE SET NULL,
      analysis_version VARCHAR(20) NOT NULL DEFAULT '1.0',
      lead_qualified BOOLEAN NOT NULL DEFAULT FALSE,
      lead_temperature VARCHAR(50) NOT NULL DEFAULT 'UNCLASSIFIED',
      confidence NUMERIC(4, 2) DEFAULT 0.00,
      customer JSONB DEFAULT '{}'::jsonb,
      interest JSONB DEFAULT '{}'::jsonb,
      conversation_analysis JSONB DEFAULT '{}'::jsonb,
      sales JSONB DEFAULT '{}'::jsonb,
      raw_llm_output TEXT,
      structured_output JSONB NOT NULL DEFAULT '{}'::jsonb,
      status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
      error_message TEXT,
      analyzed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
      CONSTRAINT uq_call_analysis_version UNIQUE (call_id, analysis_version)
    );`,
    `CREATE INDEX IF NOT EXISTS idx_transcript_analyses_org ON public.transcript_lead_analyses(organization_id);`,
    `CREATE INDEX IF NOT EXISTS idx_transcript_analyses_camp ON public.transcript_lead_analyses(campaign_id);`,
    `CREATE INDEX IF NOT EXISTS idx_transcript_analyses_temp ON public.transcript_lead_analyses(lead_temperature);`,
    `CREATE TABLE IF NOT EXISTS public.lead_temperature_audits (
      id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      lead_id VARCHAR(100) NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
      organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
      previous_temperature VARCHAR(50) NOT NULL,
      new_temperature VARCHAR(50) NOT NULL,
      reason TEXT,
      actor_user_id VARCHAR(100),
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
    );`
  ];

  for (const s of stmts) {
    try {
      await pool.query(s);
      console.log('Migrated:', s.slice(0, 45));
    } catch (e) {
      console.warn('Notice:', e.message);
    }
  }

  await pool.end();
  console.log('Master Campaign & AI Leads migration complete.');
}

migrate();
