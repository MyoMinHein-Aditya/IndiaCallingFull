import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';

// -----------------------------------------------------------------------------
// SUITE 6: END-TO-END HTTP API ROUTE HANDLERS
// -----------------------------------------------------------------------------
test('Suite 6: Auth, Organization, Dashboard & Anti-IDOR Route Handlers', async () => {
  const { POST: registerHandler } = await import('../src/app/api/auth/register/route.ts');
  const { POST: loginHandler } = await import('../src/app/api/auth/login/route.ts');
  const { GET: meHandler } = await import('../src/app/api/auth/me/route.ts');
  const { GET: dashboardSummaryHandler } = await import('../src/app/api/dashboard/summary/route.ts');
  const { GET: getOrgHandler, PATCH: patchOrgHandler } = await import('../src/app/api/organization/route.ts');
  const { GET: getMembersHandler, PATCH: patchMembersHandler } = await import('../src/app/api/organization/members/route.ts');
  const { GET: getAuditHandler } = await import('../src/app/api/audit-logs/route.ts');

  // 1. REGISTER ORGANIZATIONS A AND B
  const timestamp = Date.now();
  const regReqA = new NextRequest('http://localhost:3000/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `owner_a_${timestamp}@hospitality.com`,
      password: 'SecurePassword123!',
      fullName: 'Vikram Singhania',
      organizationName: `Singhania Hotels ${timestamp}`,
      industry: 'Travel and Hospitality',
      phone: '+919988776655',
    }),
  });
  const regResA = await registerHandler(regReqA);
  assert.equal(regResA.status, 200);
  const regDataA = await regResA.json();
  assert.equal(regDataA.success, true);
  assert.equal(regDataA.organization.industry, 'Travel and Hospitality');

  const cookieA = regResA.cookies.get('ic_session')?.value;
  assert.ok(cookieA, 'Registration must issue ic_session cookie');

  // Register Org B
  const regReqB = new NextRequest('http://localhost:3000/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `owner_b_${timestamp}@fintech.com`,
      password: 'SecurePassword456!',
      fullName: 'Neha Kapoor',
      organizationName: `Kapoor Pay ${timestamp}`,
      industry: 'FinTech',
      phone: '+919988112233',
    }),
  });
  const regResB = await registerHandler(regReqB);
  assert.equal(regResB.status, 200);
  const regDataB = await regResB.json();
  const cookieB = regResB.cookies.get('ic_session')?.value;
  assert.ok(cookieB);

  // 2. GET /api/auth/me for Org A
  const meReq = new NextRequest('http://localhost:3000/api/auth/me', {
    headers: { Cookie: `ic_session=${cookieA}` },
  });
  const meRes = await meHandler(meReq);
  assert.equal(meRes.status, 200);
  const meData = await meRes.json();
  assert.equal(meData.user.email, `owner_a_${timestamp}@hospitality.com`);
  assert.equal(meData.organization.id, regDataA.organization.id);
  assert.equal(meData.membership.role, 'ORGANIZATION_OWNER');

  // 3. GET /api/dashboard/summary for Org A (Fresh Org Check)
  const dashReq = new NextRequest('http://localhost:3000/api/dashboard/summary?range=30d', {
    headers: { Cookie: `ic_session=${cookieA}` },
  });
  const dashRes = await dashboardSummaryHandler(dashReq);
  assert.equal(dashRes.status, 200);
  const dashData = await dashRes.json();
  assert.equal(dashData.metrics.totalCalls, 0);
  assert.equal(dashData.metrics.totalLeads, 0);
  assert.equal(dashData.metrics.totalAgents, 0);
  assert.equal(dashData.metrics.appointments, 0);

  // 4. IMMUTABLE INDUSTRY ENFORCEMENT ON PATCH /api/organization
  const patchIndustryReq = new NextRequest('http://localhost:3000/api/organization', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: `ic_session=${cookieA}` },
    body: JSON.stringify({
      industry: 'Healthcare', // Attempt to mutate industry!
    }),
  });
  const patchIndustryRes = await patchOrgHandler(patchIndustryReq);
  assert.equal(patchIndustryRes.status, 400, 'Attempting to change immutable industry must return 400 Bad Request');
  const patchIndustryData = await patchIndustryRes.json();
  assert.ok(patchIndustryData.message.includes('immutable'));

  // 5. VALID PROFILE UPDATE ON PATCH /api/organization
  const validPatchReq = new NextRequest('http://localhost:3000/api/organization', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: `ic_session=${cookieA}` },
    body: JSON.stringify({
      displayName: 'Singhania Grand Palace & Resorts',
      website: 'https://singhaniahotels.com',
      contactPhone: '+91 22 5544 3322',
    }),
  });
  const validPatchRes = await patchOrgHandler(validPatchReq);
  assert.equal(validPatchRes.status, 200);
  const validPatchData = await validPatchRes.json();
  assert.equal(validPatchData.organization.display_name, 'Singhania Grand Palace & Resorts');
  assert.equal(validPatchData.organization.industry, 'Travel and Hospitality');

  // 6. ANTI-IDOR SECURITY CHECK: ORG B CANNOT SEE ORG A DATA
  // When User B requests /api/organization, they must get Org B details ONLY, never Org A
  const getOrgReqB = new NextRequest('http://localhost:3000/api/organization', {
    headers: { Cookie: `ic_session=${cookieB}` },
  });
  const getOrgResB = await getOrgHandler(getOrgReqB);
  assert.equal(getOrgResB.status, 200);
  const getOrgDataB = await getOrgResB.json();
  assert.equal(getOrgDataB.organization.id, regDataB.organization.id);
  assert.notEqual(getOrgDataB.organization.id, regDataA.organization.id);
  assert.equal(getOrgDataB.organization.industry, 'FinTech');

  // 7. AUDIT LOGS FOR ORG A
  const auditReqA = new NextRequest('http://localhost:3000/api/audit-logs', {
    headers: { Cookie: `ic_session=${cookieA}` },
  });
  const auditResA = await getAuditHandler(auditReqA);
  assert.equal(auditResA.status, 200);
  const auditDataA = await auditResA.json();
  assert.ok(auditDataA.logs.length >= 2, 'Must contain registration and update audit events');
  assert.equal(auditDataA.logs[0].organization_id, regDataA.organization.id);

  // Verify Org B cannot see Org A's audit logs
  const auditReqB = new NextRequest('http://localhost:3000/api/audit-logs', {
    headers: { Cookie: `ic_session=${cookieB}` },
  });
  const auditResB = await getAuditHandler(auditReqB);
  const auditDataB = await auditResB.json();
  for (const log of auditDataB.logs) {
    assert.equal(log.organization_id, regDataB.organization.id, 'No cross-tenant audit log leak');
  }
});
