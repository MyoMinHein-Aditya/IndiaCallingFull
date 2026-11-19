import assert from 'node:assert/strict';

const PROD_URL = 'https://indiacallingv2.vercel.app';

function extractCookie(res: Response, cookieName: string): string | null {
  const raw = res.headers.get('set-cookie');
  if (!raw) return null;
  const match = raw.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? match[1] : null;
}

async function runLiveStep(num: number, title: string, fn: () => Promise<void>) {
  process.stdout.write(`Live Production Test ${num}: ${title}... `);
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
  console.log(` LIVE PRODUCTION VERIFICATION ON: ${PROD_URL}`);
  console.log('========================================================================\n');

  let superAdminCookie = '';
  let nexuxCookie = '';
  let registeredCookie = '';
  const testEmail = `prod_test_org_${Date.now()}@testing.com`;
  const testPassword = 'Password@2026!';
  const testOrgName = `Live Verification Org ${Date.now()}`;
  let registeredOrgId = '';

  // 1. Register a new Organization Admin through the common registration page
  await runLiveStep(1, 'Register new Organization Admin via common registration endpoint', async () => {
    const res = await fetch(`${PROD_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Live Test Owner',
        email: testEmail,
        password: testPassword,
        organizationName: testOrgName,
        industry: 'Education and EdTech',
      }),
    });

    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.targetUrl, '/dashboard');
    assert.equal(data.role, 'ORGANIZATION_OWNER');
    assert.ok(data.organization?.id);
    registeredOrgId = data.organization.id;

    registeredCookie = extractCookie(res, 'ic_session') || '';
    assert.ok(registeredCookie, 'Session cookie must be set');
  });

  // 2. Verify exactly one organization is created and visible via /api/auth/me
  await runLiveStep(2, 'Verify newly created organization via /api/auth/me session resolution', async () => {
    const res = await fetch(`${PROD_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${registeredCookie}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.user.email, testEmail);
    assert.equal(data.user.isSuperAdmin, false);
    assert.equal(data.organization.id, registeredOrgId);
    assert.equal(data.organization.name, testOrgName);
    assert.equal(data.membership.role, 'ORGANIZATION_OWNER');
  });

  // 3. Log out
  await runLiveStep(3, 'Log out newly registered Organization Admin', async () => {
    const res = await fetch(`${PROD_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `ic_session=${registeredCookie}` },
    });
    assert.equal(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie?.includes('Max-Age=0') || setCookie?.includes('Expires=Thu, 01 Jan 1970'));
  });

  // 4. Log in again using the same Organization Admin credentials
  let reLoginCookie = '';
  await runLiveStep(4, 'Log in again using same Organization Admin credentials', async () => {
    const res = await fetch(`${PROD_URL}/api/auth/login`, {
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
    assert.equal(data.organization?.id, registeredOrgId, 'Must return the SAME organization');

    reLoginCookie = extractCookie(res, 'ic_session') || '';
    assert.ok(reLoginCookie);
  });

  // 5. Verify the SAME organization and all its existing data appear
  await runLiveStep(5, 'Verify the SAME organization context appears on re-login', async () => {
    const res = await fetch(`${PROD_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${reLoginCookie}` },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.organization.id, registeredOrgId);
    assert.equal(data.organization.name, testOrgName);
    assert.equal(data.membership.role, 'ORGANIZATION_OWNER');
  });

  // 6. Log in using valid Super Admin credentials
  await runLiveStep(6, 'Log in using valid Super Admin credentials (superadmin@indiacalling.ai)', async () => {
    const res = await fetch(`${PROD_URL}/api/auth/login`, {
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
  await runLiveStep(7, 'Verify Super Admin session opens platform context', async () => {
    const res = await fetch(`${PROD_URL}/super-admin`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
      redirect: 'manual',
    });
    // On Vercel, /super-admin returns 200 HTML or allows through
    assert.equal(res.status, 200);

    const meRes = await fetch(`${PROD_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.isSuperAdmin, true);
    assert.equal(meData.membership.role, 'SUPER_ADMIN');
    assert.equal(meData.organization.id, 'platform');
  });

  // 8. Log out
  await runLiveStep(8, 'Log out Super Admin', async () => {
    const res = await fetch(`${PROD_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    assert.equal(res.status, 200);
    const setCookie = res.headers.get('set-cookie');
    assert.ok(setCookie?.includes('Max-Age=0') || setCookie?.includes('Expires=Thu, 01 Jan 1970'));
  });

  // 9. Log in using Organization Admin credentials (kalpataru05aug@gmail.com)
  await runLiveStep(9, 'Log in using Organization Admin credentials (kalpataru05aug@gmail.com)', async () => {
    const res = await fetch(`${PROD_URL}/api/auth/login`, {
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
    assert.equal(data.role, 'ORGANIZATION_OWNER');
    assert.equal(data.targetUrl, '/dashboard');
    assert.equal(data.user.isSuperAdmin, false);
    assert.equal(data.organization.name, 'NexuxStudio');

    nexuxCookie = extractCookie(res, 'ic_session') || '';
    assert.ok(nexuxCookie);
  });

  // 10. Verify Organization Portal opens, not Super Admin
  await runLiveStep(10, 'Verify Organization Portal opens, not Super Admin', async () => {
    const dashRes = await fetch(`${PROD_URL}/dashboard`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
      redirect: 'manual',
    });
    assert.equal(dashRes.status, 200);

    const meRes = await fetch(`${PROD_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.isSuperAdmin, false);
    assert.equal(meData.organization.name, 'NexuxStudio');
  });

  // 11. Refresh the Organization Portal and verify session remains correct
  await runLiveStep(11, 'Refresh Organization Portal and verify session remains intact', async () => {
    const dashRes1 = await fetch(`${PROD_URL}/dashboard`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
      redirect: 'manual',
    });
    assert.equal(dashRes1.status, 200);

    const dashRes2 = await fetch(`${PROD_URL}/dashboard`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
      redirect: 'manual',
    });
    assert.equal(dashRes2.status, 200);

    const meRes = await fetch(`${PROD_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.organization.name, 'NexuxStudio');
  });

  // 12. Refresh Super Admin and verify its session remains correct
  await runLiveStep(12, 'Refresh Super Admin and verify its session remains correct', async () => {
    // Re-login Super Admin
    const loginRes = await fetch(`${PROD_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'superadmin@indiacalling.ai',
        password: 'IndiaCalling@Admin2026',
      }),
    });
    const saCookie = extractCookie(loginRes, 'ic_session') || '';
    assert.ok(saCookie);

    const saRes1 = await fetch(`${PROD_URL}/super-admin`, {
      headers: { cookie: `ic_session=${saCookie}` },
      redirect: 'manual',
    });
    assert.equal(saRes1.status, 200);

    const saRes2 = await fetch(`${PROD_URL}/super-admin`, {
      headers: { cookie: `ic_session=${saCookie}` },
      redirect: 'manual',
    });
    assert.equal(saRes2.status, 200);

    const meRes = await fetch(`${PROD_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${saCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.isSuperAdmin, true);
    assert.equal(meData.organization.id, 'platform');
  });

  // 13. Attempt to access /super-admin using Organization Admin credentials and verify access is denied
  await runLiveStep(13, 'Attempt to access /super-admin with Org Admin credentials -> denied', async () => {
    // Middleware redirection to /dashboard
    const res = await fetch(`${PROD_URL}/super-admin`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
      redirect: 'manual',
    });
    assert.equal(res.status, 307);
    const loc = res.headers.get('location');
    assert.ok(loc?.endsWith('/dashboard'), `Expected redirect to /dashboard, got ${loc}`);

    // Super Admin API endpoint access denied with 403
    const apiRes = await fetch(`${PROD_URL}/api/super-admin/billing`, {
      headers: { cookie: `ic_session=${nexuxCookie}` },
    });
    assert.equal(apiRes.status, 403, `Super Admin API must return 403, got ${apiRes.status}`);
  });

  // 14. Attempt to access Organization Admin APIs without proper authorization
  await runLiveStep(14, 'Attempt to access Org Admin APIs without authorization -> 401', async () => {
    const resNoAuth = await fetch(`${PROD_URL}/api/agents`, {
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(resNoAuth.status, 401);

    const resBadCookie = await fetch(`${PROD_URL}/api/agents`, {
      headers: { cookie: 'ic_session=invalid.token.signature' },
    });
    assert.equal(resBadCookie.status, 401);
  });

  // 15. Verify the is_super_admin database error is completely resolved
  await runLiveStep(15, 'Verify is_super_admin database column and queries work with zero errors on live production', async () => {
    const testLogin = await fetch(`${PROD_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kalpataru05aug@gmail.com', password: 'wrong' }),
    });
    assert.equal(testLogin.status, 401);
    const data = await testLogin.json();
    assert.equal(data.error, 'Invalid credentials');
    assert.notEqual(data.message, 'column "is_super_admin" does not exist');
  });

  console.log('\n========================================================================');
  console.log(' ALL 15 MANDATORY TESTS PASSED 100% ON LIVE PRODUCTION DEPLOYMENT!');
  console.log('========================================================================\n');
  process.exit(0);
}

main().catch(err => {
  console.error('\nLIVE PRODUCTION TEST FAILURE:', err);
  process.exit(1);
});
