import pg from 'pg';

const pool = new pg.Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function main() {
  const realOrgId = 'org_1794513153100_wni8a2';
  console.log(`Starting cleanup of test/mock/seed organizations while strictly preserving ${realOrgId}...`);

  await pool.query('BEGIN');

  try {
    // 1. Delete invoices for non-real orgs
    const invRes = await pool.query(
      'DELETE FROM public.invoices WHERE organization_id != $1',
      [realOrgId]
    );
    console.log(`Deleted ${invRes.rowCount} test invoices.`);

    // 2. Delete audit logs for non-real orgs
    const auditRes = await pool.query(
      'DELETE FROM public.super_admin_audit_logs WHERE target_organization_id IS NOT NULL AND target_organization_id != $1',
      [realOrgId]
    );
    console.log(`Deleted ${auditRes.rowCount} test audit logs.`);

    // 3. Delete organization members for non-real orgs
    const memberRes = await pool.query(
      'DELETE FROM public.organization_members WHERE organization_id != $1',
      [realOrgId]
    );
    console.log(`Deleted ${memberRes.rowCount} test organization members.`);

    // 4. Delete non-real organizations
    const orgRes = await pool.query(
      'DELETE FROM public.organizations WHERE id != $1',
      [realOrgId]
    );
    console.log(`Deleted ${orgRes.rowCount} dummy/test organizations.`);

    // 5. Delete test users (keep primary admin accounts and real org members)
    const preservedEmails = [
      'kalpataru05aug@gmail.com',
      'superadmin@indiacalling.ai',
      'indiacalling.ai@gmail.com',
    ];
    const userRes = await pool.query(
      `DELETE FROM public.users 
       WHERE email != ALL($1) 
       AND id NOT IN (SELECT user_id FROM public.organization_members WHERE organization_id = $2)`,
      [preservedEmails, realOrgId]
    );
    console.log(`Deleted ${userRes.rowCount} test/synthetic users.`);

    await pool.query('COMMIT');
    console.log('Cleanup committed successfully.');

    // Verify remaining
    const remainingOrgs = await pool.query('SELECT id, name, slug FROM public.organizations;');
    console.log('Remaining organizations in database:', remainingOrgs.rows);

    const remainingUsers = await pool.query('SELECT id, email, full_name, is_super_admin FROM public.users;');
    console.log('Remaining users in database:', remainingUsers.rows);
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error('Cleanup failed, rolled back:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
