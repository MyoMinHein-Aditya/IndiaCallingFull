import pg from 'pg';

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function runMigration() {
  const client = await pool.connect();
  try {
    console.log('Starting Projects Table Migration...');
    await client.query('BEGIN');

    // 1. Create projects table
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.projects (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        main_agent_id VARCHAR(100) REFERENCES public.agents(id) ON DELETE SET NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );
    `);

    // 2. Add project_id column to campaigns table
    await client.query(`
      ALTER TABLE public.campaigns 
      ADD COLUMN IF NOT EXISTS project_id VARCHAR(100) REFERENCES public.projects(id) ON DELETE SET NULL;
    `);

    // 3. Add project_id column to call_records table
    await client.query(`
      ALTER TABLE public.call_records 
      ADD COLUMN IF NOT EXISTS project_id VARCHAR(100) REFERENCES public.projects(id) ON DELETE SET NULL;
    `);

    // 4. Create indexes
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_projects_org ON public.projects(organization_id);
      CREATE INDEX IF NOT EXISTS idx_campaigns_project ON public.campaigns(project_id);
      CREATE INDEX IF NOT EXISTS idx_call_records_project ON public.call_records(project_id);
    `);

    await client.query('COMMIT');
    console.log('Projects table migration completed successfully.');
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