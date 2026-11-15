import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

process.env.ALLOW_DEV_TEST_CALLS = 'true';

test('Phase 8 Verification: Client Integrations & CRM Webhooks', async (t) => {
  const client = new Client({ connectionString });
  await client.connect();

  const { signSessionToken } = await import('../src/lib/auth/session.ts');
  const { crmWebhookService } = await import('../src/lib/services/crmWebhookService.ts');
  const { GET: getConfigHandler, POST: saveConfigHandler, PATCH: toggleConfigHandler } = await import('../src/app/api/settings/integrations/crm/route.ts');
  const { POST: testWebhookHandler } = await import('../src/app/api/settings/integrations/crm/test/route.ts');
  const { GET: listDeliveriesHandler } = await import('../src/app/api/settings/integrations/crm/deliveries/route.ts');
  const { POST: retryDeliveryHandler } = await import('../src/app/api/settings/integrations/crm/deliveries/[id]/retry/route.ts');

  const { leadService } = await import('../src/lib/services/leadService.ts');
  const { appointmentService } = await import('../src/lib/services/appointmentService.ts');

  // 1. Setup two distinct organizations & admin users for multi-tenant isolation testing
  const orgsRes = await client.query(`SELECT id, name FROM public.organizations ORDER BY created_at ASC LIMIT 2;`);
  assert.ok(orgsRes.rows.length >= 1, 'Must have at least one organization in DB');
  const org1Id = orgsRes.rows[0].id;
  const org2Id = orgsRes.rows[1]?.id || 'org_test_secondary_isolation';

  if (!orgsRes.rows[1]) {
    await client.query(`
      INSERT INTO public.organizations (id, name, slug, industry, display_name, is_active)
      VALUES ($1, 'Secondary Webhook Org', 'secondary-org-wh', 'REAL_ESTATE', 'Secondary WH Org', true)
      ON CONFLICT (id) DO NOTHING;
    `, [org2Id]);
  }

  // Get or create users for both orgs
  let user1Res = await client.query(`
    SELECT u.id FROM public.users u
    JOIN public.organization_members om ON u.id = om.user_id
    WHERE om.organization_id = $1 AND u.is_active = true AND om.is_active = true
    LIMIT 1;
  `, [org1Id]);
  
  let user1Id = user1Res.rows[0]?.id;
  if (!user1Id) {
    const u = await client.query(`
      INSERT INTO public.users (email, full_name, is_active)
      VALUES ('user1_wh@example.com', 'Webhook Admin 1', true)
      RETURNING id;
    `);
    user1Id = u.rows[0].id;
    await client.query(`
      INSERT INTO public.organization_members (organization_id, user_id, role, permissions, is_active)
      VALUES ($1, $2, 'ORG_ADMIN', '{"ALL"}', true);
    `, [org1Id, user1Id]);
  }

  let user2Res = await client.query(`
    SELECT u.id FROM public.users u
    JOIN public.organization_members om ON u.id = om.user_id
    WHERE om.organization_id = $1 AND u.is_active = true AND om.is_active = true
    LIMIT 1;
  `, [org2Id]);

  let user2Id = user2Res.rows[0]?.id;
  if (!user2Id) {
    const u = await client.query(`
      INSERT INTO public.users (email, full_name, is_active)
      VALUES ('user2_wh@example.com', 'Webhook Admin 2', true)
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

  // Clean previous webhook configs & deliveries for clean test run
  await client.query(`DELETE FROM public.crm_webhook_deliveries WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.crm_webhook_configs WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);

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

  let savedRawSecret = '';

  // -------------------------------------------------------------------------
  // TEST 1: Customer CRM Webhook Configuration & Secret Encryption
  // -------------------------------------------------------------------------
  await t.test('1. Customer CRM Webhook Configuration & Secret Encryption (Never Re-Exposed)', async () => {
    const req = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm', token1, {
      method: 'POST',
      body: JSON.stringify({
        url: 'https://webhook.example.com/crm/leads',
        name: 'HubSpot Production Integration',
        events: ['lead.created', 'call.completed', 'appointment.created', 'test.ping'],
        isActive: true,
        rateLimitPerMinute: 60,
      }),
    });

    const res = await saveConfigHandler(req);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.config.url, 'https://webhook.example.com/crm/leads');
    assert.ok(data.config.rawSecret, 'Raw secret must be returned ONLY on initial save/rotation');
    assert.ok(data.config.rawSecret.startsWith('whsec_'));
    savedRawSecret = data.config.rawSecret;

    // Check PostgreSQL stored secret: must NOT be stored in plaintext
    const dbRes = await client.query(
      `SELECT secret_encrypted, secret_prefix FROM public.crm_webhook_configs WHERE organization_id = $1`,
      [org1Id]
    );
    assert.equal(dbRes.rowCount, 1);
    const dbRow = dbRes.rows[0];
    assert.notEqual(dbRow.secret_encrypted, savedRawSecret, 'Stored secret must be encrypted');
    assert.ok(dbRow.secret_encrypted.includes(':'), 'Encrypted format must be iv:tag:ciphertext');

    // Subsequent GET: raw secret must NEVER be exposed
    const reqGet = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm', token1);
    const resGet = await getConfigHandler(reqGet);
    assert.equal(resGet.status, 200);
    const dataGet = await resGet.json();
    assert.equal(dataGet.config.rawSecret, undefined, 'Raw secret must never be exposed in GET responses');
    assert.ok(dataGet.config.secretPrefix.includes('••••'), 'Secret prefix must be masked');
  });

  // -------------------------------------------------------------------------
  // TEST 2: SSRF Protection Defense (Blocking Localhost, Metadata & Private IPs)
  // -------------------------------------------------------------------------
  await t.test('2. SSRF Protection Defense (Blocking Loopback, Private IPs & Metadata)', async () => {
    // 2a. Loopback IP rejection
    const reqLoopback = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm', token1, {
      method: 'POST',
      body: JSON.stringify({ url: 'http://127.0.0.1:8000/hook' }),
    });
    const resLoopback = await saveConfigHandler(reqLoopback);
    assert.equal(resLoopback.status, 422);
    const dataLoopback = await resLoopback.json();
    assert.ok(dataLoopback.error.includes('SSRF') || dataLoopback.error.includes('prohibited'));

    // 2b. Private RFC1918 IP rejection (192.168.1.1)
    const reqPrivate = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm', token1, {
      method: 'POST',
      body: JSON.stringify({ url: 'https://192.168.1.1/hook' }),
    });
    const resPrivate = await saveConfigHandler(reqPrivate);
    assert.equal(resPrivate.status, 422);

    // 2c. Cloud Metadata IP rejection (169.254.169.254)
    const reqMetadata = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm', token1, {
      method: 'POST',
      body: JSON.stringify({ url: 'http://169.254.169.254/latest/meta-data' }),
    });
    const resMetadata = await saveConfigHandler(reqMetadata);
    assert.equal(resMetadata.status, 422);
  });

  // -------------------------------------------------------------------------
  // TEST 3: HMAC-SHA256 Payload Signing & Header Verification
  // -------------------------------------------------------------------------
  let testDeliveryId = '';
  await t.test('3. HMAC-SHA256 Payload Signing & Verification', async () => {
    const reqTest = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm/test', token1, {
      method: 'POST',
    });
    const resTest = await testWebhookHandler(reqTest);
    assert.equal(resTest.status, 200);
    const dataTest = await resTest.json();
    assert.equal(dataTest.success, true);
    assert.ok(dataTest.delivery.id);
    testDeliveryId = dataTest.delivery.id;

    const delivery = dataTest.delivery;
    assert.equal(delivery.eventType, 'test.ping');
    assert.equal(delivery.status, 'DELIVERED');

    // Verify HMAC signature header: x-indiacalling-signature
    const headers = delivery.requestHeaders;
    assert.ok(headers['x-indiacalling-signature'], 'Signature header must exist');
    assert.ok(headers['x-indiacalling-event-id'], 'Event ID header must exist');
    assert.ok(headers['x-indiacalling-timestamp'], 'Timestamp header must exist');

    // Parse header: t={timestamp},v1={hash}
    const sigHeader = headers['x-indiacalling-signature'];
    const match = sigHeader.match(/t=(\d+),v1=([a-f0-9]+)/);
    assert.ok(match, 'Signature header format must match t={timestamp},v1={hash}');

    // Verify HMAC signature using canonical helper
    const isValid = crmWebhookService.verifySignature(delivery.requestPayload, sigHeader, savedRawSecret);
    assert.equal(isValid, true, 'HMAC signature must verify mathematically against raw secret');
  });

  // -------------------------------------------------------------------------
  // TEST 4: Real Event Triggers (lead.created, appointment.created)
  // -------------------------------------------------------------------------
  await t.test('4. Real Event Dispatches (lead.created & appointment.created)', async () => {
    // 4a. Trigger lead.created via leadService
    const lead = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'Aakash Ambani',
      phone: '+919876599999',
      email: 'aakash@example.com',
      source: 'MANUAL',
    });

    // Allow async dispatch promise to complete
    await new Promise((r) => setTimeout(r, 100));

    // Verify delivery logged for lead.created
    const leadDelRes = await client.query(
      `SELECT * FROM public.crm_webhook_deliveries 
       WHERE organization_id = $1 AND event_type = 'lead.created'
       ORDER BY created_at DESC LIMIT 1`,
      [org1Id]
    );
    assert.equal(leadDelRes.rowCount, 1, 'lead.created webhook must be dispatched');
    const leadDel = leadDelRes.rows[0];
    assert.equal(leadDel.request_payload.data.fullName, 'Aakash Ambani');

    // 4b. Trigger appointment.created via appointmentService
    const appt = await appointmentService.createAppointment({
      organizationId: org1Id,
      title: 'Real Estate Investment Discussion',
      startTime: '2026-11-25T05:30:00.000Z',
      attendeeName: 'Aakash Ambani',
      attendeePhone: '+919876599999',
      leadId: lead.id,
      status: 'CONFIRMED',
    });

    await new Promise((r) => setTimeout(r, 100));

    // Verify delivery logged for appointment.created
    const apptDelRes = await client.query(
      `SELECT * FROM public.crm_webhook_deliveries 
       WHERE organization_id = $1 AND event_type = 'appointment.created'
       ORDER BY created_at DESC LIMIT 1`,
      [org1Id]
    );
    assert.equal(apptDelRes.rowCount, 1, 'appointment.created webhook must be dispatched');
    const apptDel = apptDelRes.rows[0];
    assert.equal(apptDel.request_payload.data.title, 'Real Estate Investment Discussion');
    assert.equal(apptDel.request_payload.data.leadId, lead.id);
  });

  // -------------------------------------------------------------------------
  // TEST 5: Delivery History & Safe Response Logging
  // -------------------------------------------------------------------------
  await t.test('5. Delivery History & Safe Response Logging', async () => {
    const req = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm/deliveries', token1);
    const res = await listDeliveriesHandler(req);
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.success, true);
    assert.ok(data.total >= 3, 'Must contain test.ping, lead.created, and appointment.created deliveries');
    
    // Validate delivery format
    const item = data.deliveries[0];
    assert.ok(item.eventId);
    assert.ok(item.eventType);
    assert.ok(item.destinationUrl);
    assert.ok(item.status);
    assert.equal(item.responseStatus, 200);

    // Filter by eventType
    const reqFilter = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm/deliveries?eventType=test.ping', token1);
    const resFilter = await listDeliveriesHandler(reqFilter);
    const dataFilter = await resFilter.json();
    assert.ok(dataFilter.deliveries.length >= 1);
    assert.equal(dataFilter.deliveries[0].eventType, 'test.ping');
  });

  // -------------------------------------------------------------------------
  // TEST 6: Exponential Backoff & Failed Delivery Retry
  // -------------------------------------------------------------------------
  await t.test('6. Exponential Backoff & Failed Delivery Retry', async () => {
    // 6a. Insert a simulated failed delivery attempt
    const cfg = await client.query(`SELECT id FROM public.crm_webhook_configs WHERE organization_id = $1`, [org1Id]);
    const configId = cfg.rows[0].id;
    const failRes = await client.query(
      `INSERT INTO public.crm_webhook_deliveries (
         organization_id, config_id, event_type, event_id,
         destination_url, request_headers, request_payload,
         response_status, duration_ms, status, attempt_number,
         max_attempts, next_retry_at, error_message
       ) VALUES (
         $1, $2,
         'lead.created', 'evt_simulated_fail_001',
         'https://webhook.example.com/crm/leads',
         '{}'::jsonb, '{"event":"lead.created","data":{"test":true}}'::jsonb,
         500, 150, 'PENDING_RETRY', 1, 3, NOW() + INTERVAL '1 minute', 'HTTP error 500: Internal Server Error'
       ) RETURNING id`,
      [org1Id, configId]
    );
    const failedDeliveryId = failRes.rows[0].id;

    // 6b. Retry delivery
    const reqRetry = createAuthedRequest(`http://localhost:3000/api/settings/integrations/crm/deliveries/${failedDeliveryId}/retry`, token1, {
      method: 'POST',
    });
    const resRetry = await retryDeliveryHandler(reqRetry, { params: Promise.resolve({ id: failedDeliveryId }) });
    assert.equal(resRetry.status, 200);
    const dataRetry = await resRetry.json();
    assert.equal(dataRetry.success, true);
    assert.equal(dataRetry.delivery.attemptNumber, 2, 'Attempt number must increment');

    // 6c. Verify maximum attempt enforcement
    // Set attempt_number to 3 (max_attempts = 3)
    await client.query(`UPDATE public.crm_webhook_deliveries SET attempt_number = 3, status = 'FAILED' WHERE id = $1`, [failedDeliveryId]);
    const reqMaxRetry = createAuthedRequest(`http://localhost:3000/api/settings/integrations/crm/deliveries/${failedDeliveryId}/retry`, token1, {
      method: 'POST',
    });
    const resMaxRetry = await retryDeliveryHandler(reqMaxRetry, { params: Promise.resolve({ id: failedDeliveryId }) });
    assert.equal(resMaxRetry.status, 400);
    const dataMaxRetry = await resMaxRetry.json();
    assert.ok(dataMaxRetry.error.includes('Maximum retry attempts'));
  });

  // -------------------------------------------------------------------------
  // TEST 7: Enable / Disable Integration Toggle
  // -------------------------------------------------------------------------
  await t.test('7. Enable / Disable Integration Toggle and Dispatch Suppression', async () => {
    // 7a. Disable integration
    const reqDisable = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm', token1, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: false }),
    });
    const resDisable = await toggleConfigHandler(reqDisable);
    assert.equal(resDisable.status, 200);
    const dataDisable = await resDisable.json();
    assert.equal(dataDisable.config.isActive, false);

    // 7b. Dispatching when disabled must be suppressed
    const dispatchDisabled = await crmWebhookService.dispatchEvent({
      organizationId: org1Id,
      eventType: 'lead.created',
      data: { suppressed: true },
    });
    assert.equal(dispatchDisabled.dispatched, false);
    assert.ok(dispatchDisabled.reason.includes('disabled'));

    // 7c. Re-enable integration
    const reqEnable = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm', token1, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: true }),
    });
    const resEnable = await toggleConfigHandler(reqEnable);
    assert.equal(resEnable.status, 200);
    const dataEnable = await resEnable.json();
    assert.equal(dataEnable.config.isActive, true);
  });

  // -------------------------------------------------------------------------
  // TEST 8: Delivery Rate Limiting
  // -------------------------------------------------------------------------
  await t.test('8. Rate Limiting Enforcement', async () => {
    // Set rate limit to 2 per minute for testing
    await client.query(`UPDATE public.crm_webhook_configs SET rate_limit_per_minute = 2 WHERE organization_id = $1`, [org1Id]);

    // Insert 2 deliveries in the last 10 seconds
    await client.query(
      `INSERT INTO public.crm_webhook_deliveries (
         organization_id, event_type, event_id, destination_url,
         request_headers, request_payload, status, created_at
       ) VALUES 
       ($1, 'test.ping', 'evt_rate_1', 'https://webhook.example.com', '{}'::jsonb, '{}'::jsonb, 'DELIVERED', NOW()),
       ($1, 'test.ping', 'evt_rate_2', 'https://webhook.example.com', '{}'::jsonb, '{}'::jsonb, 'DELIVERED', NOW())`,
      [org1Id]
    );

    // Next dispatch must be rate limited
    const rateLimitedDispatch = await crmWebhookService.dispatchEvent({
      organizationId: org1Id,
      eventType: 'test.ping',
      data: { rateTest: true },
    });

    assert.equal(rateLimitedDispatch.dispatched, false);
    assert.ok(rateLimitedDispatch.reason.includes('Rate limit exceeded'));

    // Restore standard rate limit
    await client.query(`UPDATE public.crm_webhook_configs SET rate_limit_per_minute = 60 WHERE organization_id = $1`, [org1Id]);
  });

  // -------------------------------------------------------------------------
  // TEST 9: Strict Multi-Tenant Boundary Isolation Across All Endpoints
  // -------------------------------------------------------------------------
  await t.test('9. Strict Multi-Tenant Boundary Isolation Across All Endpoints', async () => {
    // 9a. Org 2 user attempts to fetch Org 1's webhook config -> returns null / Org 2's empty config
    const reqCrossConfig = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm', token2);
    const resCrossConfig = await getConfigHandler(reqCrossConfig);
    assert.equal(resCrossConfig.status, 200);
    const dataCrossConfig = await resCrossConfig.json();
    assert.equal(dataCrossConfig.config, null, 'Org 2 must not see Org 1 webhook configuration');

    // 9b. Org 2 user attempts to list Org 1's deliveries -> returns 0 records
    const reqCrossDeliveries = createAuthedRequest('http://localhost:3000/api/settings/integrations/crm/deliveries', token2);
    const resCrossDeliveries = await listDeliveriesHandler(reqCrossDeliveries);
    assert.equal(resCrossDeliveries.status, 200);
    const dataCrossDeliveries = await resCrossDeliveries.json();
    assert.equal(dataCrossDeliveries.total, 0, 'Org 2 must not see Org 1 deliveries');

    // 9c. Org 2 user attempts to retry Org 1's delivery -> returns 404
    const reqCrossRetry = createAuthedRequest(`http://localhost:3000/api/settings/integrations/crm/deliveries/${testDeliveryId}/retry`, token2, {
      method: 'POST',
    });
    const resCrossRetry = await retryDeliveryHandler(reqCrossRetry, { params: Promise.resolve({ id: testDeliveryId }) });
    assert.equal(resCrossRetry.status, 404, 'Org 2 cannot retry Org 1 delivery');
  });

  // Cleanup test data
  await client.query(`DELETE FROM public.crm_webhook_deliveries WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.crm_webhook_configs WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.appointments WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.leads WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);

  await client.end();
  process.exit(0);
});
