const fs = require('fs');
const { Pool } = require('pg');
const env = fs.readFileSync('.env.production.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
const pool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });

async function main() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.platform_admins (
      id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      role VARCHAR(50) DEFAULT 'SUPER_ADMIN',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log('platform_admins created.');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.organization_invitations (
      id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
      email VARCHAR(255) NOT NULL,
      full_name VARCHAR(255),
      role VARCHAR(50) NOT NULL DEFAULT 'MEMBER',
      token VARCHAR(100) NOT NULL UNIQUE,
      created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
      expires_at TIMESTAMPTZ NOT NULL,
      accepted_at TIMESTAMPTZ
    );
  `);
  console.log('organization_invitations created.');

  await pool.end();
}

main().catch(console.error);
