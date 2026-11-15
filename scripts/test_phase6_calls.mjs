import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { NextRequest } from 'next/server';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

process.env.ALLOW_DEV_TEST_CALLS = 'true';

test('Phase 6 Verification: Call Management & Call Intelligence', async (t) => {
  const client = new Client({ connectionString });
  await client.connect();

  const { signSessionToken } = await import('../src/lib/auth/session.ts');
  const { GET: listCallsHandler } = await import('../src/app/api/calls/route.ts');
  const { GET: getCallDetailHandler } = await import('../src/app/api/calls/[id]/route.ts');
  const { GET: getRecordingHandler } = await import('../src/app/api/calls/[id]/recording/route.ts');
  const { POST: syncCallHandler } = await import('../src/app/api/calls/[id]/sync/route.ts');
  const { callSyncService } = await import('../src/lib/services/callSyncService.ts');

  // 1. Setup two distinct organizations & members for isolation testing
  const orgsRes = await client.query(`SELECT id, name FROM public.organizations ORDER BY created_at ASC LIMIT 2;`);
  assert.ok(orgsRes.rows.length >= 1, 'Must have at least one organization in DB');
  const org1Id = orgsRes.rows[0].id;
  const org2Id = orgsRes.rows[1]?.id || 'org_test_secondary_isolation';

  if (!orgsRes.rows[1]) {
    await client.query(`
      INSERT INTO public.organizations (id, name, slug, industry, display_name, is_active)
      VALUES ($1, 'Secondary Telephony Org', 'secondary-org-calls', 'REAL_ESTATE', 'Secondary Org', true)
      ON CONFLICT (id) DO NOTHING;
    `, [org2Id]);
  }

  // Get or create users for both orgs
  let user1Res = await client.query(`
    SELECT u.id, u.email FROM public.users u
    JOIN public.organization_members om ON u.id = om.user_id
    WHERE om.organization_id = $1 AND u.is_active = true AND om.is_active = true
    LIMIT 1;
  `, [org1Id]);
  
  let user1Id = user1Res.rows[0]?.id;
  if (!user1Id) {
    const u = await client.query(`
      INSERT INTO public.users (email, full_name, is_active)
      VALUES ('user1_calls@example.com', 'Call Auditor 1', true)
      RETURNING id;
    `);
    user1Id = u.rows[0].id;
    await client.query(`
      INSERT INTO public.organization_members (organization_id, user_id, role, permissions, is_active)
      VALUES ($1, $2, 'ORG_ADMIN', '{"ALL"}', true);
    `, [org1Id, user1Id]);
  }

  let user2Res = await client.query(`
    SELECT u.id, u.email FROM public.users u
    JOIN public.organization_members om ON u.id = om.user_id
    WHERE om.organization_id = $1 AND u.is_active = true AND om.is_active = true
    LIMIT 1;
  `, [org2Id]);

  let user2Id = user2Res.rows[0]?.id;
  if (!user2Id) {
    const u = await client.query(`
      INSERT INTO public.users (email, full_name, is_active)
      VALUES ('user2_calls@example.com', 'Call Auditor 2', true)
      RETURNING id;
    `);
    user2Id = u.rows[0].id;
    await client.query(`
      INSERT INTO public.organization_members (organization_id, user_id, role, permissions, is_active)
      VALUES ($1, $2, 'ORG_ADMIN', '{"ALL"}', true);
    `, [org2Id, user2Id]);
  }

  const token1 = signSessionToken({ userId: user1Id, organizationId: org1Id, role: 'ORG_ADMIN' });
  const token2 = signSessionToken({ userId: user2Id, organizationId: org2Id, role: 'ORG_ADMIN' });

  // 2. Setup Agent, Campaign, and Lead for Org 1
  const agentRes = await client.query(`
    INSERT INTO public.agents (
      organization_id, name, agent_type, is_active, sync_status, primary_language, bolna_agent_id
    ) VALUES ($1, 'Aarav Real Estate Qualifier', 'sales', true, 'SYNCED', 'hi-IN', 'bolna_test_agent_aarav')
    RETURNING id;
  `, [org1Id]);
  const agent1Id = agentRes.rows[0].id;

  const campRes = await client.query(`
    INSERT INTO public.campaigns (
      organization_id, name, agent_id, status, schedule_type, concurrency_limit
    ) VALUES ($1, 'Gurgaon Luxury Villas 2026', $2, 'COMPLETED', 'IMMEDIATE', 3)
    RETURNING id;
  `, [org1Id, agent1Id]);
  const camp1Id = campRes.rows[0].id;

  const leadRes = await client.query(`
    INSERT INTO public.leads (
      organization_id, full_name, phone_e164, status, qualification_status
    ) VALUES ($1, 'Vikramaditya Sharma', '+919876500001', 'QUALIFIED', 'HOT')
    RETURNING id;
  `, [org1Id]);
  const lead1Id = leadRes.rows[0].id;

  // Clean previous test call records
  await client.query(`DELETE FROM public.call_records WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);

  // Insert Call A: Fully Completed Rich Interaction for Org 1
  const callARes = await client.query(`
    INSERT INTO public.call_records (
      organization_id, agent_id, campaign_id, lead_id, bolna_execution_id,
      direction, call_type, status, sync_status, recipient_phone, caller_phone,
      start_time, end_time, duration_seconds, billable_seconds, billable_amount_inr,
      recording_url, transcript_text, transcript_json, summary,
      sentiment, intent, qualification_status, termination_reason,
      extraction_data, provider_metadata
    ) VALUES (
      $1, $2, $3, $4, 'bolna_exec_test_completed_101',
      'OUTBOUND', 'CAMPAIGN', 'COMPLETED', 'COMPLETED', '+919876500001', '+91-INDIACALLING',
      NOW() - INTERVAL '1 hour', NOW() - INTERVAL '57 minutes', 125, 180, 10.50,
      'https://recordings.indiacalling.ai/audio/exec_101.wav',
      'assistant: Namaste Vikramaditya ji, main Aarav baat kar raha hoon India Calling se.\nuser: Haan boliye, mujhe Gurgaon mein 3BHK villa chahiye.\nassistant: Zaroor sir, aapka budget aur preferred possession timeline kya hai?\nuser: Budget lagbhag 1.5 Cr hai aur mujhe next month visit karna hai.\nassistant: Bahut badiya sir, humara executive aapse Sunday ko 4 baje milne aayega.',
      $5,
      'Customer Vikramaditya is interested in a 3BHK villa in Gurgaon with a budget of ₹1.5 Cr. Scheduled on-site inspection for Sunday 4 PM.',
      'positive', 'SCHEDULE_APPOINTMENT', 'HOT', 'normal_clearing',
      $6,
      $7
    ) RETURNING id;
  `, [
    org1Id,
    agent1Id,
    camp1Id,
    lead1Id,
    JSON.stringify([
      { role: 'assistant', content: 'Namaste Vikramaditya ji, main Aarav baat kar raha hoon India Calling se.', time: '00:02' },
      { role: 'user', content: 'Haan boliye, mujhe Gurgaon mein 3BHK villa chahiye.', time: '00:15' },
      { role: 'assistant', content: 'Zaroor sir, aapka budget aur preferred possession timeline kya hai?', time: '00:32' },
      { role: 'user', content: 'Budget lagbhag 1.5 Cr hai aur mujhe next month visit karna hai.', time: '00:54' },
      { role: 'assistant', content: 'Bahut badiya sir, humara executive aapse Sunday ko 4 baje milne aayega.', time: '01:45' }
    ]),
    JSON.stringify({
      budget: '1.5 Cr',
      location: 'Gurgaon Sector 65',
      property_type: '3BHK Villa',
      appointment_time: 'Sunday 4:00 PM',
      decision_maker: true
    }),
    JSON.stringify({
      provider: 'Bolna Voice Cloud',
      carrier: 'Tata Telephony Enterprise',
      telephony_data: { hangup_reason: 'Normal Clearing', hangup_by: 'caller' },
      secret_api_key_should_be_stripped: 'SECRET_TOKEN_XYZ_123',
      raw_carrier_auth_header: 'Bearer CARRIER_SENSITIVE_AUTH'
    })
  ]);
  const callAId = callARes.rows[0].id;

  // Insert Call B: Pending Post-Processing Call for Org 1
  const callBRes = await client.query(`
    INSERT INTO public.call_records (
      organization_id, agent_id, campaign_id, bolna_execution_id,
      direction, call_type, status, sync_status, recipient_phone, caller_phone,
      start_time, duration_seconds, billable_seconds, billable_amount_inr,
      qualification_status
    ) VALUES (
      $1, $2, $3, 'bolna_exec_test_pending_202',
      'OUTBOUND', 'CAMPAIGN', 'INITIATED', 'PENDING', '+919876500002', '+91-INDIACALLING',
      NOW() - INTERVAL '10 minutes', 0, 0, 0,
      'UNKNOWN'
    ) RETURNING id;
  `, [org1Id, agent1Id, camp1Id]);
  const callBId = callBRes.rows[0].id;

  // Insert Call C: Failed Call for Org 1
  const callCRes = await client.query(`
    INSERT INTO public.call_records (
      organization_id, agent_id, campaign_id, bolna_execution_id,
      direction, call_type, status, sync_status, recipient_phone, caller_phone,
      start_time, duration_seconds, billable_seconds, billable_amount_inr,
      qualification_status, termination_reason, provider_metadata
    ) VALUES (
      $1, $2, $3, 'bolna_exec_test_failed_303',
      'OUTBOUND', 'CAMPAIGN', 'FAILED', 'COMPLETED', '+919876500003', '+91-INDIACALLING',
      NOW() - INTERVAL '30 minutes', 0, 0, 0,
      'COLD', 'Carrier circuit congestion (SIP 503)',
      $4
    ) RETURNING id;
  `, [
    org1Id, agent1Id, camp1Id,
    JSON.stringify({
      provider: 'Bolna Voice Cloud',
      carrier: 'Airtel Telephony',
      telephony_data: { hangup_reason: 'SIP 503 Service Unavailable' },
      internal_debug_token: 'DO_NOT_EXPOSE'
    })
  ]);
  const callCId = callCRes.rows[0].id;

  // Insert Call D: Secondary Organization Call (Org 2)
  const callDRes = await client.query(`
    INSERT INTO public.call_records (
      organization_id, direction, call_type, status, sync_status, recipient_phone, caller_phone,
      start_time, duration_seconds, billable_seconds, billable_amount_inr,
      qualification_status
    ) VALUES (
      $1, 'OUTBOUND', 'DIRECT', 'COMPLETED', 'COMPLETED', '+919999900009', '+91-INDIACALLING',
      NOW() - INTERVAL '2 hours', 60, 60, 3.50,
      'WARM'
    ) RETURNING id;
  `, [org2Id]);
  const callDId = callDRes.rows[0].id;

  // Helper to create authed NextRequest
  function createAuthedRequest(url, token, options = {}) {
    return new NextRequest(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    });
  }

  // -------------------------------------------------------------------------
  // TEST 1: Organization-Scoped Call History Listing & Search
  // -------------------------------------------------------------------------
  await t.test('1. Organization-Scoped Call History Listing & Multi-Attribute Search', async () => {
    // Basic Org 1 call list
    const req1 = createAuthedRequest('http://localhost:3000/api/calls', token1);
    const res1 = await listCallsHandler(req1);
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.success, true);
    assert.equal(data1.calls.length, 3, 'Org 1 must see exactly 3 calls');
    const callIds = data1.calls.map(c => c.id);
    assert.ok(callIds.includes(callAId));
    assert.ok(callIds.includes(callBId));
    assert.ok(callIds.includes(callCId));
    assert.ok(!callIds.includes(callDId), 'Org 1 must NEVER see Org 2 call records');

    // Search by Phone (+919876500001)
    const reqSearchPhone = createAuthedRequest('http://localhost:3000/api/calls?search=9876500001', token1);
    const resSearchPhone = await listCallsHandler(reqSearchPhone);
    const dataSearchPhone = await resSearchPhone.json();
    assert.equal(dataSearchPhone.calls.length, 1);
    assert.equal(dataSearchPhone.calls[0].id, callAId);

    // Search by Lead Name (Vikramaditya)
    const reqSearchLead = createAuthedRequest('http://localhost:3000/api/calls?search=Vikramaditya', token1);
    const resSearchLead = await listCallsHandler(reqSearchLead);
    const dataSearchLead = await resSearchLead.json();
    assert.equal(dataSearchLead.calls.length, 1);
    assert.equal(dataSearchLead.calls[0].id, callAId);

    // Search by Campaign Name (Gurgaon)
    const reqSearchCamp = createAuthedRequest('http://localhost:3000/api/calls?search=Gurgaon', token1);
    const resSearchCamp = await listCallsHandler(reqSearchCamp);
    const dataSearchCamp = await resSearchCamp.json();
    assert.equal(dataSearchCamp.calls.length, 3, 'All 3 calls linked to Gurgaon campaign');
  });

  // -------------------------------------------------------------------------
  // TEST 2: Filter by Status, Date Range, Agent, and Campaign
  // -------------------------------------------------------------------------
  await t.test('2. Filter by Status, Date Range, Agent, Campaign & SyncStatus', async () => {
    // Filter by Status: COMPLETED
    const reqCompleted = createAuthedRequest('http://localhost:3000/api/calls?status=COMPLETED', token1);
    const resCompleted = await listCallsHandler(reqCompleted);
    const dataCompleted = await resCompleted.json();
    assert.equal(dataCompleted.calls.length, 1);
    assert.equal(dataCompleted.calls[0].id, callAId);

    // Filter by Status: FAILED
    const reqFailed = createAuthedRequest('http://localhost:3000/api/calls?status=FAILED', token1);
    const resFailed = await listCallsHandler(reqFailed);
    const dataFailed = await resFailed.json();
    assert.equal(dataFailed.calls.length, 1);
    assert.equal(dataFailed.calls[0].id, callCId);

    // Filter by SyncStatus: PENDING
    const reqPendingSync = createAuthedRequest('http://localhost:3000/api/calls?syncStatus=PENDING', token1);
    const resPendingSync = await listCallsHandler(reqPendingSync);
    const dataPendingSync = await resPendingSync.json();
    assert.equal(dataPendingSync.calls.length, 1);
    assert.equal(dataPendingSync.calls[0].id, callBId);

    // Filter by Qualification: HOT
    const reqHot = createAuthedRequest('http://localhost:3000/api/calls?qualification=HOT', token1);
    const resHot = await listCallsHandler(reqHot);
    const dataHot = await resHot.json();
    assert.equal(dataHot.calls.length, 1);
    assert.equal(dataHot.calls[0].id, callAId);

    // Filter by Agent
    const reqAgent = createAuthedRequest(`http://localhost:3000/api/calls?agentId=${agent1Id}`, token1);
    const resAgent = await listCallsHandler(reqAgent);
    const dataAgent = await resAgent.json();
    assert.equal(dataAgent.calls.length, 3);

    // Filter by Campaign
    const reqCamp = createAuthedRequest(`http://localhost:3000/api/calls?campaignId=${camp1Id}`, token1);
    const resCamp = await listCallsHandler(reqCamp);
    const dataCamp = await resCamp.json();
    assert.equal(dataCamp.calls.length, 3);

    // Filter by Date Range (Calls occurred today)
    const todayStr = new Date().toISOString().split('T')[0];
    const reqDate = createAuthedRequest(`http://localhost:3000/api/calls?startDate=${todayStr}`, token1);
    const resDate = await listCallsHandler(reqDate);
    const dataDate = await resDate.json();
    assert.equal(dataDate.calls.length, 3);
  });

  // -------------------------------------------------------------------------
  // TEST 3: Connected Duration vs Billable Duration & Separation
  // -------------------------------------------------------------------------
  await t.test('3. Connected vs Billable Duration & Statutory Rate Separation', async () => {
    const req = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}`, token1);
    const res = await getCallDetailHandler(req, { params: Promise.resolve({ id: callAId }) });
    assert.equal(res.status, 200);
    const data = await res.json();
    const call = data.call;

    // Connected duration = 125 seconds
    assert.equal(call.durationSeconds, 125, 'Connected duration represents physical audio connection');
    // Billable duration = 180 seconds (3 ceiling-rounded minutes)
    assert.equal(call.billableSeconds, 180, 'Billable duration reflects commercial minute blocks');
    // Billable amount = 10.50 INR (3 * 3.50)
    assert.equal(call.billableAmountInr, 10.5, 'Telephony charge calculated at ₹3.50/min');
    // Both metrics must be non-null and independent
    assert.ok(call.durationSeconds !== call.billableSeconds);
  });

  // -------------------------------------------------------------------------
  // TEST 4: Authenticated Recording Retrieval & Cross-Tenant Defense
  // -------------------------------------------------------------------------
  await t.test('4. Authenticated Recording Retrieval & Streaming Access Defense', async () => {
    // 4a. Authenticated metadata access for Org 1
    const reqMeta = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}/recording`, token1);
    const resMeta = await getRecordingHandler(reqMeta, { params: Promise.resolve({ id: callAId }) });
    assert.equal(resMeta.status, 200);
    const dataMeta = await resMeta.json();
    assert.equal(dataMeta.success, true);
    assert.equal(dataMeta.recordingUrl, 'https://recordings.indiacalling.ai/audio/exec_101.wav');
    assert.equal(dataMeta.callId, callAId);

    // 4b. Authenticated streaming redirect for Org 1
    const reqStream = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}/recording?mode=stream`, token1);
    const resStream = await getRecordingHandler(reqStream, { params: Promise.resolve({ id: callAId }) });
    assert.equal(resStream.status, 307, 'Must return redirect to protected recording stream');
    assert.equal(resStream.headers.get('Location'), 'https://recordings.indiacalling.ai/audio/exec_101.wav');

    // 4c. Cross-Tenant Recording Access (Org 2 attempting to access Org 1 Call A recording)
    const reqCross = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}/recording`, token2);
    const resCross = await getRecordingHandler(reqCross, { params: Promise.resolve({ id: callAId }) });
    assert.equal(resCross.status, 404, 'Must return 404 unauthorized across tenant boundary');
  });

  // -------------------------------------------------------------------------
  // TEST 5: Transcript Parsing and Conversation Turn Structure
  // -------------------------------------------------------------------------
  await t.test('5. Transcript Parsing & Turn Structure Presentation', async () => {
    const req = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}`, token1);
    const res = await getCallDetailHandler(req, { params: Promise.resolve({ id: callAId }) });
    const { call } = await res.json();

    assert.ok(Array.isArray(call.transcriptTurns), 'transcriptTurns must be parsed array');
    assert.equal(call.transcriptTurns.length, 5, 'Must contain all 5 conversation turns');
    
    // Check turn 0: assistant greeting
    assert.equal(call.transcriptTurns[0].role, 'assistant');
    assert.ok(call.transcriptTurns[0].content.includes('Namaste Vikramaditya'));
    assert.equal(call.transcriptTurns[0].time, '00:02');

    // Check turn 1: customer demand
    assert.equal(call.transcriptTurns[1].role, 'user');
    assert.ok(call.transcriptTurns[1].content.includes('3BHK villa'));
    assert.equal(call.transcriptTurns[1].time, '00:15');

    // Check raw text preservation
    assert.ok(call.transcriptText.includes('main Aarav baat kar raha hoon'));
  });

  // -------------------------------------------------------------------------
  // TEST 6: AI-Generated Summary, Sentiment, Intent & Extractions
  // -------------------------------------------------------------------------
  await t.test('6. AI-Generated Summary, Verified Sentiment, Intent & Structured Extraction', async () => {
    const req = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}`, token1);
    const res = await getCallDetailHandler(req, { params: Promise.resolve({ id: callAId }) });
    const { call } = await res.json();

    // Summary validation (verbatim preservation, never fabricated)
    assert.ok(call.summary.includes('Vikramaditya is interested in a 3BHK villa'));
    
    // Sentiment and intent validation
    assert.equal(call.sentiment, 'positive');
    assert.equal(call.intent, 'SCHEDULE_APPOINTMENT');
    assert.equal(call.qualificationStatus, 'HOT');

    // Extraction structured payload
    assert.equal(call.extractionData.budget, '1.5 Cr');
    assert.equal(call.extractionData.location, 'Gurgaon Sector 65');
    assert.equal(call.extractionData.appointment_time, 'Sunday 4:00 PM');
    assert.equal(call.extractionData.decision_maker, true);
  });

  // -------------------------------------------------------------------------
  // TEST 7: Safe Provider Diagnostics & Credential Sanitization
  // -------------------------------------------------------------------------
  await t.test('7. Safe Provider Failure Diagnostics & Credential Sanitization', async () => {
    // Check Call A (completed)
    const reqA = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}`, token1);
    const resA = await getCallDetailHandler(reqA, { params: Promise.resolve({ id: callAId }) });
    const { call: callA } = await resA.json();

    assert.equal(callA.providerMetadata.carrier, 'Tata Telephony Enterprise');
    assert.equal(callA.providerMetadata.provider, 'Bolna Voice Cloud');
    assert.equal(callA.providerMetadata.hangup_by, 'caller');
    assert.equal(callA.providerMetadata.hangup_reason, 'Normal Clearing');

    // Sensitive keys must NEVER leak in providerMetadata
    assert.equal(callA.providerMetadata.secret_api_key_should_be_stripped, undefined);
    assert.equal(callA.providerMetadata.raw_carrier_auth_header, undefined);

    // Check Call C (failed call)
    const reqC = createAuthedRequest(`http://localhost:3000/api/calls/${callCId}`, token1);
    const resC = await getCallDetailHandler(reqC, { params: Promise.resolve({ id: callCId }) });
    const { call: callC } = await resC.json();

    assert.equal(callC.status, 'FAILED');
    assert.equal(callC.terminationReason, 'Carrier circuit congestion (SIP 503)');
    assert.ok(callC.providerMetadata.failure_reason.includes('SIP 503'));
    assert.equal(callC.providerMetadata.internal_debug_token, undefined);
  });

  // -------------------------------------------------------------------------
  // TEST 8: Manual Synchronization & Accurate Sync Status Presentation
  // -------------------------------------------------------------------------
  await t.test('8. Manual Synchronization Endpoint & State Transitions', async () => {
    // 8a. Verify initial pending status of Call B
    const reqBefore = createAuthedRequest(`http://localhost:3000/api/calls/${callBId}`, token1);
    const resBefore = await getCallDetailHandler(reqBefore, { params: Promise.resolve({ id: callBId }) });
    const dataBefore = await resBefore.json();
    assert.equal(dataBefore.call.syncStatus, 'PENDING');

    // 8b. Simulate incoming synchronization execution via callSyncService
    const syncRes = await callSyncService.syncExecution(
      'bolna_exec_test_pending_202',
      {
        status: 'completed',
        conversation_duration: 75,
        audio_url: 'https://recordings.indiacalling.ai/audio/exec_202.wav',
        transcript: 'assistant: Namaste, kya aap deal finalize karna chahenge?\nuser: Haan bilkul.',
        extracted_data: { lead_intent: 'BUY_NOW' },
        telephony_data: { duration: 75, hangup_reason: 'Normal hangup' },
      },
      { organizationId: org1Id, requestedByUserId: user1Id }
    );

    assert.equal(syncRes.success, true);
    assert.equal(syncRes.syncStatus, 'COMPLETED');
    assert.equal(syncRes.durationSeconds, 75);

    // 8c. Verify database has been updated with accurate sync_status = COMPLETED
    const reqAfter = createAuthedRequest(`http://localhost:3000/api/calls/${callBId}`, token1);
    const resAfter = await getCallDetailHandler(reqAfter, { params: Promise.resolve({ id: callBId }) });
    const dataAfter = await resAfter.json();
    assert.equal(dataAfter.call.syncStatus, 'COMPLETED');
    assert.equal(dataAfter.call.durationSeconds, 75);
    assert.equal(dataAfter.call.hasRecording, true);
    assert.ok(dataAfter.call.transcriptText.includes('deal finalize karna'));
  });

  // -------------------------------------------------------------------------
  // TEST 9: Strict Multi-Tenant Isolation Enforcement
  // -------------------------------------------------------------------------
  await t.test('9. Strict Multi-Tenant Boundary Isolation Across All Endpoints', async () => {
    // 9a. Org 2 user attempts to fetch Call A details -> MUST return 404
    const reqDetailCross = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}`, token2);
    const resDetailCross = await getCallDetailHandler(reqDetailCross, { params: Promise.resolve({ id: callAId }) });
    assert.equal(resDetailCross.status, 404, 'Must return 404 for cross-tenant call detail request');

    // 9b. Org 2 user attempts to sync Call A -> MUST return 404
    const reqSyncCross = createAuthedRequest(`http://localhost:3000/api/calls/${callAId}/sync`, token2, { method: 'POST' });
    const resSyncCross = await syncCallHandler(reqSyncCross, { params: Promise.resolve({ id: callAId }) });
    assert.equal(resSyncCross.status, 404, 'Must return 404 for cross-tenant manual sync request');

    // 9c. Org 1 user attempts to fetch Org 2 Call D details -> MUST return 404
    const reqDetailD = createAuthedRequest(`http://localhost:3000/api/calls/${callDId}`, token1);
    const resDetailD = await getCallDetailHandler(reqDetailD, { params: Promise.resolve({ id: callDId }) });
    assert.equal(resDetailD.status, 404, 'Must return 404 for foreign call detail request');

    // 9d. callSyncService directly rejects cross-tenant sync request
    const illegalSync = await callSyncService.syncExecution(
      'bolna_exec_test_completed_101',
      undefined,
      { organizationId: org2Id } // Org 2 attempting to sync Org 1's call
    );
    assert.equal(illegalSync.success, false);
    assert.equal(illegalSync.status, 'FORBIDDEN');
    assert.ok(illegalSync.error.includes('Cross-tenant'));
  });

  // Cleanup test data
  await client.query(`DELETE FROM public.call_records WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.leads WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.campaigns WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.agents WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);

  await client.end();
  process.exit(0);
});
