const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=([^\r\n]+)/);
const dbUrl = dbMatch[1].trim().replace(/^["']|["']$/g, '');

const pool = new Pool({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30000,
});

const statements = [
  // 1. Agents table columns
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS raw_prompt TEXT;`,
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS hangup_message TEXT DEFAULT 'धन्यवाद जी, आपका दिन शुभ रहे।';`,
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_number VARCHAR(50) DEFAULT '+919876543210';`,
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS prompt_version INT NOT NULL DEFAULT 1;`,
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS temperature NUMERIC(3, 2) NOT NULL DEFAULT 0.20;`,
  `ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS azure_deployment VARCHAR(100) DEFAULT 'gpt-4.1-mini';`,

  // 2. Call records project_id
  `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS project_id VARCHAR(100);`,

  // 3. Leads table columns
  `ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS custom_message TEXT;`,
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

  // 4. Missing analytical tables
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
  );`,
  `CREATE INDEX IF NOT EXISTS idx_lead_temp_audits_lead ON public.lead_temperature_audits(lead_id);`,
  `CREATE INDEX IF NOT EXISTS idx_lead_temp_audits_org ON public.lead_temperature_audits(organization_id);`,
];

async function main() {
  console.log('Connecting to Supabase...');
  const start = Date.now();
  let successCount = 0;
  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    try {
      await pool.query(stmt);
      successCount++;
      const snippet = stmt.replace(/\s+/g, ' ').substring(0, 60);
      console.log(`[${i + 1}/${statements.length}] OK: ${snippet}...`);
    } catch (err) {
      console.error(`[${i + 1}/${statements.length}] FAIL:`, err.message);
    }
  }
  console.log(`\nMigration completed in ${Date.now() - start}ms: ${successCount}/${statements.length} successful`);
  await pool.end();
}

main();
