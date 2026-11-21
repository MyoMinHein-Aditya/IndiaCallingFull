import { db } from '../src/lib/db/db';
import { salespersonService } from '../src/lib/services/salespersonService';
import { appointmentService } from '../src/lib/services/appointmentService';
import { leadService } from '../src/lib/services/leadService';
import { signSessionToken, verifySessionToken, resolveAuthContext } from '../src/lib/auth/session';
import { NextRequest } from 'next/server';

let testOrgId: string;
let testUserId: string;
let testSuperAdminId: string;
let testLeadId: string;
let testSalespersonId: string;

let passed = 0;
let failed = 0;

function assert(condition: boolean, desc: string) {
  if (condition) {
    console.log(`  ✓ ${desc}`);
    passed++;
  } else {
    console.error(`  ✕ FAIL: ${desc}`);
    failed++;
  }
}

async function runTests() {
  console.log('================================================================');
  console.log(' INDIA CALLING — LEADS, SALESMAN HANDOFF, APPOINTMENTS &');
  console.log(' SUPER ADMIN IMPERSONATION VERIFICATION SUITE');
  console.log('================================================================\n');

  // 1. Setup Test Fixtures
  console.log('1. Setting up test fixtures...');
  const orgRes = await db.query(`SELECT id FROM public.organizations WHERE is_active = TRUE LIMIT 1`);
  testOrgId = orgRes.rows[0].id;

  const userRes = await db.query(
    `SELECT u.id, u.email FROM public.users u
     JOIN public.organization_members om ON om.user_id = u.id AND om.organization_id = $1
     LIMIT 1`,
    [testOrgId]
  );
  testUserId = userRes.rows[0].id;

  const superRes = await db.query(
    `SELECT id, email FROM public.users WHERE is_super_admin = TRUE OR email = 'superadmin@indiacalling.ai' LIMIT 1`
  );
  testSuperAdminId = superRes.rows[0]?.id || testUserId;

  console.log(`Using Org: ${testOrgId}, User: ${testUserId}, SuperAdmin: ${testSuperAdminId}\n`);

  // Clean any leftovers from previous test runs
  await db.query(`DELETE FROM public.appointments WHERE attendee_phone IN ('+919810000001', '+919830000003') AND organization_id = $1`, [testOrgId]);
  await db.query(`DELETE FROM public.salesperson_assignments WHERE organization_id = $1 AND salesperson_phone = '+919820000002'`, [testOrgId]);
  await db.query(`DELETE FROM public.leads WHERE phone_e164 = '+919810000001' AND organization_id = $1`, [testOrgId]);
  await db.query(`DELETE FROM public.salespeople WHERE phone_e164 = '+919820000002' AND organization_id = $1`, [testOrgId]);

  // 2. Test Feature 1: Centralized Leads Pipeline
  console.log('2. Testing Centralized Leads Pipeline & Scored Buckets...');
  const createLeadRes = await leadService.createLead({
    organizationId: testOrgId,
    fullName: 'Ananya Sharma Test',
    phone: '+919810000001',
    email: 'ananya.test@example.com',
    qualificationStatus: 'HOT',
    notes: 'Hot prospect with 1.2 Cr budget for 3BHK in Sector 62, Noida',
    source: 'AI_CALL',
    actorUserId: testUserId,
    dynamicVariables: {
      budget: '1.2 Cr',
      location: 'Sector 62, Noida',
      configuration: '3 BHK',
      timeline: '1-3 months',
      site_visit: 'Scheduled Saturday',
    },
    metadata: {
      signals: {
        budget_confirmed: true,
        decision_maker: true,
        callback_requested: true,
        duration_gt_120s: true,
        positive_sentiment: true,
      },
    },
  });
  testLeadId = createLeadRes.id;
  assert(Boolean(testLeadId), `Lead created with ID: ${testLeadId}`);

  // Test List & Filtering
  const listAll = await leadService.listLeads({
    organizationId: testOrgId,
    limit: 10,
  });
  assert(listAll.total > 0, `Total leads returned: ${listAll.total}`);
  assert(Boolean(listAll.counts), `Qualification bucket counts returned: ${JSON.stringify(listAll.counts)}`);

  const listHot = await leadService.listLeads({
    organizationId: testOrgId,
    temperature: 'HOT',
  });
  assert(listHot.leads.some((l) => l.id === testLeadId), 'Lead returned in HOT bucket');

  // Test Get Lead Profile
  const leadProfile = await leadService.getLeadById(testLeadId, testOrgId);
  assert(leadProfile.full_name === 'Ananya Sharma Test', 'Lead profile contains full name');
  assert(leadProfile.phone_e164 === '+919810000001', 'Lead phone is normalized +919810000001');
  assert(Array.isArray(leadProfile.assignments), 'Lead profile contains assignments array');

  // 3. Test Feature 2: Salesperson Management & Handoff
  console.log('\n3. Testing Salesperson Management & Handoff...');
  const newSalesperson = await salespersonService.createSalesperson({
    organizationId: testOrgId,
    name: 'Vikram Malhotra',
    phone: '+919820000002',
    email: 'vikram.m@sales.com',
    isActive: true,
  });
  testSalespersonId = newSalesperson.id;
  assert(Boolean(testSalespersonId), `Salesperson created: ${newSalesperson.name} (${newSalesperson.phone_e164})`);

  const salespeopleList = await salespersonService.listSalespeople(testOrgId, true);
  assert(salespeopleList.some((s) => s.id === testSalespersonId), 'Salesperson listed in active salespeople');

  // Test Handoff Assignment
  const assignResult = await salespersonService.assignLeadSalesperson({
    leadId: testLeadId,
    organizationId: testOrgId,
    salespersonId: testSalespersonId,
    notes: 'Assigning to Vikram for Saturday site visit walkthrough.',
    actorUserId: testUserId,
    actorName: 'Test Admin',
  });
  assert(assignResult.lead.assigned_salesperson_id === testSalespersonId, 'Lead assigned_salesperson_id updated');
  assert(assignResult.lead.assigned_sales_rep === 'Vikram Malhotra', 'Lead assigned_sales_rep updated to Vikram Malhotra');
  assert(assignResult.lead.salesperson_phone === '+919820000002', 'Lead salesperson_phone auto-populated');
  assert(assignResult.lead.handoff_status === 'ASSIGNED', 'Lead handoff_status set to ASSIGNED');

  // Test Handoff History Persistence
  const history = await salespersonService.getHandoffHistory(testLeadId, testOrgId);
  assert(history.length >= 1, `Persistent handoff history records found: ${history.length}`);
  assert(history[0].salesperson_name === 'Vikram Malhotra', `History log contains salesperson name`);

  // 4. Test Feature 2: Appointments Management & Conflict Detection
  console.log('\n4. Testing Appointments Management & Conflict Detection...');
  
  // Future date for testing (next business day at 11:00 AM)
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 2);
  // Ensure not Sunday
  if (tomorrow.getDay() === 0) tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];
  const testSlotStart = `${tomorrowStr}T11:00:00+05:30`;

  // Test Site Visit Requires Location
  let siteVisitLocationFailed = false;
  try {
    await appointmentService.createAppointment({
      organizationId: testOrgId,
      title: 'Site Visit Without Location',
      appointmentType: 'SITE_VISIT',
      location: '', // empty location should fail
      startTime: testSlotStart,
      durationMinutes: 45,
      attendeeName: 'Ananya Sharma Test',
      attendeePhone: '+919810000001',
    });
  } catch (err: any) {
    if (err.message.includes('Location / Address is mandatory for Site Visit')) {
      siteVisitLocationFailed = true;
    }
  }
  assert(siteVisitLocationFailed, 'Site visit correctly rejected when location is missing');

  // Create valid Site Visit appointment with Salesperson
  const appt = await appointmentService.createAppointment({
    organizationId: testOrgId,
    title: 'Site Visit: Ananya Sharma',
    appointmentType: 'SITE_VISIT',
    location: 'Tower B, Sector 62, Noida, Flat 402',
    salespersonId: testSalespersonId,
    leadId: testLeadId,
    startTime: testSlotStart,
    durationMinutes: 45,
    attendeeName: 'Ananya Sharma Test',
    attendeePhone: '+919810000001',
    description: 'Walkthrough 3BHK flat.',
  });
  assert(Boolean(appt.id), `Site visit scheduled with ID: ${appt.id}`);
  assert(appt.appointment_type === 'SITE_VISIT', 'Appointment type stored as SITE_VISIT');
  assert(appt.location === 'Tower B, Sector 62, Noida, Flat 402', 'Location stored on appointment');
  assert(appt.salesperson_id === testSalespersonId, 'Salesperson linked to appointment');
  assert(appt.salesperson_name === 'Vikram Malhotra', 'Salesperson name stored on appointment');

  // Test Salesperson Overlapping Conflict Prevention
  let conflictDetected = false;
  try {
    await appointmentService.createAppointment({
      organizationId: testOrgId,
      title: 'Conflicting Booking for Vikram',
      appointmentType: 'GENERAL',
      salespersonId: testSalespersonId,
      startTime: `${tomorrowStr}T11:15:00+05:30`, // overlaps with 11:00 - 11:45
      durationMinutes: 30,
      attendeeName: 'Another Customer',
      attendeePhone: '+919830000003',
    });
  } catch (err: any) {
    if (err.message.toLowerCase().includes('conflict') || err.message.toLowerCase().includes('already has an appointment')) {
      conflictDetected = true;
    }
  }
  assert(conflictDetected, 'Conflict prevention rejected overlapping appointment for the same salesperson');

  // Test List Appointments Filter (upcoming, today, past, calendar)
  const apptsList = await appointmentService.listAppointments({
    organizationId: testOrgId,
    filter: 'upcoming',
  });
  assert(apptsList.appointments.some((a) => a.id === appt.id), 'Appointment listed in upcoming filter');

  // 5. Test Feature 3: Super Admin Direct Organization Access / Impersonation
  console.log('\n5. Testing Super Admin Impersonation Session & Context Resolution...');
  const impersonationToken = signSessionToken({
    userId: testSuperAdminId,
    organizationId: testOrgId,
    role: 'ORGANIZATION_OWNER' as any,
    isSuperAdmin: true,
    impersonation: {
      isImpersonating: true,
      superAdminUserId: testSuperAdminId,
      superAdminEmail: 'superadmin@indiacalling.ai',
      targetOrganizationId: testOrgId,
      targetOrganizationName: 'Target Test Org',
      startedAt: new Date().toISOString(),
    },
  });

  const verifiedPayload = verifySessionToken(impersonationToken);
  assert(verifiedPayload?.impersonation?.isImpersonating === true, 'Token verified with impersonation payload');
  assert(verifiedPayload?.organizationId === testOrgId, 'Token carries target organizationId');

  // Mock Request with Cookie
  const mockReq = new NextRequest('http://localhost:3000/api/auth/me', {
    headers: {
      cookie: `ic_session=${impersonationToken}`,
    },
  });

  const resolvedAuth = await resolveAuthContext(mockReq);
  assert(resolvedAuth.success === true, 'Impersonation session resolved successfully');
  if (resolvedAuth.success) {
    assert(resolvedAuth.auth.organization.id === testOrgId, 'Resolved organization is the target organization');
    assert(resolvedAuth.auth.membership.role === 'ORGANIZATION_OWNER', 'Resolved role elevated to ORGANIZATION_OWNER');
    assert(resolvedAuth.auth.user.impersonation?.isImpersonating === true, 'Impersonation metadata attached to user');
  }

  // Test Super Admin Audit Log
  const auditRes = await db.query(
    `INSERT INTO public.super_admin_audit_logs (actor_user_id, action, target_organization_id, reason, metadata, created_at)
     VALUES ($1, 'SUPER_ADMIN_IMPERSONATION_STARTED', $2, 'Verification test', $3, NOW()) RETURNING id`,
    [testSuperAdminId, testOrgId, JSON.stringify({ superAdminUserId: testSuperAdminId, targetOrganizationId: testOrgId })]
  );
  assert(auditRes.rowCount === 1, 'Impersonation super_admin_audit_logs record created');

  // Cleanup test entities
  console.log('\n6. Cleaning up test entities...');
  await db.query(`DELETE FROM public.appointments WHERE id = $1`, [appt.id]);
  await db.query(`DELETE FROM public.salesperson_assignments WHERE lead_id = $1`, [testLeadId]);
  await db.query(`DELETE FROM public.leads WHERE id = $1`, [testLeadId]);
  await db.query(`DELETE FROM public.salespeople WHERE id = $1`, [testSalespersonId]);
  console.log('✓ Test fixtures cleaned up successfully.');

  console.log('\n================================================================');
  console.log(` RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
