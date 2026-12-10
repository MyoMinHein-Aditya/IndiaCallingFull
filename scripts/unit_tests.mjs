import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server.js';
import { db } from '../src/lib/db/db.ts';

const client = {
  query: (text, params) => db.query(text, params),
  connect: async () => {},
  end: async () => {},
};

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

// -----------------------------------------------------------------------------
// SUITE 1: DATABASE PERSISTENCE & SCHEMA INTEGRITY
// -----------------------------------------------------------------------------
test('Suite 1: PostgreSQL Schema & Multi-Tenant Tables Exist', async () => {
  // client from scope
  await client.connect();

  const res = await client.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);

  const tables = res.rows.map((r) => r.table_name);
  const required = [
    'agent_versions',
    'agents',
    'appointments',
    'audit_logs',
    'call_records',
    'campaigns',
    'credit_transactions',
    'knowledge_documents',
    'leads',
    'organization_members',
    'organizations',
    'users',
  ];

  for (const req of required) {
    assert.ok(tables.includes(req), `Required table '${req}' must exist in public schema.`);
  }

  await client.end();
});

// -----------------------------------------------------------------------------
// SUITE 2: RBAC HIERARCHY & GRANULAR PERMISSIONS ENFORCEMENT
// -----------------------------------------------------------------------------
test('Suite 2: RBAC Hierarchy & Granular Permissions Enforcement', async () => {
  const { rolePolicy, PERMISSIONS } = await import('../src/lib/auth/rbac.ts');
  const hasPermission = rolePolicy.hasPermission.bind(rolePolicy);

  // OWNER has all permissions
  assert.equal(hasPermission('ORGANIZATION_OWNER', PERMISSIONS.ORG_MANAGE_LEGAL), true);
  assert.equal(hasPermission('ORGANIZATION_OWNER', PERMISSIONS.BILLING_MANAGE), true);
  assert.equal(hasPermission('ORGANIZATION_OWNER', PERMISSIONS.AGENT_DELETE), true);

  // ADMIN has operational & team management, but not legal transfer unless owner
  assert.equal(hasPermission('ORGANIZATION_ADMIN', PERMISSIONS.AGENT_CREATE), true);
  assert.equal(hasPermission('ORGANIZATION_ADMIN', PERMISSIONS.ORG_MANAGE_PROFILE), true);
  assert.equal(hasPermission('ORGANIZATION_ADMIN', PERMISSIONS.ORG_MANAGE_LEGAL), false);

  // MANAGER can dispatch and manage agents, but not billing management or team roles
  assert.equal(hasPermission('MANAGER', PERMISSIONS.CALL_DISPATCH), true);
  assert.equal(hasPermission('MANAGER', PERMISSIONS.AGENT_CREATE), true);
  assert.equal(hasPermission('MANAGER', PERMISSIONS.ORG_MANAGE_ROLES), false);
  assert.equal(hasPermission('MANAGER', PERMISSIONS.BILLING_MANAGE), false);

  // OPERATOR can view and dispatch calls, but not edit agents or view billing
  assert.equal(hasPermission('OPERATOR', PERMISSIONS.CALL_DISPATCH), true);
  assert.equal(hasPermission('OPERATOR', PERMISSIONS.AGENT_CREATE), false);
  assert.equal(hasPermission('OPERATOR', PERMISSIONS.BILLING_VIEW), false);

  // VIEWER has read-only access
  assert.equal(hasPermission('VIEWER', PERMISSIONS.CALL_VIEW), true);
  assert.equal(hasPermission('VIEWER', PERMISSIONS.ANALYTICS_VIEW), true);
  assert.equal(hasPermission('VIEWER', PERMISSIONS.CALL_DISPATCH), false);
  assert.equal(hasPermission('VIEWER', PERMISSIONS.AGENT_CREATE), false);
});

// -----------------------------------------------------------------------------
// SUITE 3: CRYPTOGRAPHIC SESSION & PASSWORD SECURITY
// -----------------------------------------------------------------------------
test('Suite 3: Cryptographic Session Token & Password Security', async () => {
  const password = 'IndiaCallingSuperSecure2026!';
  const hash = await bcrypt.hash(password, 10);

  // Password verification
  assert.equal(await bcrypt.compare(password, hash), true);
  assert.equal(await bcrypt.compare('WrongPassword', hash), false);

  // JWT Token verification
  const payload = {
    userId: 'user_test_123',
    organizationId: 'org_test_456',
    role: 'ORGANIZATION_OWNER',
  };

  const token = jwt.sign(payload, SESSION_SECRET, { expiresIn: '1h' });
  const verified = jwt.verify(token, SESSION_SECRET);

  assert.equal(verified.userId, 'user_test_123');
  assert.equal(verified.organizationId, 'org_test_456');
  assert.equal(verified.role, 'ORGANIZATION_OWNER');
});

// -----------------------------------------------------------------------------
// SUITE 4: MULTI-TENANT ISOLATION & IMMUTABLE BUSINESS CATEGORY
// -----------------------------------------------------------------------------
test('Suite 4: Organization Creation, Immutability & Anti-IDOR Tenant Scoping', async () => {
  const { organizationService } = await import(
    '../src/lib/services/organizationService.ts'
  );

  // client from scope
  await client.connect();

  // Create test owner user
  const userRes = await client.query(`
    INSERT INTO public.users (email, password_hash, full_name, is_active)
    VALUES ($1, $2, $3, TRUE)
    RETURNING id;
  `, [`test_owner_${Date.now()}@realestate.com`, 'hash123', 'Aman Sharma']);
  const ownerUserId = userRes.rows[0].id;

  // 1. Create Organization in 'Real Estate'
  const org = await organizationService.createOrganization({
    name: 'Aman Realty Group',
    slug: `aman-realty-${Date.now()}`,
    industry: 'Real Estate',
    ownerUserId,
  });

  assert.ok(org.id.startsWith('org_'));
  assert.equal(org.industry, 'Real Estate');
  assert.equal(org.name, 'Aman Realty Group');

  // 2. Update display name & contact
  const updated = await organizationService.updateOrganizationProfile({
    organizationId: org.id,
    actorUserId: ownerUserId,
    actorRole: 'ORGANIZATION_OWNER',
    displayName: 'Aman Realty Luxury Estates',
    contactEmail: 'sales@amanrealty.com',
  });

  assert.equal(updated.display_name, 'Aman Realty Luxury Estates');
  assert.equal(updated.contact_email, 'sales@amanrealty.com');
  // Verify industry remained unchanged
  assert.equal(updated.industry, 'Real Estate');

  // 3. Unauthorized legal name update attempt by VIEWER or OPERATOR must fail
  await assert.rejects(
    async () => {
      await organizationService.updateOrganizationProfile({
        organizationId: org.id,
        actorUserId: 'other_user',
        actorRole: 'OPERATOR',
        legalName: 'Hijacked Legal Entity Name',
      });
    },
    /Forbidden/
  );

  // Clean up test organization to keep production database clean
  await client.query('DELETE FROM public.audit_logs WHERE organization_id = $1', [org.id]);
  await client.query('DELETE FROM public.organization_members WHERE organization_id = $1', [org.id]);
  await client.query('DELETE FROM public.organizations WHERE id = $1', [org.id]);
  await client.query('DELETE FROM public.users WHERE id = $1', [ownerUserId]);

  await client.end();
});

// -----------------------------------------------------------------------------
// SUITE 5: DASHBOARD ZERO STATE VERIFICATION FOR FRESH ORGANIZATION
// -----------------------------------------------------------------------------
test('Suite 5: Dashboard Zero State Verification for Fresh Organization', async () => {
  const { organizationService } = await import('../src/lib/services/organizationService.ts');
  const { dashboardService } = await import('../src/lib/services/dashboardService.ts');

  // client from scope
  await client.connect();

  // Create brand new organization
  const userRes = await client.query(`
    INSERT INTO public.users (email, password_hash, full_name, is_active)
    VALUES ($1, $2, $3, TRUE)
    RETURNING id;
  `, [`new_org_user_${Date.now()}@edtech.com`, 'hash456', 'Pooja Verma']);
  const ownerUserId = userRes.rows[0].id;

  const newOrg = await organizationService.createOrganization({
    name: 'Pooja EdTech Global',
    slug: `pooja-edtech-${Date.now()}`,
    industry: 'Education and EdTech',
    ownerUserId,
  });

  // Fetch real aggregated metrics
  const { metrics } = await dashboardService.getDashboardMetrics(newOrg.id, 'all');

  // Strict verification of all 15 metrics matching PART 5 requirements:
  assert.equal(metrics.totalCalls, 0, 'Total Calls must be 0 for fresh organization');
  assert.equal(metrics.successfulCalls, 0, 'Successful Calls must be 0');
  assert.equal(metrics.failedCalls, 0, 'Failed Calls must be 0');
  assert.equal(metrics.cancelledCalls, 0, 'Cancelled Calls must be 0');
  assert.equal(metrics.rejectedCalls, 0, 'Rejected Calls must be 0');
  assert.equal(metrics.noAnswer, 0, 'No Answer must be 0');
  assert.equal(metrics.queuedCalls, 0, 'Queued Calls must be 0');
  assert.equal(metrics.activeCalls, 0, 'Active Calls must be 0');
  assert.equal(metrics.totalDuration, 0, 'Total Duration must be 0');
  assert.equal(metrics.totalLeads, 0, 'Total Leads must be 0');
  assert.equal(metrics.interestedLeads, 0, 'Interested Leads must be 0');
  assert.equal(metrics.qualifiedLeads, 0, 'Qualified Leads must be 0');
  assert.equal(metrics.appointments, 0, 'Appointments must be 0');
  assert.equal(metrics.totalAgents, 0, 'Total Agents must be 0');
  assert.equal(metrics.activeAgents, 0, 'Active Agents must be 0');

  // Verify charts contain zero fabricated rows
  assert.equal(metrics.callOutcomes.length, 0, 'Outcomes array must be empty');
  assert.equal(metrics.callVolumeTrends.length, 0, 'Volume trends array must be empty');
  assert.equal(metrics.leadConversion.length, 0, 'Lead conversion array must be empty');
  assert.equal(metrics.campaignSummaries.length, 0, 'Campaign summaries must be empty');

  // Audit logs must record creation event
  assert.ok(metrics.recentActivity.length > 0, 'Recent activity must capture ORGANIZATION_CREATED audit event');
  assert.equal(metrics.recentActivity[0].action, 'ORGANIZATION_CREATED');

  // Clean up test organization to keep production database clean
  await client.query('DELETE FROM public.audit_logs WHERE organization_id = $1', [newOrg.id]);
  await client.query('DELETE FROM public.organization_members WHERE organization_id = $1', [newOrg.id]);
  await client.query('DELETE FROM public.organizations WHERE id = $1', [newOrg.id]);
  await client.query('DELETE FROM public.users WHERE id = $1', [ownerUserId]);

  await client.end();
});

// -----------------------------------------------------------------------------
// SUITE 6: ROUTE HANDLERS & ANTI-IDOR SECURITY
// -----------------------------------------------------------------------------
test('Suite 6: Auth, Organization, Dashboard & Anti-IDOR Route Handlers', async () => {
  const { POST: registerHandler } = await import('../src/app/api/auth/register/route.ts');
  const { GET: meHandler } = await import('../src/app/api/auth/me/route.ts');
  const { GET: dashboardSummaryHandler } = await import('../src/app/api/dashboard/summary/route.ts');
  const { GET: getOrgHandler, PATCH: patchOrgHandler } = await import('../src/app/api/organization/route.ts');
  const { GET: getAuditHandler } = await import('../src/app/api/audit-logs/route.ts');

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
      acceptedTerms: true,
    }),
  });
  const regResA = await registerHandler(regReqA);
  assert.equal(regResA.status, 200);
  const regDataA = await regResA.json();
  const cookieA = regResA.cookies.get('ic_session')?.value;
  assert.ok(cookieA);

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
      acceptedTerms: true,
    }),
  });
  const regResB = await registerHandler(regReqB);
  assert.equal(regResB.status, 200);
  const regDataB = await regResB.json();
  const cookieB = regResB.cookies.get('ic_session')?.value;
  assert.ok(cookieB);

  // GET /api/auth/me
  const meReq = new NextRequest('http://localhost:3000/api/auth/me', {
    headers: { Cookie: `ic_session=${cookieA}` },
  });
  const meRes = await meHandler(meReq);
  assert.equal(meRes.status, 200);
  const meData = await meRes.json();
  assert.equal(meData.organization.id, regDataA.organization.id);

  // GET /api/dashboard/summary for Org A
  const dashReq = new NextRequest('http://localhost:3000/api/dashboard/summary?range=30d', {
    headers: { Cookie: `ic_session=${cookieA}` },
  });
  const dashRes = await dashboardSummaryHandler(dashReq);
  assert.equal(dashRes.status, 200);
  const dashData = await dashRes.json();
  assert.equal(dashData.metrics.totalCalls, 0);

  // Immutability Check: PATCH /api/organization
  const patchIndustryReq = new NextRequest('http://localhost:3000/api/organization', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: `ic_session=${cookieA}` },
    body: JSON.stringify({ industry: 'Healthcare' }),
  });
  const patchIndustryRes = await patchOrgHandler(patchIndustryReq);
  assert.equal(patchIndustryRes.status, 400);

  // Anti-IDOR Check: User B cannot access Org A data
  const getOrgReqB = new NextRequest('http://localhost:3000/api/organization', {
    headers: { Cookie: `ic_session=${cookieB}` },
  });
  const getOrgResB = await getOrgHandler(getOrgReqB);
  const getOrgDataB = await getOrgResB.json();
  assert.equal(getOrgDataB.organization.id, regDataB.organization.id);
  assert.notEqual(getOrgDataB.organization.id, regDataA.organization.id);

  // Clean up test organizations to keep production database clean
  const { db: database } = await import('../src/lib/db/db.ts');
  await database.query('DELETE FROM public.audit_logs WHERE organization_id IN ($1, $2)', [regDataA.organization.id, regDataB.organization.id]);
  await database.query('DELETE FROM public.organization_members WHERE organization_id IN ($1, $2)', [regDataA.organization.id, regDataB.organization.id]);
  await database.query('DELETE FROM public.organizations WHERE id IN ($1, $2)', [regDataA.organization.id, regDataB.organization.id]);
  await database.query('DELETE FROM public.users WHERE id IN ($1, $2)', [regDataA.user.id, regDataB.user.id]);

  // Cleanly close Redis and DB pool
  try {
    const { redisConnection } = await import('../src/lib/redis/redis.ts');
    const redis = redisConnection.client;
    if (redis && redis.status === 'ready') {
      await redis.quit();
    } else if (redis) {
      redis.disconnect();
    }
  } catch {}
  try {
    if (database && typeof database.end === 'function') await database.end();
  } catch {}
});


// -----------------------------------------------------------------------------
// CALL RATES
// -----------------------------------------------------------------------------
test('Call rates: new calls cost ₹6 and earlier calls keep their price', async () => {
  const { CUSTOMER_RATE_PER_MIN, resolveCallRate } = await import('../src/lib/billing/rates.ts');
  assert.equal(CUSTOMER_RATE_PER_MIN, 6);
  assert.equal(resolveCallRate('2026-12-20T10:00:00+05:30', '6.0000'), 6);
  assert.equal(resolveCallRate('2026-12-01T10:00:00+05:30', '5.0000'), 5);
  assert.equal(resolveCallRate('2026-12-01T10:00:00+05:30', '3.5000'), 5);
  assert.equal(resolveCallRate('2026-10-01T10:00:00+05:30', '3.5000'), 3.5);
  assert.equal(resolveCallRate('2026-12-20T10:00:00+05:30', null), 6);
});
