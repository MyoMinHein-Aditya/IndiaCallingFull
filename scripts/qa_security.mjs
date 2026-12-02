#!/usr/bin/env node
/**
 * IndiaCalling security QA.
 *
 *   node scripts/qa_security.mjs            (defaults to http://localhost:4010, the QA sandbox)
 *   QA_BASE_URL=http://localhost:4010 node scripts/qa_security.mjs
 *
 * Exercises: unauthenticated access (401), cross-org reads/writes by id (404/403),
 * VIEWER/OPERATOR mutation blocks (via the org invite + accept APIs), the platform-wide Bolna key
 * being super-admin only, the admin-mediated password reset flow, the TRAI bypass being ignored
 * for org users, suppression-list enforcement on dispatch, billing credit restrictions and input
 * validation. Uses the project seed accounts. It never targets port 3000 (live credentials).
 */

const BASE = (process.env.QA_BASE_URL || 'http://localhost:4010').replace(/\/+$/, '');
if (/:3000(\/|$)/.test(BASE)) {
  console.error('Refusing to run against port 3000 (the live dev server). Use the QA sandbox.');
  process.exit(2);
}

const PASSWORD = process.env.QA_SEED_PASSWORD || 'Demo@123';
const ORG_A = { email: 'admin_verify@indiacalling.ai', password: PASSWORD };
const ORG_B = { email: 'admin@edutech.io', password: PASSWORD };
const RUN = Date.now().toString(36);

const results = [];
function record(area, name, pass, detail = '') {
  results.push({ area, name, pass: Boolean(pass), detail });
  const mark = pass ? 'PASS' : 'FAIL';
  console.log(`${mark}  [${area}] ${name}${detail ? `  (${detail})` : ''}`);
}

class Client {
  constructor(label) {
    this.label = label;
    this.cookie = '';
  }
  async req(method, path, body, extraHeaders = {}) {
    const headers = { ...extraHeaders };
    if (this.cookie) headers.Cookie = this.cookie;
    let payload;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = typeof body === 'string' ? body : JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(BASE + path, { method, headers, body: payload, redirect: 'manual' });
    } catch (err) {
      return { status: 0, json: { error: String(err) }, text: '' };
    }
    const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const c of setCookies) {
      const m = c.match(/^ic_session=([^;]*)/);
      if (m) this.cookie = m[1] ? `ic_session=${m[1]}` : '';
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json, text };
  }
  get(p) { return this.req('GET', p); }
  post(p, b = {}) { return this.req('POST', p, b); }
  patch(p, b = {}) { return this.req('PATCH', p, b); }
  put(p, b = {}) { return this.req('PUT', p, b); }
  del(p) { return this.req('DELETE', p); }
}

async function login(creds, label) {
  const c = new Client(label);
  const r = await c.post('/api/auth/login', creds);
  if (r.status !== 200 || !c.cookie) {
    throw new Error(`Login failed for ${label}: ${r.status} ${r.text.slice(0, 200)}`);
  }
  return c;
}

const randPhone = () => `9${Math.floor(100000000 + Math.random() * 899999999)}`;
const is = (r, ...codes) => codes.includes(r.status);
const leaksInternals = (r) => /(\bat\s+\S+\s+\(|SELECT\s|INSERT\s|syntax error|relation "|column ")/i.test(r.text || '');

async function main() {
  console.log(`IndiaCalling security QA against ${BASE}\n`);
  const health = await new Client('anon').get('/api/health');
  if (health.status === 0) {
    console.error(`Cannot reach ${BASE}. Is the sandbox running?`);
    process.exit(2);
  }

  // ---------------------------------------------------------------------------
  // 1. Unauthenticated access
  // ---------------------------------------------------------------------------
  const anon = new Client('anon');
  const protectedCalls = [
    ['GET', '/api/agents'], ['GET', '/api/leads'], ['GET', '/api/calls'], ['GET', '/api/campaigns'],
    ['GET', '/api/organization/members'], ['GET', '/api/billing/invoices'], ['GET', '/api/projects'],
    ['GET', '/api/notifications'], ['GET', '/api/settings/integrations/bolna'],
    ['POST', '/api/leads'], ['POST', '/api/projects'], ['POST', '/api/calls/dispatch'],
    ['POST', '/api/organization/members/invite'], ['POST', '/api/billing/topup'],
    ['POST', '/api/settings/integrations/bolna'],
    ['POST', '/api/organization/members/00000000-0000-0000-0000-000000000000/reset-link'],
  ];
  for (const [m, p] of protectedCalls) {
    const r = await anon.req(m, p, m === 'GET' ? undefined : {});
    record('unauth', `${m} ${p} -> 401`, r.status === 401, `got ${r.status}`);
  }

  // ---------------------------------------------------------------------------
  // 2. Log in as both seed organizations
  // ---------------------------------------------------------------------------
  const A = await login(ORG_A, 'orgA-owner');
  const B = await login(ORG_B, 'orgB-owner');
  record('setup', 'login org A owner and org B owner', true);

  // ---------------------------------------------------------------------------
  // 3. Cross-org isolation: create in A, attack from B
  // ---------------------------------------------------------------------------
  const leadPhone = randPhone();
  const leadRes = await A.post('/api/leads', { fullName: `QA Iso Lead ${RUN}`, phone: leadPhone });
  const leadId = leadRes.json?.lead?.id;
  record('setup', 'org A creates a lead', Boolean(leadId), `status ${leadRes.status}`);

  if (leadId) {
    const g = await B.get(`/api/leads/${leadId}`);
    record('cross-org', 'B GET A lead -> 404', g.status === 404, `got ${g.status}`);
    const u = await B.patch(`/api/leads/${leadId}`, { fullName: 'pwned' });
    record('cross-org', 'B PATCH A lead -> 404/403', is(u, 403, 404), `got ${u.status}`);
    const n = await B.post(`/api/leads/${leadId}/notes`, { content: 'pwned', note: 'pwned' });
    record('cross-org', 'B add note to A lead -> 404/403', is(n, 403, 404), `got ${n.status}`);
    const d = await B.del(`/api/leads/${leadId}`);
    record('cross-org', 'B DELETE A lead -> 404/403', is(d, 403, 404), `got ${d.status}`);
    const still = await A.get(`/api/leads/${leadId}`);
    const name = still.json?.lead?.full_name || still.json?.lead?.fullName || still.json?.full_name;
    record('cross-org', 'A lead intact after B attacks', still.status === 200 && name !== 'pwned', `status ${still.status}`);
  }

  const projRes = await A.post('/api/projects', { name: `QA Iso Project ${RUN}` });
  const projectId = projRes.json?.project?.id;
  record('setup', 'org A creates a project', Boolean(projectId), `status ${projRes.status}`);
  if (projectId) {
    const g = await B.get(`/api/projects/${projectId}`);
    record('cross-org', 'B GET A project -> 404', g.status === 404, `got ${g.status}`);
    const u = await B.put(`/api/projects/${projectId}`, { name: 'pwned' });
    record('cross-org', 'B PUT A project -> 404/403', is(u, 403, 404), `got ${u.status}`);
    const d = await B.del(`/api/projects/${projectId}`);
    record('cross-org', 'B DELETE A project -> 404/403', is(d, 403, 404), `got ${d.status}`);
    const still = await A.get(`/api/projects/${projectId}`);
    record('cross-org', 'A project intact', still.status === 200 && still.json?.project?.name !== 'pwned', `status ${still.status}`);
  }

  const spRes = await A.post('/api/salespeople', { name: `QA Rep ${RUN}`, phone: randPhone() });
  const spId = spRes.json?.salesperson?.id;
  record('setup', 'org A creates a salesperson', Boolean(spId), `status ${spRes.status}`);
  if (spId) {
    const g = await B.get(`/api/salespeople/${spId}`);
    record('cross-org', 'B GET A salesperson -> 404', g.status === 404, `got ${g.status}`);
    const u = await B.patch(`/api/salespeople/${spId}`, { name: 'pwned' });
    record('cross-org', 'B PATCH A salesperson -> 404/403', is(u, 403, 404), `got ${u.status}`);
  }

  const agentsA = await A.get('/api/agents');
  const agentId = agentsA.json?.agents?.[0]?.id;
  if (agentId) {
    const g = await B.get(`/api/agents/${agentId}`);
    record('cross-org', 'B GET A agent -> 404', g.status === 404, `got ${g.status}`);
    const u = await B.put(`/api/agents/${agentId}`, { name: 'pwned' });
    record('cross-org', 'B PUT A agent -> 404/403', is(u, 403, 404), `got ${u.status}`);
    const s = await B.get(`/api/agents/${agentId}/subagents`);
    record('cross-org', 'B list A agent subagents -> 404 or empty', s.status === 404 || (s.json?.subAgents || []).length === 0, `got ${s.status}`);
    const t = await B.post(`/api/agents/${agentId}/test-call`, { recipientPhone: randPhone() });
    record('cross-org', 'B test-call with A agent -> 404/403', is(t, 403, 404), `got ${t.status}`);
  } else {
    record('cross-org', 'org A has an agent to test with', false, 'no agents in org A');
  }

  const callsA = await A.get('/api/calls?limit=1');
  const callId = callsA.json?.calls?.[0]?.id || callsA.json?.data?.[0]?.id;
  if (callId) {
    const g = await B.get(`/api/calls/${callId}`);
    record('cross-org', 'B GET A call -> 404', g.status === 404, `got ${g.status}`);
    const rec = await B.get(`/api/calls/${callId}/recording`);
    record('cross-org', 'B GET A call recording -> 404', is(rec, 403, 404), `got ${rec.status}`);
  }
  const fakeCall = await B.get('/api/calls/does-not-exist-123');
  record('cross-org', 'GET unknown call id -> 404', fakeCall.status === 404, `got ${fakeCall.status}`);

  const invA = await A.get('/api/billing/invoices');
  const invoiceId = invA.json?.invoices?.[0]?.id;
  if (invoiceId) {
    const g = await B.get(`/api/billing/invoices/${invoiceId}/pdf`);
    record('cross-org', 'B download A invoice PDF -> 404', is(g, 403, 404), `got ${g.status}`);
  }

  // ---------------------------------------------------------------------------
  // 4. Invite a VIEWER and an OPERATOR into org A, accept, and try to mutate
  // ---------------------------------------------------------------------------
  async function inviteAndAccept(role) {
    const email = `qa.${role.toLowerCase()}.${RUN}@example.test`;
    const inv = await A.post('/api/organization/members/invite', { email, fullName: `QA ${role}`, role });
    const token = inv.json?.inviteUrl ? new URL(inv.json.inviteUrl).searchParams.get('token') : null;
    record('roles', `owner invites ${role} -> 201 + link`, inv.status === 201 && Boolean(token), `got ${inv.status}`);
    if (!token) return null;
    const c = new Client(role);
    const acc = await c.post('/api/auth/invite/accept', { token, password: 'QaPass#12345', confirmPassword: 'QaPass#12345' });
    record('roles', `${role} accepts invite and gets a session`, acc.status === 200 && Boolean(c.cookie), `got ${acc.status}`);
    const reuse = await new Client('x').post('/api/auth/invite/accept', { token, password: 'QaPass#99999', confirmPassword: 'QaPass#99999' });
    record('roles', `${role} invite token is single-use`, reuse.status === 410, `got ${reuse.status}`);
    return { client: c, email, userId: inv.json?.member?.userId };
  }

  const viewer = await inviteAndAccept('VIEWER');
  const operator = await inviteAndAccept('OPERATOR');

  if (viewer) {
    const V = viewer.client;
    const reads = await V.get('/api/leads');
    record('roles', 'VIEWER can read leads (200)', reads.status === 200, `got ${reads.status}`);
    const blocked = [
      ['POST', '/api/leads', { fullName: 'x', phone: randPhone() }],
      ['PATCH', `/api/leads/${leadId}`, { fullName: 'viewer-edit' }],
      ['DELETE', `/api/leads/${leadId}`],
      ['POST', `/api/leads/${leadId}/notes`, { content: 'x' }],
      ['POST', '/api/projects', { name: 'x' }],
      ['DELETE', `/api/projects/${projectId}`],
      ['POST', '/api/campaigns', { name: 'x', agentId }],
      ['POST', '/api/agents', { name: 'x' }],
      ['PUT', `/api/agents/${agentId}`, { name: 'x' }],
      ['POST', '/api/salespeople', { name: 'x', phone: randPhone() }],
      ['POST', '/api/appointments', { title: 'x' }],
      ['PUT', '/api/compliance/settings', {}],
      ['POST', '/api/compliance/suppression', { phone: randPhone() }],
      ['POST', '/api/calls/dispatch', { agentId, recipientPhone: randPhone() }],
      ['PATCH', '/api/organization', { displayName: 'viewer-org' }],
      ['PATCH', '/api/organization/members', { memberId: 'x', newRole: 'ORGANIZATION_OWNER' }],
      ['POST', '/api/organization/members/invite', { email: `v.${RUN}@example.test`, fullName: 'Nope', role: 'VIEWER' }],
      ['POST', `/api/organization/members/${viewer.userId}/reset-link`],
      ['POST', '/api/leads/scoring-config', {}],
      ['POST', '/api/settings/integrations/crm', { url: 'https://x.test' }],
    ];
    for (const [m, p, b] of blocked) {
      const r = await V.req(m, p, m === 'DELETE' ? undefined : b || {});
      record('roles', `VIEWER ${m} ${p.replace(/[0-9a-f-]{20,}|lead_[\w]+|agent_[\w]+/g, ':id')} -> 403`, r.status === 403, `got ${r.status}`);
    }
  }

  if (operator) {
    const O = operator.client;
    const reads = await O.get('/api/leads');
    record('roles', 'OPERATOR can read leads (200)', reads.status === 200, `got ${reads.status}`);
    const blocked = [
      ['POST', '/api/projects', { name: 'x' }],
      ['POST', '/api/campaigns', { name: 'x', agentId }],
      ['POST', '/api/agents', { name: 'x' }],
      ['DELETE', `/api/leads/${leadId}`],
      ['POST', '/api/leads', { fullName: 'x', phone: randPhone() }],
      ['PATCH', '/api/organization', { displayName: 'op-org' }],
      ['POST', '/api/organization/members/invite', { email: `o.${RUN}@example.test`, fullName: 'Nope', role: 'VIEWER' }],
      ['PUT', '/api/compliance/settings', {}],
    ];
    for (const [m, p, b] of blocked) {
      const r = await O.req(m, p, m === 'DELETE' ? undefined : b || {});
      record('roles', `OPERATOR ${m} ${p.replace(/[0-9a-f-]{20,}|lead_[\w]+|agent_[\w]+/g, ':id')} -> 403`, r.status === 403, `got ${r.status}`);
    }
  }

  // Role management rules
  const members = await A.get('/api/organization/members');
  const list = members.json?.members || [];
  const selfMember = list.find((m) => m.email === ORG_A.email);
  if (selfMember) {
    const r = await A.patch('/api/organization/members', { memberId: selfMember.member_id, newRole: 'VIEWER' });
    record('roles', 'owner cannot change own role -> 403', r.status === 403, `got ${r.status}`);
    const r2 = await A.patch(`/api/organization/members/${selfMember.user_id}`, { role: 'VIEWER' });
    record('roles', 'owner cannot change own role via /members/[userId] -> 403', r2.status === 403, `got ${r2.status}`);
    const r3 = await A.del(`/api/organization/members/${selfMember.user_id}`);
    record('roles', 'owner cannot remove self -> 403', r3.status === 403, `got ${r3.status}`);
  }
  if (viewer?.userId) {
    const up = await A.patch(`/api/organization/members/${viewer.userId}`, { role: 'MANAGER' });
    record('roles', 'owner changes VIEWER -> MANAGER (200)', up.status === 200, `got ${up.status}`);
    const back = await A.patch(`/api/organization/members/${viewer.userId}`, { role: 'VIEWER' });
    record('roles', 'owner changes back to VIEWER (200)', back.status === 200, `got ${back.status}`);
    const cross = await B.patch(`/api/organization/members/${viewer.userId}`, { role: 'ORGANIZATION_ADMIN' });
    record('cross-org', 'B changes role of A member -> 404', cross.status === 404, `got ${cross.status}`);
    const crossDel = await B.del(`/api/organization/members/${viewer.userId}`);
    record('cross-org', 'B removes A member -> 404', crossDel.status === 404, `got ${crossDel.status}`);
  }
  const badRole = await A.patch('/api/organization/members', { memberId: 'x', newRole: 'GOD' });
  record('validation', 'invalid role -> 400', badRole.status === 400, `got ${badRole.status}`);
  const ownerInvite = await A.post('/api/organization/members/invite', { email: `own.${RUN}@example.test`, fullName: 'Owner Two', role: 'ORGANIZATION_OWNER' });
  record('roles', 'cannot invite an ORGANIZATION_OWNER -> 400', ownerInvite.status === 400, `got ${ownerInvite.status}`);
  const dupInvite = await A.post('/api/organization/members/invite', { email: ORG_B.email, fullName: 'Existing', role: 'VIEWER' });
  record('roles', 'cannot invite an existing account (other org) -> 409', dupInvite.status === 409, `got ${dupInvite.status}`);

  // ---------------------------------------------------------------------------
  // 5. Platform-wide Bolna key
  // ---------------------------------------------------------------------------
  const bolnaPost = await A.post('/api/settings/integrations/bolna', { apiKey: 'qa-not-a-real-key-123456' });
  record('bolna', 'org OWNER POST Bolna key -> 403', bolnaPost.status === 403, `got ${bolnaPost.status}`);
  const bolnaGet = await A.get('/api/settings/integrations/bolna');
  record('bolna', 'org user GET Bolna status -> 200 (masked)', bolnaGet.status === 200 && 'isConfigured' in (bolnaGet.json || {}), `got ${bolnaGet.status}`);

  // ---------------------------------------------------------------------------
  // 6. Billing credit restrictions (D)
  // ---------------------------------------------------------------------------
  const billBefore = await A.get('/api/billing');
  const topup = await A.post('/api/billing/topup', { amount: 5000 });
  record('billing', 'org OWNER top-up -> 501 (payments not connected)', topup.status === 501, `got ${topup.status}`);
  const billAfter = await A.get('/api/billing');
  const bal = (j) => JSON.stringify(j?.balanceInr ?? j?.balance ?? j?.organization?.balanceInr ?? j?.billing?.balanceInr ?? null);
  record('billing', 'balance unchanged after refused top-up', bal(billBefore.json) === bal(billAfter.json));
  const pay = await A.post('/api/billing/invoices', { action: 'pay', invoiceId: invoiceId || 'inv-x', amount: 1 });
  record('billing', 'org OWNER mark invoice paid -> 403', pay.status === 403, `got ${pay.status}`);

  // ---------------------------------------------------------------------------
  // 7. Suppression list and dispatch (B) + TRAI bypass ignored (A)
  // ---------------------------------------------------------------------------
  if (agentId) {
    const dndPhone = randPhone();
    const sup = await A.post('/api/compliance/suppression', { phone: dndPhone, reason: 'ADMIN_ACTION', notes: 'QA security run' });
    record('dnc', 'owner adds number to suppression list', is(sup, 200, 201), `got ${sup.status}`);
    const disp = await A.post('/api/calls/dispatch', { agentId, recipientPhone: dndPhone });
    record('dnc', 'dispatch to suppressed number -> 422', disp.status === 422, `got ${disp.status}`);
    const tc = await A.post(`/api/agents/${agentId}/test-call`, { recipientPhone: dndPhone });
    record('dnc', 'test call to suppressed number -> 422', tc.status === 422, `got ${tc.status}`);

    const okPhone = randPhone();
    const d2 = await A.post('/api/calls/dispatch', { agentId, recipientPhone: okPhone });
    const msg = JSON.stringify(d2.json || {}).toLowerCase();
    record(
      'dispatch',
      'dispatch without Bolna fails cleanly (non-2xx, clear reason, no stack)',
      d2.status >= 400 && d2.status < 600 && msg.length > 2 && !leaksInternals(d2),
      `got ${d2.status}: ${msg.slice(0, 120)}`
    );
  }

  if (leadId) {
    const disp = await A.post(`/api/leads/${leadId}/dispatch`, { agentId, bypassCallingHours: true });
    record('trai', 'org owner lead dispatch with bypassCallingHours is not a success', !(disp.status === 200 && disp.json?.success), `got ${disp.status}`);
    const audit = await A.get('/api/audit-logs?limit=50');
    const used = JSON.stringify(audit.json || {}).includes('CALLING_HOURS_BYPASS_USED');
    record('trai', 'client bypassCallingHours not honoured for org users (no bypass audit entry)', audit.status === 200 && !used, `audit ${audit.status}`);
  }

  // ---------------------------------------------------------------------------
  // 8. Password reset flow
  // ---------------------------------------------------------------------------
  const anonR = new Client('anon');
  const r1 = await anonR.post('/api/auth/password-reset/request', { email: viewer?.email || 'nobody@example.test' });
  const r2 = await anonR.post('/api/auth/password-reset/request', { email: `nobody.${RUN}@example.test` });
  record('reset', 'request for real and unknown email: same 200 body', r1.status === 200 && r2.status === 200 && r1.text === r2.text, `${r1.status}/${r2.status}`);
  const r3 = await anonR.post('/api/auth/password-reset/request', { email: 'not-an-email' });
  record('reset', 'request with invalid email -> 400', r3.status === 400, `got ${r3.status}`);

  if (viewer?.userId) {
    await new Promise((r) => setTimeout(r, 1500));
    const notes = await A.get('/api/notifications?limit=50');
    record('reset', 'org admins notified in-app of reset request', JSON.stringify(notes.json || {}).includes('PASSWORD_RESET_REQUESTED'), `got ${notes.status}`);

    const crossLink = await B.post(`/api/organization/members/${viewer.userId}/reset-link`);
    record('reset', 'other org cannot create reset link -> 404', crossLink.status === 404, `got ${crossLink.status}`);
    if (operator) {
      const opLink = await operator.client.post(`/api/organization/members/${viewer.userId}/reset-link`);
      record('reset', 'OPERATOR cannot create reset link -> 403', opLink.status === 403, `got ${opLink.status}`);
    }

    const link = await A.post(`/api/organization/members/${viewer.userId}/reset-link`);
    const token = link.json?.url ? new URL(link.json.url).searchParams.get('token') : null;
    record('reset', 'owner creates reset link {url, expiresAt}', link.status === 200 && Boolean(token) && Boolean(link.json?.expiresAt), `got ${link.status}`);
    if (token) {
      const exp = new Date(link.json.expiresAt).getTime() - Date.now();
      record('reset', 'link expires in about one hour', exp > 55 * 60 * 1000 && exp <= 61 * 60 * 1000);
      const v = await anonR.get(`/api/auth/password-reset/verify?token=${encodeURIComponent(token)}`);
      record('reset', 'verify -> valid with masked email', v.json?.valid === true && v.json?.email && !v.json.email.includes(viewer.email.split('@')[0]), JSON.stringify(v.json));
      const short = await anonR.post('/api/auth/password-reset/complete', { token, password: 'short' });
      record('reset', 'complete with short password -> 400', short.status === 400, `got ${short.status}`);
      const done = await anonR.post('/api/auth/password-reset/complete', { token, password: 'NewQaPass#2026' });
      record('reset', 'complete with valid password -> 200', done.status === 200, `got ${done.status}`);
      const loginNew = await new Client('x').post('/api/auth/login', { email: viewer.email, password: 'NewQaPass#2026' });
      record('reset', 'login with new password -> 200', loginNew.status === 200, `got ${loginNew.status}`);
      const loginOld = await new Client('x').post('/api/auth/login', { email: viewer.email, password: 'QaPass#12345' });
      record('reset', 'old password rejected -> 401', loginOld.status === 401, `got ${loginOld.status}`);
      const again = await anonR.post('/api/auth/password-reset/complete', { token, password: 'AnotherPass#1' });
      record('reset', 'token is single-use -> 400', again.status === 400, `got ${again.status}`);
      const v2 = await anonR.get(`/api/auth/password-reset/verify?token=${encodeURIComponent(token)}`);
      record('reset', 'verify after use -> valid:false', v2.json?.valid === false);
    }
    const ownerMember = list.find((m) => m.role === 'ORGANIZATION_OWNER');
    if (ownerMember && operator) {
      const r = await operator.client.post(`/api/organization/members/${ownerMember.user_id}/reset-link`);
      record('reset', 'non-owner cannot create link for an OWNER -> 403', r.status === 403, `got ${r.status}`);
    }
  }
  const bogus = await anonR.get('/api/auth/password-reset/verify?token=' + 'x'.repeat(40));
  record('reset', 'verify unknown token -> valid:false', bogus.status === 200 && bogus.json?.valid === false);

  // ---------------------------------------------------------------------------
  // 9. Validation and error hygiene
  // ---------------------------------------------------------------------------
  const badJson = await anon.req('POST', '/api/auth/login', '{not json');
  record('validation', 'login with malformed JSON -> 400, no stack', badJson.status === 400 && !leaksInternals(badJson), `got ${badJson.status}`);
  const badLogin = await anon.post('/api/auth/login', { email: 'nope', password: '' });
  record('validation', 'login invalid email -> 400 with message', badLogin.status === 400 && Boolean(badLogin.json?.message), `got ${badLogin.status}`);
  const badReg = await anon.post('/api/auth/register', { email: 'bad', password: '1', fullName: 'A', organizationName: 'B', industry: 'C' });
  record('validation', 'register invalid input -> 400 with message', badReg.status === 400 && Boolean(badReg.json?.message), `got ${badReg.status}`);
  const noTerms = await anon.post('/api/auth/register', {
    email: `qa.reg.${RUN}@example.test`, password: 'QaPass#12345', fullName: 'QA Reg', organizationName: 'QA Reg Org', industry: 'Education',
  });
  record('validation', 'register without acceptedTerms -> 400', noTerms.status === 400, `got ${noTerms.status}`);
  const badAccept = await anon.post('/api/auth/invite/accept', { token: 'x', password: 'a', confirmPassword: 'b' });
  record('validation', 'invite accept invalid input -> 400', badAccept.status === 400, `got ${badAccept.status}`);
  const badOrg = await A.patch('/api/organization', { displayName: 12345 });
  record('validation', 'org update with invalid displayName -> 400', badOrg.status === 400, `got ${badOrg.status}`);
  const recoverGet = await A.get('/api/leads/recover');
  record('validation', 'GET /api/leads/recover (mutating) -> 405', recoverGet.status === 405, `got ${recoverGet.status}`);

  // ---------------------------------------------------------------------------
  // Cleanup: remove the invited QA members from org A
  // ---------------------------------------------------------------------------
  for (const m of [viewer, operator]) {
    if (m?.userId) {
      const r = await A.del(`/api/organization/members/${m.userId}`);
      record('cleanup', `owner removes QA member ${m.email}`, r.status === 200, `got ${r.status}`);
    }
  }
  if (projectId) await A.del(`/api/projects/${projectId}`);
  if (leadId) await A.del(`/api/leads/${leadId}`);

  // ---------------------------------------------------------------------------
  const failed = results.filter((r) => !r.pass);
  console.log('\n| Area | Check | Result |');
  console.log('|---|---|---|');
  for (const r of results) console.log(`| ${r.area} | ${r.name} | ${r.pass ? 'PASS' : `FAIL (${r.detail})`} |`);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error('QA run aborted:', err);
  process.exit(2);
});
