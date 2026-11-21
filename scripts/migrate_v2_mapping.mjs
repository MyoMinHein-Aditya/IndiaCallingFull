import pg from 'pg';

const pool = new pg.Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function migrate() {
  console.log('Running v2 functional mapping migration...');

  // 1. Create organization_invitations table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.organization_invitations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id VARCHAR(255) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
      email VARCHAR(255) NOT NULL,
      full_name VARCHAR(255) NOT NULL,
      role VARCHAR(50) NOT NULL DEFAULT 'ORGANIZATION_OWNER',
      token VARCHAR(255) UNIQUE NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      accepted_at TIMESTAMPTZ,
      created_by VARCHAR(255),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_org_invitations_token ON public.organization_invitations(token);
    CREATE INDEX IF NOT EXISTS idx_org_invitations_org_email ON public.organization_invitations(organization_id, email);
  `);
  console.log('Created table public.organization_invitations');

  // 2. Ensure EduTech organization exists as requested by the user
  const eduCheck = await pool.query(`SELECT id FROM public.organizations WHERE name ILIKE '%EduTech%' OR slug ILIKE '%edutech%'`);
  if (eduCheck.rowCount === 0) {
    const eduOrgId = `org_edutech_${Date.now().toString(36)}`;
    await pool.query(`
      INSERT INTO public.organizations (
        id, name, legal_name, slug, industry, telephony_rate_per_min,
        balance_inr, reserved_balance_inr, is_active, billing_mode, credit_limit_inr, calling_suspended, created_at
      ) VALUES ($1, 'EduTech', 'EduTech Learning Solutions Private Limited', 'edutech', 'Education', 3.50, 0, 0, TRUE, 'POSTPAID', 25000, FALSE, NOW())
    `, [eduOrgId]);
    console.log(`Created EduTech organization (${eduOrgId})`);

    // Create initial admin user for EduTech
    const eduAdminEmail = 'admin@edutech.io';
    const userCheck = await pool.query(`SELECT id FROM public.users WHERE email = $1`, [eduAdminEmail]);
    let eduUserId;
    if (userCheck.rowCount === 0) {
      eduUserId = crypto.randomUUID();
      // Temporary hash that will be replaced when they accept invitation / set password
      const tempHash = '$2a$10$wK1GvjZ/Fp4sJvXmQzYfE.yN.8Fj0fK3rC7yT3lB4sL1mH2oN7v.a'; 
      await pool.query(`
        INSERT INTO public.users (id, email, password_hash, full_name, is_active, created_at)
        VALUES ($1, $2, $3, 'EduTech Administrator', TRUE, NOW())
      `, [eduUserId, eduAdminEmail, tempHash]);
    } else {
      eduUserId = userCheck.rows[0].id;
    }

    await pool.query(`
      INSERT INTO public.organization_members (organization_id, user_id, role, permissions, is_active, created_at)
      VALUES ($1, $2, 'ORGANIZATION_OWNER', '["*"]'::jsonb, TRUE, NOW())
      ON CONFLICT (organization_id, user_id) DO NOTHING
    `, [eduOrgId, eduUserId]);
    console.log(`Linked EduTech owner membership (${eduAdminEmail})`);
  } else {
    console.log(`EduTech already exists: ${eduCheck.rows[0].id}`);
  }

  // 3. Ensure deleted_at and termination columns exist on organizations for safe termination
  await pool.query(`
    ALTER TABLE public.organizations 
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(255),
    ADD COLUMN IF NOT EXISTS deletion_reason TEXT;
  `);
  console.log('Added soft-deletion columns to public.organizations');

  await pool.end();
  console.log('Migration completed successfully.');
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
