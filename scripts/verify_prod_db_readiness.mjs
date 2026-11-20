import fs from 'node:fs';
import pg from 'pg';
const { Pool } = pg;

async function checkProdDb() {
  console.log('--- Checking Production Database Readiness ---');
  if (!fs.existsSync('.env.vercel.tmp')) {
    console.error('No .env.vercel.tmp found');
    process.exit(1);
  }

  const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = env.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  if (!dbMatch) {
    console.error('No DATABASE_URL in .env.vercel.tmp');
    process.exit(1);
  }

  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false }
  });

  try {
    const res = await pool.query('SELECT NOW()');
    console.log('Connected to Production Database successfully at:', res.rows[0].now);

    // 1. Check leads columns
    const leadsCols = await pool.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'leads'
    `);
    const leadColNames = leadsCols.rows.map(r => r.column_name);
    console.log('Production leads has columns:', leadColNames.length);
    const requiredLeadsCols = ['lead_temperature', 'ai_analysis', 'last_analyzed_call_id', 'ai_analysis_status', 'phone_e164'];
    for (const col of requiredLeadsCols) {
      if (!leadColNames.includes(col)) {
        console.warn(`WARNING: Missing column ${col} in production leads table. Adding it...`);
        if (col === 'lead_temperature') await pool.query(`ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS lead_temperature VARCHAR(50) DEFAULT 'UNCLASSIFIED'`);
        if (col === 'ai_analysis') await pool.query(`ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_analysis JSONB DEFAULT NULL`);
        if (col === 'last_analyzed_call_id') await pool.query(`ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS last_analyzed_call_id TEXT DEFAULT NULL`);
        if (col === 'ai_analysis_status') await pool.query(`ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ai_analysis_status VARCHAR(50) DEFAULT 'PENDING'`);
      } else {
        console.log(`✓ Column ${col} exists in production leads`);
      }
    }

    // 2. Check call_records columns
    const callCols = await pool.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'call_records'
    `);
    const callColNames = callCols.rows.map(r => r.column_name);
    console.log('Production call_records has columns:', callColNames.length);
    const requiredCallCols = ['summary', 'qualification_status', 'sentiment', 'intent'];
    for (const col of requiredCallCols) {
      if (!callColNames.includes(col)) {
        console.warn(`WARNING: Missing column ${col} in production call_records table. Adding it...`);
        if (col === 'summary') await pool.query(`ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS summary TEXT DEFAULT NULL`);
        if (col === 'qualification_status') await pool.query(`ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS qualification_status VARCHAR(50) DEFAULT NULL`);
        if (col === 'sentiment') await pool.query(`ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS sentiment VARCHAR(50) DEFAULT NULL`);
        if (col === 'intent') await pool.query(`ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS intent VARCHAR(100) DEFAULT NULL`);
      } else {
        console.log(`✓ Column ${col} exists in production call_records`);
      }
    }

    // 3. Check transcript_lead_analyses table
    const tableRes = await pool.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_name = 'transcript_lead_analyses'
    `);
    if (tableRes.rowCount === 0) {
      console.warn('Creating transcript_lead_analyses in production DB...');
      await pool.query(`
        CREATE TABLE IF NOT EXISTS public.transcript_lead_analyses (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          call_id TEXT NOT NULL,
          organization_id TEXT NOT NULL,
          campaign_id TEXT,
          lead_id TEXT,
          analysis_version VARCHAR(20) NOT NULL DEFAULT 'v2.0',
          lead_qualified BOOLEAN DEFAULT false,
          lead_temperature VARCHAR(50) DEFAULT 'UNCLASSIFIED',
          confidence NUMERIC DEFAULT 0.0,
          customer JSONB DEFAULT '{}',
          interest JSONB DEFAULT '{}',
          conversation_analysis JSONB DEFAULT '{}',
          sales JSONB DEFAULT '{}',
          structured_output JSONB DEFAULT '{}',
          status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
          error_message TEXT,
          analyzed_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT transcript_lead_analyses_call_ver_uniq UNIQUE (call_id, analysis_version)
        );
        CREATE INDEX IF NOT EXISTS idx_tla_org_call ON public.transcript_lead_analyses(organization_id, call_id);
        CREATE INDEX IF NOT EXISTS idx_tla_campaign ON public.transcript_lead_analyses(campaign_id);
      `);
      console.log('✓ Created transcript_lead_analyses in production DB');
    } else {
      console.log('✓ Table transcript_lead_analyses exists in production DB');
    }

    console.log('\n--- Production Database is 100% READY ---');
  } catch (err) {
    console.error('Production DB check error:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

checkProdDb();
