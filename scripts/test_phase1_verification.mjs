import fs from 'fs';
import { NextRequest } from 'next/server';

// Load .env.local
const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) {
    process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
  }
});

import { db, checkDatabaseHealth, getSafeConnectionInfo } from '../src/lib/db/db.ts';
import { signSessionToken, resolveAuthContext } from '../src/lib/auth/session.ts';
import { GET as getAgents } from '../src/app/api/agents/route.ts';
import { GET as getDashboardSummary } from '../src/app/api/dashboard/summary/route.ts';
import { GET as getUnreadCount } from '../src/app/api/notifications/unread-count/route.ts';

async function runPhase1Gate() {
  console.log('=====================================================');
  console.log('PHASE 1 VERIFICATION GATE: DATABASE & API INTEGRITY');
  console.log('=====================================================');

  // 1. PostgreSQL connection & diagnostics
  console.log('\n[1] Testing PostgreSQL Connection & Safe Diagnostics...');
  const connInfo = getSafeConnectionInfo();
  console.log('    Safe Connection Info:', connInfo);
  
  const health = await checkDatabaseHealth();
  console.log('    Database Health:', health);
  if (health.status !== 'healthy') {
    throw new Error(`Database is not healthy: ${health.status} (${health.error})`);
  }
  console.log('    ✅ PostgreSQL Connection Check PASSED (Latency: ' + health.latencyMs + 'ms)');

  // 2. Fetch a real organization and user from the DB
  console.log('\n[2] Fetching Real Organization & User Context...');
  const orgMemberRes = await db.query(`
    SELECT om.organization_id, om.user_id, om.role, u.email, o.name as org_name,
           (SELECT count(*) FROM public.agents a WHERE a.organization_id = o.id) as agent_count,
           (SELECT count(*) FROM public.call_records c WHERE c.organization_id = o.id) as call_count
    FROM public.organization_members om
    JOIN public.users u ON u.id = om.user_id
    JOIN public.organizations o ON o.id = om.organization_id
    WHERE om.is_active = TRUE AND u.is_active = TRUE AND o.is_active = TRUE
    ORDER BY agent_count DESC, call_count DESC
    LIMIT 1;
  `);

  if (orgMemberRes.rowCount === 0) {
    throw new Error('No active organization member found in the database to test auth context.');
  }

  const member = orgMemberRes.rows[0];
  console.log(`    Found User: ${member.email} in Org: "${member.org_name}" (${member.organization_id})`);

  // 3. Test Auth Context Resolution
  console.log('\n[3] Testing Auth Context Resolution...');
  const token = signSessionToken({
    userId: member.user_id,
    organizationId: member.organization_id,
    role: member.role,
  });

  const mockReq = new NextRequest('http://localhost:3000/api/auth/me', {
    headers: {
      cookie: `ic_session=${token}`,
      Authorization: `Bearer ${token}`,
    },
  });

  const authResult = await resolveAuthContext(mockReq);
  console.log('    Auth Lookup Success:', authResult.success);
  if (!authResult.success) {
    throw new Error(`Auth context failed to resolve: ${authResult.reason} (${authResult.error})`);
  }
  console.log(`    Auth Context Resolved: User "${authResult.auth.user.fullName}" in Org "${authResult.auth.organization.name}"`);
  console.log('    ✅ Auth Context Resolution PASSED');

  // Helper for route invocation
  function createReq(url) {
    return new NextRequest(url, {
      headers: {
        cookie: `ic_session=${token}`,
        Authorization: `Bearer ${token}`,
      },
    });
  }

  // 4. Test /api/agents returns real records
  console.log('\n[4] Testing GET /api/agents...');
  const agentsReq = createReq('http://localhost:3000/api/agents?includeSubagents=true');
  const agentsRes = await getAgents(agentsReq);
  console.log('    /api/agents HTTP Status:', agentsRes.status);
  if (agentsRes.status !== 200) {
    const errBody = await agentsRes.json();
    throw new Error(`/api/agents returned ${agentsRes.status}: ${JSON.stringify(errBody)}`);
  }
  const agentsData = await agentsRes.json();
  console.log(`    /api/agents returned ${agentsData.agents?.length ?? 0} agents.`);
  if (agentsData.agents?.length > 0) {
    console.log(`    First agent: "${agentsData.agents[0].name}" (ID: ${agentsData.agents[0].id}, Subagent: ${agentsData.agents[0].is_subagent})`);
  }
  console.log('    ✅ /api/agents PASSED');

  // 5. Test /api/dashboard/summary returns real records
  console.log('\n[5] Testing GET /api/dashboard/summary...');
  const dashReq = createReq('http://localhost:3000/api/dashboard/summary?range=30d&refresh=true');
  const dashRes = await getDashboardSummary(dashReq);
  console.log('    /api/dashboard/summary HTTP Status:', dashRes.status);
  if (dashRes.status !== 200) {
    const errBody = await dashRes.json();
    throw new Error(`/api/dashboard/summary returned ${dashRes.status}: ${JSON.stringify(errBody)}`);
  }
  const dashData = await dashRes.json();
  console.log('    /api/dashboard/summary metrics summary:');
  console.log('    - Total Calls:', dashData.metrics.totalCalls);
  console.log('    - Successful Calls:', dashData.metrics.successfulCalls);
  console.log('    - Total Agents:', dashData.metrics.totalAgents);
  console.log('    - Total Leads:', dashData.metrics.totalLeads);
  console.log('    - Recent Calls count:', dashData.metrics.recentCalls?.length ?? 0);
  console.log('    ✅ /api/dashboard/summary PASSED');

  // 6. Test /api/notifications/unread-count
  console.log('\n[6] Testing GET /api/notifications/unread-count...');
  const notifReq = createReq('http://localhost:3000/api/notifications/unread-count');
  const notifRes = await getUnreadCount(notifReq);
  console.log('    /api/notifications/unread-count HTTP Status:', notifRes.status);
  if (notifRes.status !== 200) {
    const errBody = await notifRes.json();
    throw new Error(`/api/notifications/unread-count returned ${notifRes.status}: ${JSON.stringify(errBody)}`);
  }
  const notifData = await notifRes.json();
  console.log('    /api/notifications/unread-count result:', notifData);
  console.log('    ✅ /api/notifications/unread-count PASSED');

  // 7. Test Concurrency & Stability (no repeated connection timeout)
  console.log('\n[7] Testing Concurrency Stress (15 parallel requests)...');
  const stressPromises = [];
  for (let i = 0; i < 15; i++) {
    stressPromises.push(
      getDashboardSummary(createReq(`http://localhost:3000/api/dashboard/summary?i=${i}`))
        .then(res => res.status)
        .catch(err => `Error: ${err.message}`)
    );
  }
  const stressResults = await Promise.all(stressPromises);
  const all200 = stressResults.every(s => s === 200);
  console.log('    Stress test statuses:', stressResults);
  if (!all200) {
    throw new Error(`Stress test failed: ${JSON.stringify(stressResults)}`);
  }
  console.log('    ✅ Concurrency Stress Test (15 parallel dashboard requests) PASSED');

  console.log('\n=====================================================');
  console.log('🎉 ALL PHASE 1 VERIFICATION GATE CHECKS PASSED!');
  console.log('=====================================================');
}

runPhase1Gate()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('\n❌ PHASE 1 GATE FAILED:', err);
    process.exit(1);
  });
