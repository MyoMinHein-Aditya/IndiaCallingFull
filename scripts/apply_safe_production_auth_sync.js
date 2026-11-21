const fs = require('fs');
const { Pool } = require('pg');

async function syncDb(connectionString, name) {
  console.log(`\n======================================================`);
  console.log(`Starting Safe Auth & Schema Sync on: ${name}`);
  console.log(`======================================================`);

  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('localhost') ? false : { rejectUnauthorized: false },
  });

  try {
    // 1. Ensure columns on public.users
    console.log('1. Ensuring public.users columns...');
    await pool.query(`ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;`);

    // 2. Ensure platform_admins table and unique constraint
    console.log('2. Ensuring public.platform_admins table & constraints...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.platform_admins (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        role VARCHAR(50) DEFAULT 'SUPER_ADMIN',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Add unique constraint on user_id safely
    try {
      await pool.query(`ALTER TABLE public.platform_admins ADD CONSTRAINT uq_platform_admin_user UNIQUE (user_id);`);
    } catch (e) {
      // already exists or duplicate
    }

    // 3. Ensure super_admin_audit_logs table
    console.log('3. Ensuring public.super_admin_audit_logs table...');
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.super_admin_audit_logs (
        id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
        actor_user_id VARCHAR(100) NOT NULL,
        action VARCHAR(100) NOT NULL,
        target_organization_id VARCHAR(100),
        reason TEXT,
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
      );
    `);

    // 4. Ensure organization control columns
    console.log('4. Ensuring organization control columns...');
    await pool.query(`
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspended_by VARCHAR(100);
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS resumed_at TIMESTAMPTZ;
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS resumed_by VARCHAR(100);
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivated_by VARCHAR(100);
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivation_reason TEXT;
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deletion_reason TEXT;
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS calling_suspended BOOLEAN DEFAULT FALSE;
      ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspension_reason TEXT;
    `);

    // 5. Ensure Super Admin users exist
    console.log('5. Upserting Super Admin accounts...');
    // superadmin@indiacalling.ai
    await pool.query(`
      INSERT INTO public.users (id, email, password_hash, full_name, is_active, is_super_admin)
      VALUES (
        '8bfa58dc-65ef-4121-8694-0988d3b0c4b8',
        'superadmin@indiacalling.ai',
        '$2b$10$soejeDCh1oaRb.8FUqQIe.Rfbrv0DDJ/tO0.S2WbZYxlPSWVprz/S',
        'India Calling Super Admin',
        TRUE,
        TRUE
      )
      ON CONFLICT (email) DO UPDATE
      SET is_super_admin = TRUE, is_active = TRUE;
    `);

    // indiacalling.ai@gmail.com
    await pool.query(`
      INSERT INTO public.users (id, email, password_hash, full_name, is_active, is_super_admin)
      VALUES (
        'ddf5c356-146b-4f55-9e5a-c1a23a6ee9f6',
        'indiacalling.ai@gmail.com',
        '$2b$10$xPiUaZBP5N1lObIVnZ2rsea.J2ln561RgtFH1ktUgNKTRYNC6uJG6',
        'India Calling Super Admin',
        TRUE,
        TRUE
      )
      ON CONFLICT (email) DO UPDATE
      SET is_super_admin = TRUE, is_active = TRUE;
    `);

    // Enroll in platform_admins
    const superUsers = await pool.query(`
      SELECT id FROM public.users WHERE email IN ('superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com');
    `);
    for (const su of superUsers.rows) {
      await pool.query(`
        DELETE FROM public.platform_admins WHERE user_id = $1;
      `, [su.id]);
      await pool.query(`
        INSERT INTO public.platform_admins (user_id, role) VALUES ($1, 'SUPER_ADMIN');
      `, [su.id]);
    }

    // Strictly remove Super Admin accounts from tenant organization_members
    await pool.query(`
      DELETE FROM public.organization_members
      WHERE user_id IN (
        SELECT id FROM public.users WHERE email IN ('superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com')
      );
    `);

    // 6. Ensure EduTech organization & admin exist
    console.log('6. Ensuring EduTech organization and admin...');
    await pool.query(`
      INSERT INTO public.organizations (
        id, name, legal_name, slug, industry, telephony_rate_per_min, balance_inr, reserved_balance_inr, is_active, billing_mode, billing_cycle, credit_limit_inr, calling_suspended
      ) VALUES (
        'org_edutech_mwnim9e6',
        'EduTech',
        'EduTech Learning Solutions Private Limited',
        'edutech',
        'Education',
        3.50,
        0.0000,
        0.0000,
        TRUE,
        'POSTPAID',
        'MONTHLY',
        25000.0000,
        FALSE
      )
      ON CONFLICT (id) DO UPDATE
      SET is_active = TRUE;
    `);

    await pool.query(`
      INSERT INTO public.users (id, email, password_hash, full_name, is_active, is_super_admin)
      VALUES (
        'dd6c3f51-d3e2-4f72-8025-1994f349f505',
        'admin@edutech.io',
        '$2b$10$DmvnybOJtY8rTEpI3SMT2OUVjZeznEL4JV7FWjvHkNrKoGoJ91Fz2',
        'EduTech Administrator',
        TRUE,
        FALSE
      )
      ON CONFLICT (email) DO UPDATE
      SET is_super_admin = FALSE, is_active = TRUE;
    `);

    await pool.query(`
      DELETE FROM public.organization_members 
      WHERE organization_id = 'org_edutech_mwnim9e6' 
        AND user_id = (SELECT id FROM public.users WHERE email = 'admin@edutech.io');
    `);

    await pool.query(`
      INSERT INTO public.organization_members (
        id, organization_id, user_id, role, permissions, is_active
      ) VALUES (
        '9555ded2-d766-43c7-a7e4-e21d8dd3ebba',
        'org_edutech_mwnim9e6',
        (SELECT id FROM public.users WHERE email = 'admin@edutech.io'),
        'ORGANIZATION_OWNER',
        '["*"]'::jsonb,
        TRUE
      );
    `);

    // 7. Ensure Organization Admins are NOT Super Admins and NOT in platform_admins
    console.log('7. Ensuring Organization Admins are strictly scoped to organizations...');
    await pool.query(`
      UPDATE public.users
      SET is_super_admin = FALSE
      WHERE email NOT IN ('superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com');
    `);

    await pool.query(`
      DELETE FROM public.platform_admins
      WHERE user_id IN (
        SELECT id FROM public.users WHERE email NOT IN ('superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com')
      );
    `);

    // 8. Verification
    const usersRes = await pool.query(`
      SELECT u.id, u.email, u.full_name, u.is_super_admin, 
             pa.role as platform_role, 
             om.organization_id, om.role as org_role, o.name as org_name
      FROM public.users u
      LEFT JOIN public.platform_admins pa ON pa.user_id = u.id
      LEFT JOIN public.organization_members om ON om.user_id = u.id
      LEFT JOIN public.organizations o ON o.id = om.organization_id
      ORDER BY u.email;
    `);
    console.log(`\nVerified users on ${name}:`);
    console.table(usersRes.rows);

  } catch (err) {
    console.error(`Error syncing ${name}:`, err);
    throw err;
  } finally {
    await pool.end();
  }
}

async function main() {
  // Sync local DB if available
  try {
    await syncDb('postgresql://postgres:postgres@localhost:5432/indiacalling_v2', 'Local DB');
  } catch (e) {
    console.warn('Local DB sync notice:', e.message);
  }

  // Sync Production Supabase DB
  const vercelEnv = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = vercelEnv.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  if (dbMatch) {
    await syncDb(dbMatch[1], 'Production Supabase DB');
  }
}

main().catch(err => {
  console.error('Fatal sync error:', err);
  process.exit(1);
});
