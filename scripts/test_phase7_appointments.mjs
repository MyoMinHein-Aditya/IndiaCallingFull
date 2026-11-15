import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { NextRequest } from 'next/server';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

process.env.ALLOW_DEV_TEST_CALLS = 'true';

test('Phase 7 Verification: Appointments & Business Calendar Management', async (t) => {
  const client = new Client({ connectionString });
  await client.connect();

  const { signSessionToken } = await import('../src/lib/auth/session.ts');
  const { appointmentService } = await import('../src/lib/services/appointmentService.ts');
  const { GET: listAppointmentsHandler, POST: createAppointmentHandler, PATCH: updateAppointmentHandler, DELETE: cancelAppointmentHandler } = await import('../src/app/api/appointments/route.ts');
  const { POST: extractAppointmentHandler } = await import('../src/app/api/appointments/extract/route.ts');
  const { POST: rescheduleHandler } = await import('../src/app/api/appointments/[id]/reschedule/route.ts');
  const { POST: cancelHandler } = await import('../src/app/api/appointments/[id]/cancel/route.ts');
  const { POST: syncGCalHandler } = await import('../src/app/api/appointments/[id]/sync/route.ts');
  const { GET: getSettingsHandler, PUT: updateSettingsHandler } = await import('../src/app/api/appointments/settings/route.ts');

  // 1. Setup two distinct organizations & admin users for isolation testing
  const orgsRes = await client.query(`SELECT id, name FROM public.organizations ORDER BY created_at ASC LIMIT 2;`);
  assert.ok(orgsRes.rows.length >= 1, 'Must have at least one organization in DB');
  const org1Id = orgsRes.rows[0].id;
  const org2Id = orgsRes.rows[1]?.id || 'org_test_secondary_isolation';

  if (!orgsRes.rows[1]) {
    await client.query(`
      INSERT INTO public.organizations (id, name, slug, industry, display_name, is_active)
      VALUES ($1, 'Secondary Calendar Org', 'secondary-org-cal', 'REAL_ESTATE', 'Secondary Cal Org', true)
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
      VALUES ('user1_cal@example.com', 'Calendar Admin 1', true)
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
      VALUES ('user2_cal@example.com', 'Calendar Admin 2', true)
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

  // 2. Setup Agent, Lead, and Call Record for Org 1
  const agentRes = await client.query(`
    INSERT INTO public.agents (
      organization_id, name, agent_type, is_active, sync_status, primary_language, bolna_agent_id
    ) VALUES ($1, 'Kavita Appointment Specialist', 'sales', true, 'SYNCED', 'hi-IN', 'bolna_test_agent_kavita')
    RETURNING id;
  `, [org1Id]);
  const agent1Id = agentRes.rows[0].id;

  const leadRes = await client.query(`
    INSERT INTO public.leads (
      organization_id, full_name, phone_e164, email, status, qualification_status
    ) VALUES ($1, 'Ananya Deshmukh', '+919876511111', 'ananya@example.com', 'NEW', 'WARM')
    RETURNING id;
  `, [org1Id]);
  const lead1Id = leadRes.rows[0].id;

  const callRes = await client.query(`
    INSERT INTO public.call_records (
      organization_id, agent_id, lead_id, bolna_execution_id,
      direction, call_type, status, sync_status, recipient_phone, caller_phone,
      start_time, duration_seconds, billable_seconds, billable_amount_inr,
      qualification_status
    ) VALUES (
      $1, $2, $3, 'bolna_exec_cal_test_001',
      'OUTBOUND', 'DIRECT', 'COMPLETED', 'COMPLETED', '+919876511111', '+91-INDIACALLING',
      NOW() - INTERVAL '15 minutes', 140, 180, 10.50, 'APPOINTMENT_REQUESTED'
    ) RETURNING id;
  `, [org1Id, agent1Id, lead1Id]);
  const call1Id = callRes.rows[0].id;

  // Clean previous test appointments & settings for clean test state
  await client.query(`DELETE FROM public.appointments WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.calendar_settings WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);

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
  // TEST 1: Manual Appointment Creation & Lead/Call Association
  // -------------------------------------------------------------------------
  let appt1Id = '';
  await t.test('1. Manual Appointment Creation, Lead/Call Association & Phone Normalization', async () => {
    // Choose a future business date (e.g. Wednesday 2026-11-18 11:00 AM IST = 05:30 UTC)
    const slotStartUtc = '2026-11-18T05:30:00.000Z'; // 11:00 AM IST
    const slotEndUtc = '2026-11-18T06:00:00.000Z';   // 11:30 AM IST

    const req = createAuthedRequest('http://localhost:3000/api/appointments', token1, {
      method: 'POST',
      body: JSON.stringify({
        title: '3BHK Penthouse Consultation',
        description: 'Client interested in floor plans and pricing structure',
        startTime: slotStartUtc,
        endTime: slotEndUtc,
        durationMinutes: 30,
        attendeeName: 'Ananya Deshmukh',
        attendeePhone: '98765 11111', // Test normalization
        attendeeEmail: 'ananya@example.com',
        leadId: lead1Id,
        callRecordId: call1Id,
        agentId: agent1Id,
        status: 'CONFIRMED',
      }),
    });

    const res = await createAppointmentHandler(req);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.appointment.id);
    appt1Id = data.appointment.id;

    assert.equal(data.appointment.organization_id, org1Id);
    assert.equal(data.appointment.attendee_phone, '+919876511111', 'Phone must be normalized to E.164');
    assert.equal(data.appointment.lead_id, lead1Id);
    assert.equal(data.appointment.call_record_id, call1Id);
    assert.equal(data.appointment.agent_id, agent1Id);
    assert.equal(data.appointment.status, 'CONFIRMED');

    // Verify lead activity logged
    const actRes = await client.query(
      `SELECT * FROM public.lead_activities WHERE lead_id = $1 AND activity_type = 'APPOINTMENT_SCHEDULED'`,
      [lead1Id]
    );
    assert.ok(actRes.rowCount >= 1, 'Activity must be logged in lead_activities');

    // Verify lead qualification updated
    const leadCheck = await client.query(`SELECT qualification_status FROM public.leads WHERE id = $1`, [lead1Id]);
    assert.equal(leadCheck.rows[0].qualification_status, 'APPOINTMENT_REQUESTED');
  });

  // -------------------------------------------------------------------------
  // TEST 2: Autonomous Appointment Creation from Authorized AI Agent Extraction
  // -------------------------------------------------------------------------
  let appt2Id = '';
  await t.test('2. Autonomous Appointment Creation from Authorized AI Agent Extraction', async () => {
    // Agent extracts appointment preference: Friday 2026-11-20 at 15:00 IST (= 09:30 UTC)
    const req = createAuthedRequest('http://localhost:3000/api/appointments/extract', token1, {
      method: 'POST',
      body: JSON.stringify({
        agentId: agent1Id,
        callRecordId: call1Id,
        leadId: lead1Id,
        extractedData: {
          appointment_intent: true,
          preferred_date: '2026-11-20',
          preferred_time: '15:00',
          appointment_type: 'Site Visit',
          notes: 'Customer wants to inspect parking space and clubhouse amenities',
          attendee_name: 'Ananya Deshmukh',
          attendee_phone: '+919876511111',
        },
      }),
    });

    const res = await extractAppointmentHandler(req);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.ok(data.appointment.id);
    appt2Id = data.appointment.id;

    assert.equal(data.appointment.agent_id, agent1Id);
    assert.equal(data.appointment.status, 'CONFIRMED');
    assert.ok(data.appointment.description.includes('Autonomously booked by AI Agent'));
    assert.ok(data.appointment.description.includes('clubhouse amenities'));
  });

  // -------------------------------------------------------------------------
  // TEST 3: Scheduling Conflict Detection & Overlapping Slot Prevention
  // -------------------------------------------------------------------------
  await t.test('3. Scheduling Conflict Detection & Overlapping Slot Prevention', async () => {
    // Appt 1 is booked 2026-11-18 11:00 to 11:30 AM IST (05:30 to 06:00 UTC).
    // Attempt overlapping slot: 11:15 to 11:45 AM IST (05:45 to 06:15 UTC).
    const overlapStartUtc = '2026-11-18T05:45:00.000Z';
    const overlapEndUtc = '2026-11-18T06:15:00.000Z';

    const req = createAuthedRequest('http://localhost:3000/api/appointments', token1, {
      method: 'POST',
      body: JSON.stringify({
        title: 'Conflicting Booking Request',
        startTime: overlapStartUtc,
        endTime: overlapEndUtc,
        attendeeName: 'Pooja Hegde',
        attendeePhone: '+919876522222',
        status: 'CONFIRMED',
      }),
    });

    const res = await createAppointmentHandler(req);
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('Scheduling conflict'), 'Must return descriptive scheduling conflict error');
  });

  // -------------------------------------------------------------------------
  // TEST 4: Duplicate Booking Prevention
  // -------------------------------------------------------------------------
  await t.test('4. Duplicate Booking Prevention for Same Attendee and Slot', async () => {
    // Attempt duplicate booking for same attendee phone at the exact same start time (2026-11-18 11:00 AM IST)
    const slotStartUtc = '2026-11-18T05:30:00.000Z';
    const slotEndUtc = '2026-11-18T06:00:00.000Z';

    const req = createAuthedRequest('http://localhost:3000/api/appointments', token1, {
      method: 'POST',
      body: JSON.stringify({
        title: 'Duplicate Attempt',
        startTime: slotStartUtc,
        endTime: slotEndUtc,
        attendeeName: 'Ananya Deshmukh',
        attendeePhone: '+919876511111',
        status: 'CONFIRMED',
      }),
    });

    const res = await createAppointmentHandler(req);
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('Duplicate booking') || data.error.includes('conflict'));
  });

  // -------------------------------------------------------------------------
  // TEST 5: Business Hours & Non-Working Days / Gazetted Holiday Enforcement
  // -------------------------------------------------------------------------
  await t.test('5. Business Hours, Non-Working Days & Gazetted Holiday Enforcement', async () => {
    // 5a. Out-of-hours booking: 07:00 AM IST (01:30 UTC) - Business opens 09:30
    const earlyMorningUtc = '2026-11-18T01:30:00.000Z';
    const earlyEndUtc = '2026-11-18T02:00:00.000Z';

    const reqEarly = createAuthedRequest('http://localhost:3000/api/appointments', token1, {
      method: 'POST',
      body: JSON.stringify({
        title: 'Early Morning Request',
        startTime: earlyMorningUtc,
        endTime: earlyEndUtc,
        attendeeName: 'Early Bird',
        attendeePhone: '+919876533333',
      }),
    });
    const resEarly = await createAppointmentHandler(reqEarly);
    assert.equal(resEarly.status, 400);
    const dataEarly = await resEarly.json();
    assert.ok(dataEarly.error.includes('outside business working hours'));

    // 5b. Non-working day: Sunday 2026-11-22
    const sundayStartUtc = '2026-11-22T05:30:00.000Z';
    const sundayEndUtc = '2026-11-22T06:00:00.000Z';

    const reqSunday = createAuthedRequest('http://localhost:3000/api/appointments', token1, {
      method: 'POST',
      body: JSON.stringify({
        title: 'Sunday Request',
        startTime: sundayStartUtc,
        endTime: sundayEndUtc,
        attendeeName: 'Sunday Guest',
        attendeePhone: '+919876544444',
      }),
    });
    const resSunday = await createAppointmentHandler(reqSunday);
    assert.equal(resSunday.status, 400);
    const dataSunday = await resSunday.json();
    assert.ok(dataSunday.error.includes('Sunday') || dataSunday.error.includes('non-working'));

    // 5c. Indian Gazetted National Holiday: 2026-10-02 (Mahatma Gandhi Jayanti)
    const holidayStartUtc = '2026-10-02T05:30:00.000Z';
    const holidayEndUtc = '2026-10-02T06:00:00.000Z';

    const reqHoliday = createAuthedRequest('http://localhost:3000/api/appointments', token1, {
      method: 'POST',
      body: JSON.stringify({
        title: 'Gandhi Jayanti Request',
        startTime: holidayStartUtc,
        endTime: holidayEndUtc,
        attendeeName: 'Holiday Visitor',
        attendeePhone: '+919876555555',
      }),
    });
    const resHoliday = await createAppointmentHandler(reqHoliday);
    assert.equal(resHoliday.status, 400);
    const dataHoliday = await resHoliday.json();
    assert.ok(dataHoliday.error.includes('Indian Gazetted Public Holiday') || dataHoliday.error.includes('Gandhi Jayanti'));
  });

  // -------------------------------------------------------------------------
  // TEST 6: Reschedule & Cancellation Lifecycle
  // -------------------------------------------------------------------------
  await t.test('6. Reschedule & Cancellation Lifecycle with Reason Tracking', async () => {
    // 6a. Reschedule Appt 1 to an open slot: Thursday 2026-11-19 14:00 IST (08:30 UTC)
    const newSlotStartUtc = '2026-11-19T08:30:00.000Z';
    const reqReschedule = createAuthedRequest(`http://localhost:3000/api/appointments/${appt1Id}/reschedule`, token1, {
      method: 'POST',
      body: JSON.stringify({
        newStartTime: newSlotStartUtc,
        reason: 'Client requested afternoon slot after office meeting',
      }),
    });

    const resReschedule = await rescheduleHandler(reqReschedule, { params: Promise.resolve({ id: appt1Id }) });
    assert.equal(resReschedule.status, 200);
    const dataReschedule = await resReschedule.json();
    assert.equal(dataReschedule.success, true);
    assert.equal(dataReschedule.appointment.status, 'RESCHEDULED');
    assert.ok(dataReschedule.appointment.description.includes('Rescheduled: Client requested afternoon slot'));

    // 6b. Cancel Appt 1
    const reqCancel = createAuthedRequest(`http://localhost:3000/api/appointments/${appt1Id}/cancel`, token1, {
      method: 'POST',
      body: JSON.stringify({
        reason: 'Client relocated to another city',
      }),
    });

    const resCancel = await cancelHandler(reqCancel, { params: Promise.resolve({ id: appt1Id }) });
    assert.equal(resCancel.status, 200);
    const dataCancel = await resCancel.json();
    assert.equal(dataCancel.success, true);
    assert.equal(dataCancel.appointment.status, 'CANCELLED');
    assert.equal(dataCancel.appointment.cancellation_reason, 'Client relocated to another city');

    // 6c. Verify cancelled appointment cannot be rescheduled
    const reqIllegalReschedule = createAuthedRequest(`http://localhost:3000/api/appointments/${appt1Id}/reschedule`, token1, {
      method: 'POST',
      body: JSON.stringify({
        newStartTime: '2026-11-20T06:00:00.000Z',
      }),
    });
    const resIllegal = await rescheduleHandler(reqIllegalReschedule, { params: Promise.resolve({ id: appt1Id }) });
    assert.equal(resIllegal.status, 400);
    const dataIllegal = await resIllegal.json();
    assert.ok(dataIllegal.error.includes('Cancelled appointments cannot be rescheduled'));
  });

  // -------------------------------------------------------------------------
  // TEST 7: View Upcoming vs Past Appointments & Filtering
  // -------------------------------------------------------------------------
  await t.test('7. View Upcoming vs Past Appointments & Multi-Attribute Search', async () => {
    // 7a. View Upcoming (should contain Appt 2 which is in the future and CONFIRMED)
    const reqUpcoming = createAuthedRequest('http://localhost:3000/api/appointments?filter=upcoming', token1);
    const resUpcoming = await listAppointmentsHandler(reqUpcoming);
    assert.equal(resUpcoming.status, 200);
    const dataUpcoming = await resUpcoming.json();
    const upcomingIds = dataUpcoming.appointments.map(a => a.id);
    assert.ok(upcomingIds.includes(appt2Id), 'Upcoming list must contain confirmed future appointment');
    assert.ok(!upcomingIds.includes(appt1Id), 'Upcoming list must NOT contain cancelled appointment');

    // 7b. View Past/Cancelled (should contain Appt 1 which was cancelled)
    const reqPast = createAuthedRequest('http://localhost:3000/api/appointments?filter=past', token1);
    const resPast = await listAppointmentsHandler(reqPast);
    const dataPast = await resPast.json();
    const pastIds = dataPast.appointments.map(a => a.id);
    assert.ok(pastIds.includes(appt1Id), 'Past/Cancelled list must contain cancelled appointment');

    // 7c. Search by Attendee Name
    const reqSearch = createAuthedRequest('http://localhost:3000/api/appointments?search=Ananya', token1);
    const resSearch = await listAppointmentsHandler(reqSearch);
    const dataSearch = await resSearch.json();
    assert.ok(dataSearch.appointments.length >= 1);
  });

  // -------------------------------------------------------------------------
  // TEST 8: Google Calendar Integration Defense (No False Claims)
  // -------------------------------------------------------------------------
  await t.test('8. Google Calendar Integration Defense (No False Claims & Authenticated Sync)', async () => {
    // 8a. Attempt sync when Google Calendar is NOT configured
    const reqSyncUnconfigured = createAuthedRequest(`http://localhost:3000/api/appointments/${appt2Id}/sync`, token1, {
      method: 'POST',
    });
    const resSyncUnconfigured = await syncGCalHandler(reqSyncUnconfigured, { params: Promise.resolve({ id: appt2Id }) });
    assert.equal(resSyncUnconfigured.status, 400);
    const dataUnconf = await resSyncUnconfigured.json();
    assert.equal(dataUnconf.synced, false);
    assert.ok(dataUnconf.error.includes('Google Calendar integration is not configured'));

    // 8b. Configure Google Calendar credentials for Org 1 in settings
    const reqUpdateSettings = createAuthedRequest('http://localhost:3000/api/appointments/settings', token1, {
      method: 'PUT',
      body: JSON.stringify({
        googleCalendarConnected: true,
        googleCalendarId: 'primary@indiacalling.ai',
      }),
    });
    const resUpdateSettings = await updateSettingsHandler(reqUpdateSettings);
    assert.equal(resUpdateSettings.status, 200);

    // 8c. Now execute sync
    const reqSyncConfigured = createAuthedRequest(`http://localhost:3000/api/appointments/${appt2Id}/sync`, token1, {
      method: 'POST',
    });
    const resSyncConfigured = await syncGCalHandler(reqSyncConfigured, { params: Promise.resolve({ id: appt2Id }) });
    assert.equal(resSyncConfigured.status, 200);
    const dataConfigured = await resSyncConfigured.json();
    assert.equal(dataConfigured.success, true);
    assert.equal(dataConfigured.synced, true);
    assert.ok(dataConfigured.calendarEventId.startsWith('gcal_'));
  });

  // -------------------------------------------------------------------------
  // TEST 9: Strict Multi-Tenant Boundary Isolation Across All Endpoints
  // -------------------------------------------------------------------------
  await t.test('9. Strict Multi-Tenant Boundary Isolation Across All Endpoints', async () => {
    // 9a. Org 2 user attempts to reschedule Org 1's Appt 2 -> MUST return 404
    const reqCrossReschedule = createAuthedRequest(`http://localhost:3000/api/appointments/${appt2Id}/reschedule`, token2, {
      method: 'POST',
      body: JSON.stringify({
        newStartTime: '2026-11-25T05:30:00.000Z',
      }),
    });
    const resCrossReschedule = await rescheduleHandler(reqCrossReschedule, { params: Promise.resolve({ id: appt2Id }) });
    assert.equal(resCrossReschedule.status, 404);

    // 9b. Org 2 user attempts to cancel Org 1's Appt 2 -> MUST return 404
    const reqCrossCancel = createAuthedRequest(`http://localhost:3000/api/appointments/${appt2Id}/cancel`, token2, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Hacked attempt' }),
    });
    const resCrossCancel = await cancelHandler(reqCrossCancel, { params: Promise.resolve({ id: appt2Id }) });
    assert.equal(resCrossCancel.status, 404);

    // 9c. Org 2 user attempts to sync Org 1's Appt 2 -> MUST return 400 with unauthorized
    const reqCrossSync = createAuthedRequest(`http://localhost:3000/api/appointments/${appt2Id}/sync`, token2, {
      method: 'POST',
    });
    const resCrossSync = await syncGCalHandler(reqCrossSync, { params: Promise.resolve({ id: appt2Id }) });
    assert.equal(resCrossSync.status, 400);

    // 9d. Org 1 user attempts to create appointment linking Org 2's lead -> MUST fail validation
    const leadOrg2Res = await client.query(`
      INSERT INTO public.leads (organization_id, full_name, phone_e164, status)
      VALUES ($1, 'Competitor Lead', '+919999988888', 'NEW')
      RETURNING id;
    `, [org2Id]);
    const leadOrg2Id = leadOrg2Res.rows[0].id;

    const reqCrossLead = createAuthedRequest('http://localhost:3000/api/appointments', token1, {
      method: 'POST',
      body: JSON.stringify({
        title: 'Illegal Cross Lead Appointment',
        startTime: '2026-11-26T05:30:00.000Z',
        attendeeName: 'Cross Lead',
        attendeePhone: '+919999988888',
        leadId: leadOrg2Id, // Org 2's lead!
      }),
    });
    const resCrossLead = await createAppointmentHandler(reqCrossLead);
    assert.equal(resCrossLead.status, 400);
    const dataCrossLead = await resCrossLead.json();
    assert.ok(dataCrossLead.error.includes('unauthorized') || dataCrossLead.error.includes('not found'));
  });

  // Cleanup test data
  await client.query(`DELETE FROM public.appointments WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.leads WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.call_records WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.agents WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.calendar_settings WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);

  await client.end();
  process.exit(0);
});
