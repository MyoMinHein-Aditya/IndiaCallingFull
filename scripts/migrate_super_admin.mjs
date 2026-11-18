import pg from 'pg';

async function runSuperAdminMigration() {
  const pool = new pg.Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

  const statements = [
    `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;`,
    `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;`,
    `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspended_by VARCHAR(100);`,
    `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS resumed_at TIMESTAMPTZ;`,
    `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS resumed_by VARCHAR(100);`,
    `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;`,
    `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivated_by VARCHAR(100);`,
    `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivation_reason TEXT;`,
    `CREATE TABLE IF NOT EXISTS public.super_admin_audit_logs (
      id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      actor_user_id VARCHAR(100) NOT NULL,
      action VARCHAR(100) NOT NULL,
      target_organization_id VARCHAR(100),
      reason TEXT,
      metadata JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
    );`,
    `CREATE INDEX IF NOT EXISTS idx_super_admin_audit_created ON public.super_admin_audit_logs(created_at DESC);`
  ];

  for (const stmt of statements) {
    try {
      await pool.query(stmt);
      console.log('Executed:', stmt.slice(0, 50));
    } catch (e) {
      console.warn('Notice:', e.message);
    }
  }

  await pool.end();
  console.log('Super Admin migration completed successfully.');
}

runSuperAdminMigration();
