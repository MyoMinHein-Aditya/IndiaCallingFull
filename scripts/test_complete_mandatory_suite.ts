import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { middleware } from '../src/middleware';
import { query } from '../src/lib/db/db';

const BASE_URL = 'http://localhost:3000';

function extractCookie(res: Response, cookieName: string): string | null {
  const raw = res.headers.get('set-cookie');
  if (!raw) return null;
  const match = raw.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? match[1] : null;
}

async function runStep(num: number, title: string, fn: () => Promise<void>) {
  process.stdout.write(`Test ${num}: ${title}... `);
  try {
    await fn();
    console.log('✅ PASSED');
  } catch (err: any) {
    console.log('❌ FAILED');
    console.error(`   Error in Test ${num}:`, err.message || err);
    throw err;
  }
}

async function main() {
  console.log('========================================================================');
  console.log(' INDIA CALLING PRODUCTION EMERGENCY AUTH FIX & ACCEPTANCE SUITE');
  console.log('========================================================================\n');

  const testEmail = `test_org_admin_${Date.now()}@testing.com`;
  const testPassword = 'SecurePassword@2026';
  const testOrgName = `Verification Org ${Date.now()}`;
  let registeredOrgId = '';
  let registeredCookie = '';
  let superAdminCookie = '';
  let nexuxCookie = '';

  // 1. Register a new Organization Admin through the common registration page
  await runStep(1, 'Register new Organization Admin via common registration', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Org Admin',
        email: testEmail,
        password: testPassword,
        organizationName: testOrgName,
        industry: 'Healthcare',
      }),
    });

    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.targetUrl, '/dashboard');
    assert.equal(data.role, 'ORGANIZATION_OWNER');
    assert.ok(data.organization?.id, 'Organization ID must be returned');
    assert.equal(data.organization.name, testOrgName);
    registeredOrgId = data.organization.id;

    registeredCookie = extractCookie(res, 'ic_session') || '';
    assert.ok(registeredCookie, 'Session cookie must be set');
  });

  // 2. Verify exactly one organization is created
  await runStep(2, 'Verify exactly one organization is created in DB', async () => {
    const orgCheck = await query(
      `SELECT id, name, industry FROM public.organizations WHERE id = $1`,
      [registeredOrgId]
    );
    assert.equal(orgCheck.rowCount, 1, 'Exactly one organization must exist for this registration');

    const memberCheck = await query(
      `SELECT om.id, om.role, om.is_active, u.is_super_admin 
       FROM public.organization_members om
       JOIN public.users u ON u.id = om.user_id
       WHERE om.organization_id = $1`,
      [registeredOrgId]
    );
    assert.equal(memberCheck.rowCount, 1, 'Exactly one membership record must exist');
    assert.equal(memberCheck.rows[0].role, 'ORGANIZATION_OWNER');
    assert.equal(memberCheck.rows[0].is_super_admin, false);
  });

  // 3. Log out
  await runStep(3, 'Log out the new Organization Admin', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `ic_session=${registeredCookie}` },
    });
    assert.equal(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(
      setCookie?.includes('Max-Age=0') || setCookie?.includes('Expires=Thu, 01 Jan 1970'),
      'Session cookie must be cleared on logout'
    );
  });

  // 4. Log in again using the same Organization Admin credentials
  let reLoginCookie = '';
  await runStep(4, 'Log in again using the same Organization Admin credentials', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword,
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.targetUrl, '/dashboard');
    assert.equal(data.role, 'ORGANIZATION_OWNER');
    assert.equal(data.organization?.id, registeredOrgId, 'Must return the SAME organization ID');
    assert.equal(data.organization?.name, testOrgName);

    reLoginCookie = extractCookie(res, 'ic_session') || '';
    assert.ok(reLoginCookie);
  });

  // 5. Verify the SAME organization and all its existing data appear
  await runStep(5, 'Verify the SAME organization context appears on /api/auth/me', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${reLoginCookie}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.email, testEmail);
    assert.equal(data.user.isSuperAdmin, false);
    assert.equal(data.organization.id, registeredOrgId);
    assert.equal(data.organization.name, testOrgName);
    assert.equal(data.membership.role, 'ORGANIZATION_OWNER');
  });

  // 6. Log in using valid Super Admin credentials
  await runStep(6, 'Log in using valid Super Admin credentials (superadmin@indiacalling.ai)', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'superadmin@indiacalling.ai',
        password: 'IndiaCalling@Admin2026',
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.role, 'SUPER_ADMIN');
    assert.equal(data.targetUrl, '/super-admin');
    assert.equal(data.user.isSuperAdmin, true);
    assert.equal(data.user.email, 'superadmin@indiacalling.ai');

    superAdminCookie = extractCookie(res, 'ic_session') || '';
    assert.ok(superAdminCookie);
  });

  // 7. Verify the Super Admin Console opens
  await runStep(7, 'Verify Super Admin Console route access and platform context', async () => {
    const req = new NextRequest(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    const res = middleware(req);
    assert.equal(res.status, 200, 'Middleware must allow Super Admin into /super-admin');

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.isSuperAdmin, true);
    assert.equal(meData.membership.role, 'SUPER_ADMIN');
    assert.equal(meData.organization.id, 'platform');
  });

  // 8. Log out
  await runStep(8, 'Log out Super Admin', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    assert.equal(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie?.includes('Max-Age=0') || setCookie?.includes('Expires=Thu, 01 Jan 1970'));
  });

  // 9. Log in using Organization Admin credentials (kalpataru05aug@gmail.com)
  await runStep(9, 'Log in using Organization Admin credentials (kalpataru05aug@gmail.com)', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'kalpataru05aug@gmail.com',
        password: 'Dash@1234',
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.targetUrl, '/dashboard');
    assert.equal(data.role, 'ORGANIZATION_OWNER');
    assert.equal(data.user.isSuperAdmin, false);
    assert.equal(data.organization.name, 'NexuxStudio');

    nexuxCookie = extractCookie(res, 'ic_session') || '';
    assert.ok(nexuxCookie);
  });

  // 10. Verify the Organization Portal opens, not Super Admin
  await runStep(10, 'Verify Organization Portal opens, not Super Admin', async () => {
    const req = new NextRequest(`${BASE_URL}/dashboard`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    const res = middleware(req);
    assert.equal(res.status, 200, 'Middleware must allow Org Admin into /dashboard');

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.isSuperAdmin, false);
    assert.equal(meData.organization.name, 'NexuxStudio');
    assert.notEqual(meData.targetUrl, '/super-admin');
  });

  // 11. Refresh the Organization Portal and verify the session remains correct
  await runStep(11, 'Refresh the Organization Portal and verify session remains intact', async () => {
    // 1st request
    const req1 = new NextRequest(`${BASE_URL}/dashboard`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    assert.equal(middleware(req1).status, 200);

    // 2nd request (simulating page reload)
    const req2 = new NextRequest(`${BASE_URL}/dashboard`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    assert.equal(middleware(req2).status, 200);

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.organization.name, 'NexuxStudio');
  });

  // 12. Refresh Super Admin and verify its session remains correct
  await runStep(12, 'Refresh Super Admin and verify its session remains correct', async () => {
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'superadmin@indiacalling.ai',
        password: 'IndiaCalling@Admin2026',
      }),
    });
    const saCookie = extractCookie(loginRes, 'ic_session') || '';
    assert.ok(saCookie);

    // 1st request
    const req1 = new NextRequest(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${saCookie}` },
    });
    assert.equal(middleware(req1).status, 200);

    // 2nd request (simulating page reload)
    const req2 = new NextRequest(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${saCookie}` },
    });
    assert.equal(middleware(req2).status, 200);

    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${saCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.isSuperAdmin, true);
  });

  // 13. Attempt to access /super-admin using Organization Admin credentials and verify access is denied
  await runStep(13, 'Attempt to access /super-admin with Org Admin credentials -> denied', async () => {
    // Middleware redirection to /dashboard
    const req = new NextRequest(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    const res = middleware(req);
    assert.equal(res.status, 307);
    const loc = res.headers.get('location');
    assert.ok(loc?.endsWith('/dashboard'), `Expected redirect to /dashboard, got ${loc}`);

    // Direct HTTP check with redirect: manual
    const serverRes = await fetch(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
      redirect: 'manual',
    });
    assert.equal(serverRes.status, 307);
    assert.ok(serverRes.headers.get('location')?.endsWith('/dashboard'));

    // Super Admin API endpoint access denied with 403
    const apiRes = await fetch(`${BASE_URL}/api/super-admin/billing`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    assert.equal(apiRes.status, 403, `Super Admin API must return 403 to Org Admin, got ${apiRes.status}`);
  });

  // 14. Attempt to access Organization Admin APIs without proper authorization
  await runStep(14, 'Attempt to access Org Admin APIs without authorization -> 401', async () => {
    // No cookie
    const resNoAuth = await fetch(`${BASE_URL}/api/agents`, {
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(resNoAuth.status, 401, 'Unauthenticated request must return 401');

    // Invalid cookie
    const resBadCookie = await fetch(`${BASE_URL}/api/agents`, {
      headers: { cookie: 'ic_session=invalid.token.here' },
    });
    assert.equal(resBadCookie.status, 401, 'Malformed token must return 401');
  });

  // 15. Verify the is_super_admin database error is completely resolved
  await runStep(15, 'Verify is_super_admin database column and queries work with zero errors', async () => {
    // 1. Direct query on users table
    const colCheck = await query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'is_super_admin';
    `);
    assert.equal(colCheck.rowCount, 1, 'is_super_admin column must exist on public.users');

    // 2. Query users with is_super_admin
    const usersRes = await query(`
      SELECT id, email, is_super_admin FROM public.users LIMIT 5;
    `);
    assert.ok(usersRes.rowCount > 0, 'Users query with is_super_admin must succeed');

    // 3. Login endpoint with invalid password to ensure query completes without SQL errors
    const testLogin = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kalpataru05aug@gmail.com', password: 'wrong' }),
    });
    assert.equal(testLogin.status, 401, 'Must return 401 invalid credentials, not 500 column error');
    const data = await testLogin.json();
    assert.equal(data.error, 'Invalid credentials');
    assert.notEqual(data.message, 'column "is_super_admin" does not exist');
  });

  console.log('\n========================================================================');
  console.log(' ALL 15 MANDATORY TEST REQUIREMENTS PASSED WITH 100% SUCCESS!');
  console.log('========================================================================\n');
  process.exit(0);
}

main().catch(err => {
  console.error('\nSUITE EXECUTION FAILED:', err);
  process.exit(1);
});
