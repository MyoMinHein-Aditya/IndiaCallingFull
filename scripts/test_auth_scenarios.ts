import assert from 'node:assert/strict';
import { middleware } from '../src/middleware';
import { NextRequest } from 'next/server';
import { signSessionToken } from '../src/lib/auth/session';
import jwt from 'jsonwebtoken';

const BASE_URL = 'http://localhost:3000';
const SESSION_SECRET = process.env.SESSION_SECRET || process.env.JWT_SECRET || 'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

function extractCookie(res: Response, cookieName: string): string | null {
  const raw = res.headers.get('set-cookie');
  if (!raw) return null;
  const match = raw.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? match[1] : null;
}

async function runScenario(id: number, title: string, fn: () => Promise<void>) {
  process.stdout.write(`Scenario ${id}: ${title}... `);
  try {
    await fn();
    console.log('✅ PASSED');
  } catch (err: any) {
    console.log('❌ FAILED');
    console.error(`   Error in Scenario ${id}:`, err.message || err);
    throw err;
  }
}

async function main() {
  console.log('========================================================================');
  console.log(' INDIA CALLING AUTHENTICATION & STRICT ROLE-BASED ROUTING TEST MATRIX');
  console.log('========================================================================\n');

  let superAdminCookie = '';
  let nexuxOrgCookie = '';
  let eduTechOrgCookie = '';

  // ---------------------------------------------------------------------------
  // SCENARIO 1: Super Admin login -> /super-admin
  // ---------------------------------------------------------------------------
  await runScenario(1, 'Super Admin login -> /super-admin', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'superadmin@indiacalling.ai',
        password: 'IndiaCalling@Admin2026',
      }),
    });

    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.role, 'SUPER_ADMIN');
    assert.equal(data.targetUrl, '/super-admin');
    assert.equal(data.user.isSuperAdmin, true);
    assert.equal(data.user.email, 'superadmin@indiacalling.ai');

    const cookie = extractCookie(res, 'ic_session');
    assert.ok(cookie, 'ic_session cookie must be set on login');
    superAdminCookie = cookie;
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 2: Org Admin (Nexus Studio: kalpataru05aug@gmail.com) -> Nexus Studio User Portal /dashboard
  // ---------------------------------------------------------------------------
  await runScenario(2, 'Org Admin (Nexus Studio: kalpataru05aug@gmail.com) -> Nexus Studio User Portal /dashboard', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'kalpataru05aug@gmail.com',
        password: 'Dash@1234',
      }),
    });

    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.targetUrl, '/dashboard');
    assert.equal(data.user.isSuperAdmin, false);
    assert.equal(data.user.email, 'kalpataru05aug@gmail.com');
    assert.ok(data.organization, 'Organization context must be present');
    assert.equal(data.organization.name, 'NexuxStudio');
    assert.equal(data.organization.id, 'org_1794513153100_wni8a2');
    assert.equal(data.organization.role, 'ORGANIZATION_OWNER');

    const cookie = extractCookie(res, 'ic_session');
    assert.ok(cookie, 'ic_session cookie must be set on login');
    nexuxOrgCookie = cookie;
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 3: Org Admin (EduTech: admin@edutech.io) -> EduTech User Portal /dashboard
  // ---------------------------------------------------------------------------
  await runScenario(3, 'Org Admin (EduTech: admin@edutech.io) -> EduTech User Portal /dashboard', async () => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@edutech.io',
        password: 'EduTech@2026',
      }),
    });

    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.targetUrl, '/dashboard');
    assert.equal(data.user.isSuperAdmin, false);
    assert.equal(data.user.email, 'admin@edutech.io');
    assert.ok(data.organization, 'Organization context must be present');
    assert.equal(data.organization.name, 'EduTech');
    assert.equal(data.organization.id, 'org_edutech_mwnim9e6');
    assert.equal(data.organization.role, 'ORGANIZATION_OWNER');

    const cookie = extractCookie(res, 'ic_session');
    assert.ok(cookie, 'ic_session cookie must be set on login');
    eduTechOrgCookie = cookie;
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 4: Super Admin visits /dashboard -> redirected to /super-admin
  // ---------------------------------------------------------------------------
  await runScenario(4, 'Super Admin visits /dashboard -> redirected to /super-admin', async () => {
    // 1. Edge Middleware verification
    const req = new NextRequest(`${BASE_URL}/dashboard`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    const res = middleware(req);
    assert.equal(res.status, 307, 'Middleware must redirect Super Admin trying to access /dashboard');
    const loc = res.headers.get('location');
    assert.ok(loc?.endsWith('/super-admin'), `Expected redirect to /super-admin, got ${loc}`);

    // 2. Fetch directly against running Next.js server with redirect: manual
    const serverRes = await fetch(`${BASE_URL}/dashboard`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
      redirect: 'manual',
    });
    assert.equal(serverRes.status, 307, `Server returned ${serverRes.status}`);
    const serverLoc = serverRes.headers.get('location');
    assert.ok(serverLoc?.endsWith('/super-admin'), `Server redirect expected /super-admin, got ${serverLoc}`);
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 5: Org Admin visits /super-admin -> denied / redirected to /dashboard
  // ---------------------------------------------------------------------------
  await runScenario(5, 'Org Admin visits /super-admin -> denied / redirected to /dashboard', async () => {
    // 1. Edge Middleware verification
    const req = new NextRequest(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${nexuxOrgCookie}` },
    });
    const res = middleware(req);
    assert.equal(res.status, 307, 'Middleware must redirect Org Admin trying to access /super-admin');
    const loc = res.headers.get('location');
    assert.ok(loc?.endsWith('/dashboard'), `Expected redirect to /dashboard, got ${loc}`);

    // 2. Fetch directly against running Next.js server with redirect: manual
    const serverRes = await fetch(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${nexuxOrgCookie}` },
      redirect: 'manual',
    });
    assert.equal(serverRes.status, 307);
    const serverLoc = serverRes.headers.get('location');
    assert.ok(serverLoc?.endsWith('/dashboard'), `Server redirect expected /dashboard, got ${serverLoc}`);

    // 3. API endpoint protection: Protected Super Admin API must deny Org Admin with 403 Forbidden
    const apiRes = await fetch(`${BASE_URL}/api/super-admin/billing`, {
      headers: { cookie: `ic_session=${nexuxOrgCookie}` },
    });
    assert.equal(apiRes.status, 403, `Expected 403 Forbidden for Org Admin accessing Super Admin API, got ${apiRes.status}`);
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 6: Super Admin logout -> Org Admin login -> /dashboard (correct organization)
  // ---------------------------------------------------------------------------
  await runScenario(6, 'Super Admin logout -> Org Admin login -> /dashboard (correct organization)', async () => {
    // Logout Super Admin
    const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    assert.equal(logoutRes.status, 200);
    const setCookie = logoutRes.headers.get('set-cookie');
    assert.ok(setCookie?.includes('Max-Age=0') || setCookie?.includes('Expires=Thu, 01 Jan 1970'), 'Cookie must be invalidated');

    // Login as Org Admin (Nexus Studio)
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'kalpataru05aug@gmail.com',
        password: 'Dash@1234',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.targetUrl, '/dashboard');
    assert.equal(loginData.organization.name, 'NexuxStudio');

    const newCookie = extractCookie(loginRes, 'ic_session');
    assert.ok(newCookie);

    // Call /api/auth/me to verify persistent tenant context
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${newCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.email, 'kalpataru05aug@gmail.com');
    assert.equal(meData.organization.id, 'org_1794513153100_wni8a2');
    assert.equal(meData.organization.name, 'NexuxStudio');
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 7: Org Admin logout -> Super Admin login -> /super-admin
  // ---------------------------------------------------------------------------
  await runScenario(7, 'Org Admin logout -> Super Admin login -> /super-admin', async () => {
    // Logout Org Admin
    const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: `ic_session=${nexuxOrgCookie}` },
    });
    assert.equal(logoutRes.status, 200);

    // Login as Super Admin
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'superadmin@indiacalling.ai',
        password: 'IndiaCalling@Admin2026',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.targetUrl, '/super-admin');
    assert.equal(loginData.role, 'SUPER_ADMIN');

    const newCookie = extractCookie(loginRes, 'ic_session');
    assert.ok(newCookie);

    // Call /api/auth/me to verify Super Admin context
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${newCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.isSuperAdmin, true);
    assert.equal(meData.membership.role, 'SUPER_ADMIN');
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 8: Browser refresh on /super-admin -> remains on /super-admin
  // ---------------------------------------------------------------------------
  await runScenario(8, 'Browser refresh on /super-admin -> remains on /super-admin', async () => {
    // 1st request
    const req1 = new NextRequest(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    const res1 = middleware(req1);
    assert.equal(res1.status, 200, 'First request must be allowed through');

    // 2nd request (simulating browser reload)
    const req2 = new NextRequest(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    const res2 = middleware(req2);
    assert.equal(res2.status, 200, 'Reload request must remain on /super-admin without redirect');

    // Server-side /api/auth/me check
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${superAdminCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.isSuperAdmin, true);
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 9: Browser refresh on /dashboard -> remains on /dashboard with correct organization context
  // ---------------------------------------------------------------------------
  await runScenario(9, 'Browser refresh on /dashboard -> remains on /dashboard with correct organization context', async () => {
    // 1st request
    const req1 = new NextRequest(`${BASE_URL}/dashboard`, {
      headers: { cookie: `ic_session=${nexuxOrgCookie}` },
    });
    const res1 = middleware(req1);
    assert.equal(res1.status, 200, 'First request must be allowed through');

    // 2nd request (simulating browser reload)
    const req2 = new NextRequest(`${BASE_URL}/dashboard`, {
      headers: { cookie: `ic_session=${nexuxOrgCookie}` },
    });
    const res2 = middleware(req2);
    assert.equal(res2.status, 200, 'Reload request must remain on /dashboard without redirect');

    // Server-side /api/auth/me check
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${nexuxOrgCookie}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.organization.id, 'org_1794513153100_wni8a2');
    assert.equal(meData.organization.name, 'NexuxStudio');
  });

  // ---------------------------------------------------------------------------
  // SCENARIO 10: Expired/invalid session -> redirected to /login
  // ---------------------------------------------------------------------------
  await runScenario(10, 'Expired/invalid session -> redirected to /login', async () => {
    // Expired token (iat 2 hours ago, exp 1 hour ago)
    const expiredToken = jwt.sign(
      {
        userId: '81e47d37-27a5-45d9-8dcb-9b49a132f471',
        organizationId: 'org_1794513153100_wni8a2',
        role: 'ORGANIZATION_OWNER',
        exp: Math.floor(Date.now() / 1000) - 3600,
      },
      SESSION_SECRET
    );

    // Malformed token
    const malformedToken = 'invalid.bearer.signature';

    // 1. Expired token on /dashboard
    const reqExpired = new NextRequest(`${BASE_URL}/dashboard`, {
      headers: { cookie: `ic_session=${expiredToken}` },
    });
    const resExpired = middleware(reqExpired);
    assert.equal(resExpired.status, 307, 'Expired session on /dashboard must redirect');
    const locExpired = resExpired.headers.get('location');
    assert.ok(locExpired?.includes('/login'), `Expected redirect to /login, got ${locExpired}`);

    // 2. Malformed token on /super-admin
    const reqMalformed = new NextRequest(`${BASE_URL}/super-admin`, {
      headers: { cookie: `ic_session=${malformedToken}` },
    });
    const resMalformed = middleware(reqMalformed);
    assert.equal(resMalformed.status, 307, 'Malformed session on /super-admin must redirect');
    const locMalformed = resMalformed.headers.get('location');
    assert.ok(locMalformed?.includes('/login'), `Expected redirect to /login, got ${locMalformed}`);

    // 3. Invalid token on protected API /api/auth/me
    const apiRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { cookie: `ic_session=${malformedToken}` },
    });
    assert.equal(apiRes.status, 401, 'API must return 401 Unauthorized for invalid session');
  });

  console.log('\n========================================================================');
  console.log(' ALL 10 MANDATORY AUTHENTICATION & REDIRECTION SCENARIOS PASSED 100%');
  console.log('========================================================================\n');
  process.exit(0);
}

main().catch(err => {
  console.error('\nFATAL TEST FAILURE:', err);
  process.exit(1);
});
