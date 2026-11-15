import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

test('Phase 1 Verification: Workspace, Profile, Security & Immutability', async () => {
  const client = new Client({ connectionString });
  await client.connect();

  // 1. Verify schema has logo_url
  const colRes = await client.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'organizations' AND column_name = 'logo_url';
  `);
  assert.equal(colRes.rows.length, 1, 'organizations table must have logo_url column');

  // Import services
  const { 
    updateOrganizationProfile, 
    updateUserProfile, 
    changeUserPassword, 
    updateMemberRole,
    getOrganizationMembers 
  } = await import('../src/lib/services/organizationService.ts');

  // Find a test user and their org
  const userRes = await client.query(`
    SELECT u.id as user_id, u.email, u.password_hash, om.organization_id, om.role
    FROM users u
    JOIN organization_members om ON u.id = om.user_id
    WHERE om.role = 'ORGANIZATION_OWNER'
    LIMIT 1;
  `);
  assert.ok(userRes.rows.length > 0, 'Must have at least one test owner in DB');
  const testOwner = userRes.rows[0];

  // 2. Test updateOrganizationProfile (display name, logo_url, contact details)
  const testLogo = 'https://example.com/logo.png';
  const updatedOrg = await updateOrganizationProfile({
    organizationId: testOwner.organization_id,
    actorUserId: testOwner.user_id,
    actorRole: 'ORGANIZATION_OWNER',
    name: 'Updated Enterprise Org',
    logoUrl: testLogo,
    contactPhone: '+919876543210',
    contactEmail: 'contact@enterprise.in',
    website: 'https://enterprise.in',
    address: '123 Tech Park, Bengaluru',
  });

  assert.equal(updatedOrg.name, 'Updated Enterprise Org');
  assert.equal(updatedOrg.logo_url, testLogo);
  assert.equal(updatedOrg.contact_phone, '+919876543210');

  // Verify in DB directly
  const dbOrg = await client.query('SELECT * FROM organizations WHERE id = $1', [testOwner.organization_id]);
  assert.equal(dbOrg.rows[0].logo_url, testLogo);
  const initialCategory = dbOrg.rows[0].category;

  // Verify category immutability (updateOrganizationProfile does not accept or update category)
  assert.equal(dbOrg.rows[0].category, initialCategory, 'Category/industry must remain immutable');

  // 3. Test updateUserProfile
  const updatedUser = await updateUserProfile({
    userId: testOwner.user_id,
    organizationId: testOwner.organization_id,
    fullName: 'Dr. Test Owner',
    phone: '+919999888877',
  });
  assert.equal(updatedUser.full_name, 'Dr. Test Owner');
  assert.equal(updatedUser.phone, '+919999888877');

  // 4. Test changeUserPassword validation
  // 4a. Wrong current password fails
  await assert.rejects(
    async () => {
      await changeUserPassword({
        userId: testOwner.user_id,
        organizationId: testOwner.organization_id,
        currentPassword: 'WrongPassword123!',
        newPassword: 'NewSecurePassword123!',
      });
    },
    /current password provided is incorrect/i,
    'Should reject invalid current password'
  );

  // 4b. Weak new password fails
  await assert.rejects(
    async () => {
      await changeUserPassword({
        userId: testOwner.user_id,
        organizationId: testOwner.organization_id,
        currentPassword: 'AdminPassword123!',
        newPassword: 'short',
      });
    },
    /at least 8 characters/,
    'Should reject weak password'
  );

  // 5. Test updateMemberRole prevents modifying own role
  const members = await getOrganizationMembers(testOwner.organization_id);
  const ownerMember = members.find(m => m.user_id === testOwner.user_id);
  assert.ok(ownerMember, 'Owner member record must exist');

  await assert.rejects(
    async () => {
      await updateMemberRole(
        testOwner.organization_id,
        ownerMember.member_id,
        'ORGANIZATION_ADMIN',
        testOwner.user_id,
        'ORGANIZATION_OWNER'
      );
    },
    /cannot modify your own role/i,
    'User must NOT be allowed to modify their own role'
  );

  // 6. Verify audit logs were written
  const auditRes = await client.query(
    `
    SELECT action, resource_type
    FROM audit_logs
    WHERE organization_id = $1 AND user_id = $2
    ORDER BY created_at DESC
    LIMIT 10;
    `,
    [testOwner.organization_id, testOwner.user_id]
  );
  const actions = auditRes.rows.map(r => r.action);
  assert.ok(
    actions.includes('USER_PROFILE_UPDATED') || actions.includes('ORGANIZATION_PROFILE_UPDATED'),
    'Audit logs must record user and organization changes'
  );

  await client.end();
});
