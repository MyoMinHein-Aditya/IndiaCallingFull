import { query } from '../src/lib/db/db';
import bcrypt from 'bcryptjs';

async function normalizeRoles() {
  console.log('=== NORMALIZING USER ROLES & ORGANIZATIONS ===');

  // 1. kalpataru05aug@gmail.com -> Strictly ORGANIZATION_OWNER of NexuxStudio, NOT Super Admin
  await query(`
    UPDATE public.users 
    SET is_super_admin = FALSE 
    WHERE email = 'kalpataru05aug@gmail.com';
  `);
  await query(`
    DELETE FROM public.platform_admins 
    WHERE user_id = (SELECT id FROM public.users WHERE email = 'kalpataru05aug@gmail.com');
  `);
  await query(`
    UPDATE public.organization_members
    SET role = 'ORGANIZATION_OWNER', is_active = TRUE
    WHERE user_id = (SELECT id FROM public.users WHERE email = 'kalpataru05aug@gmail.com')
      AND organization_id = 'org_1794513153100_wni8a2';
  `);
  console.log('Normalized kalpataru05aug@gmail.com -> Org Owner (NexuxStudio), Super Admin = false');

  // 2. superadmin@indiacalling.ai and indiacalling.ai@gmail.com -> Strictly SUPER_ADMIN, NOT in organization_members
  await query(`
    UPDATE public.users 
    SET is_super_admin = TRUE 
    WHERE email IN ('superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com');
  `);
  await query(`
    INSERT INTO public.platform_admins (user_id, role)
    SELECT id, 'SUPER_ADMIN'
    FROM public.users
    WHERE email IN ('superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com')
    ON CONFLICT (user_id) DO UPDATE SET role = 'SUPER_ADMIN';
  `);
  await query(`
    DELETE FROM public.organization_members
    WHERE user_id IN (
      SELECT id FROM public.users WHERE email IN ('superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com')
    );
  `);
  console.log('Normalized superadmin accounts -> Super Admin = true, platform_admins, removed from org memberships');

  // 3. admin@edutech.io -> Strictly ORGANIZATION_OWNER of EduTech
  const eduHash = await bcrypt.hash('EduTech@2026', 10);
  await query(`
    UPDATE public.users 
    SET is_super_admin = FALSE, password_hash = $1
    WHERE email = 'admin@edutech.io';
  `, [eduHash]);
  await query(`
    DELETE FROM public.platform_admins 
    WHERE user_id = (SELECT id FROM public.users WHERE email = 'admin@edutech.io');
  `);
  await query(`
    UPDATE public.organization_members
    SET role = 'ORGANIZATION_OWNER', is_active = TRUE
    WHERE user_id = (SELECT id FROM public.users WHERE email = 'admin@edutech.io')
      AND organization_id = 'org_edutech_mwnim9e6';
  `);
  console.log('Normalized admin@edutech.io -> Org Owner (EduTech), Super Admin = false, password = EduTech@2026');

  // Verification Query
  const usersRes = await query(`
    SELECT u.id, u.email, u.full_name, u.is_super_admin, 
           pa.role as platform_role, 
           om.organization_id, om.role as org_role, o.name as org_name
    FROM public.users u
    LEFT JOIN public.platform_admins pa ON pa.user_id = u.id
    LEFT JOIN public.organization_members om ON om.user_id = u.id
    LEFT JOIN public.organizations o ON o.id = om.organization_id
    ORDER BY u.email;
  `);

  console.log('\n=== CURRENT DATABASE STATE ===');
  console.table(usersRes.rows);
  process.exit(0);
}

normalizeRoles().catch(err => {
  console.error('Failed to normalize:', err);
  process.exit(1);
});
