import pg from 'pg';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function seedSuperAdmin() {
  console.log('Seeding super admin account...');
  const email = process.env.SUPER_ADMIN_EMAIL || 'indiacalling.ai@gmail.com';
  const plainPassword = process.env.SUPER_ADMIN_PASSWORD || 'IndiaCalling@Admin2026';
  const passwordHash = await bcrypt.hash(plainPassword, 10);

  // 1. Check or create platform organization
  let orgRes = await pool.query("SELECT id FROM public.organizations WHERE slug = 'india-calling-admin' OR id = 'org_1794513153100_wni8a2' LIMIT 1");
  let orgId;
  if (orgRes.rowCount > 0) {
    orgId = orgRes.rows[0].id;
  } else {
    orgId = 'org_platform_' + Date.now();
    await pool.query(
      `INSERT INTO public.organizations (id, name, slug, industry, is_active)
       VALUES ($1, 'India Calling Platform Admin', 'india-calling-admin', 'Technology', TRUE)`,
      [orgId]
    );
  }

  // 2. Check if superadmin user exists
  let userRes = await pool.query('SELECT id FROM public.users WHERE email = $1', [email]);
  let userId;
  if (userRes.rowCount > 0) {
    userId = userRes.rows[0].id;
    await pool.query(
      `UPDATE public.users 
       SET password_hash = $1, is_super_admin = TRUE, is_active = TRUE, full_name = 'India Calling Super Admin'
       WHERE id = $2`,
      [passwordHash, userId]
    );
    console.log(`Updated existing superadmin user (${userId})`);
  } else {
    userId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO public.users (id, email, password_hash, full_name, is_super_admin, is_active)
       VALUES ($1, $2, $3, 'India Calling Super Admin', TRUE, TRUE)`,
      [userId, email, passwordHash]
    );
    console.log(`Created new superadmin user (${userId})`);
  }

  // 3. Ensure organization membership with valid role
  const memberRes = await pool.query(
    'SELECT id FROM public.organization_members WHERE user_id = $1 AND organization_id = $2',
    [userId, orgId]
  );
  if (memberRes.rowCount === 0) {
    await pool.query(
      `INSERT INTO public.organization_members (id, user_id, organization_id, role, is_active)
       VALUES ($1, $2, $3, 'ORGANIZATION_OWNER', TRUE)`,
      [crypto.randomUUID(), userId, orgId]
    );
    console.log(`Created organization membership in ${orgId} with role ORGANIZATION_OWNER`);
  } else {
    await pool.query(
      `UPDATE public.organization_members SET role = 'ORGANIZATION_OWNER', is_active = TRUE
       WHERE user_id = $1 AND organization_id = $2`,
      [userId, orgId]
    );
    console.log(`Updated organization membership in ${orgId}`);
  }

  // 4. Also grant super admin privileges to kalpataru05aug@gmail.com
  const devRes = await pool.query(
    `UPDATE public.users 
     SET is_super_admin = TRUE 
     WHERE email = 'kalpataru05aug@gmail.com'
     RETURNING id, email, is_super_admin`
  );
  if (devRes.rowCount > 0) {
    console.log(`Also enabled is_super_admin = TRUE for primary account: ${devRes.rows[0].email}`);
  }

  console.log('\n=========================================');
  console.log(' SUPER ADMIN PROVISIONING SUCCESSFUL');
  console.log('=========================================');
  console.log('OPTION 1: Dedicated Super Admin Account');
  console.log(`  Email:    ${email}`);
  console.log(`  Password: ${plainPassword}`);
  console.log(`  Login:    http://localhost:3000/login`);
  console.log(`  Admin UI: http://localhost:3000/super-admin`);
  console.log('\nOPTION 2: Primary Developer Account');
  console.log('  Email:    kalpataru05aug@gmail.com');
  console.log('  Password: [Your existing password]');
  console.log('  Status:   is_super_admin flag is now TRUE');
  console.log('  Admin UI: http://localhost:3000/super-admin');
  console.log('=========================================\n');

  await pool.end();
}

seedSuperAdmin().catch(err => {
  console.error(err);
  pool.end();
  process.exit(1);
});
