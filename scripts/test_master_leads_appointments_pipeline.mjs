import fs from 'fs';
import path from 'path';
import pg from 'pg';
import assert from 'node:assert/strict';

// Load .env.local
const envContent = fs.readFileSync('.env.local', 'utf8');
for (const line of envContent.split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eqIdx = trimmed.indexOf('=');
  if (eqIdx !== -1) {
    const k = trimmed.slice(0, eqIdx).trim();
    let v = trimmed.slice(eqIdx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    process.env[k] = v;
  }
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function runMasterTest() {
  console.log('\n===============================================================');
  console.log('INDIA CALLING — MASTER LEADS & APPOINTMENTS VERIFICATION SUITE');
  console.log('===============================================================\n');

  let passed = 0;
  let failed = 0;

  function testPass(msg) {
    console.log(`  ✓ PASS: ${msg}`);
    passed++;
  }

  function testFail(msg, err) {
    console.error(`  ✗ FAIL: ${msg}`, err ? `\n    ${err.message}` : '');
    failed++;
  }

  const testOrgId = `org_test_alaska_${Date.now()}`;
  const testPhone = `+919876543210`;
  const testCallId = `call_test_alaska_${Date.now()}`;

  try {
    // 1. Setup Test Organization
    await pool.query(
      `INSERT INTO public.organizations (id, name, slug, industry, billing_mode)
       VALUES ($1, 'Alaska Realty Corp', $1, 'REAL_ESTATE', 'POSTPAID')
       ON CONFLICT (id) DO NOTHING`,
      [testOrgId]
    );
    testPass('Test organization provisioned');

    // 2. Setup Test Call Record with Alaska City Transcript
    const alaskaTranscript = `
Assistant: Namaste! Main Monica bol rahi hoon, Alaska City Indore se. Kya meri baat Amit Sharma ji se ho rahi hai?
User: Haan main Amit Sharma bol raha hoon. Mujhe plot ke baare mein jaanna tha.
Assistant: Ji Amit ji! Alaska City Indore mein Balyakheda ke paas ek premium residential plotting project hai. Aapki kya requirement hai?
User: Mujhe residential plot chahiye lagbhag 850 square feet ka apne self-use ke liye.
Assistant: Bohot badhiya sir! Hamare paas 850 square feet ke plots available hain. Aapka budget kya rahega?
User: Mera budget lagbhag up to ₹35 lakh tak ka hai.
Assistant: Perfect sir! ₹35 lakh ke budget mein aapko prime location plot mil jayega. Aap kab tak plan kar rahe hain purchase ka?
User: Within next six months plan kar raha hoon. Kya main site visit kar sakta hoon?
Assistant: Bilkul sir! Aap kab aana chahenge?
User: Saturday at 4 PM site visit plan kar dijiye.
Assistant: Done sir! Saturday 4 PM site visit request note kar li hai. Hamari sales team aapse confirm karne ke liye connect karegi.
User: Theek hai, thank you.
Assistant: Dhanyavaad Amit ji, have a great day!
    `.trim();

    await pool.query(
      `INSERT INTO public.call_records (
        id, organization_id, call_type, status, direction, recipient_phone,
        duration_seconds, transcript_text, start_time, end_time, created_at, updated_at
      ) VALUES ($1, $2, 'TEST', 'COMPLETED', 'OUTBOUND', $3, 140, $4, NOW() - interval '5 minutes', NOW(), NOW(), NOW())`,
      [testCallId, testOrgId, testPhone, alaskaTranscript]
    );
    testPass('Alaska City test call inserted into call_records');

    // 3. Run aiLeadAnalysisService
    const { aiLeadAnalysisService } = await import('../src/lib/services/aiLeadAnalysisService.ts');
    const result = await aiLeadAnalysisService.analyzeCallTranscript(testCallId, { force: true });

    assert.ok(result.success, 'Analysis execution must succeed');
    testPass('aiLeadAnalysisService executed successfully');

    // 4. Verify Lead Record in public.leads
    const leadRes = await pool.query(
      `SELECT * FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2`,
      [testOrgId, testPhone]
    );
    assert.strictEqual(leadRes.rowCount, 1, 'Exactly one lead must be created');
    const lead = leadRes.rows[0];

    assert.strictEqual(lead.full_name, 'Amit Sharma', 'Customer name must be Amit Sharma');
    assert.strictEqual(lead.phone_e164, testPhone, 'Phone number must match');
    assert.strictEqual(lead.source, 'TEST', 'Lead source must be TEST');
    assert.ok(lead.ai_analysis, 'ai_analysis must be populated in database');

    const analysis = typeof lead.ai_analysis === 'string' ? JSON.parse(lead.ai_analysis) : lead.ai_analysis;
    assert.ok(analysis.summary && analysis.summary.length > 20, 'Summary must be a narrative paragraph');
    assert.strictEqual(analysis.project_name, 'Alaska City', 'Project must be extracted as Alaska City');
    assert.ok(analysis.budget && analysis.budget.includes('35'), 'Budget must contain 35 lakh');
    assert.strictEqual(analysis.location, 'Indore', 'Location must be Indore');
    assert.ok(analysis.configuration && analysis.configuration.includes('850'), 'Plot size must be 850 square feet');
    assert.strictEqual(analysis.purpose, 'Self-use', 'Purpose must be Self-use');
    assert.ok(analysis.timeline && analysis.timeline.includes('6'), 'Timeline must be 6 months');
    testPass('Lead record verified with all extracted customer requirements in PostgreSQL');

    // 5. Verify Appointment Record in public.appointments
    const apptRes = await pool.query(
      `SELECT * FROM public.appointments WHERE organization_id = $1 AND call_record_id = $2`,
      [testOrgId, testCallId]
    );
    assert.strictEqual(apptRes.rowCount, 1, 'Appointment must be created in public.appointments');
    const appt = apptRes.rows[0];

    assert.strictEqual(appt.appointment_type, 'SITE_VISIT', 'Appointment type must be SITE_VISIT');
    assert.strictEqual(appt.status, 'PENDING_CONFIRMATION', 'Status must be PENDING_CONFIRMATION');
    assert.strictEqual(appt.attendee_name, 'Amit Sharma', 'Attendee name must be Amit Sharma');
    assert.strictEqual(appt.attendee_phone, testPhone, 'Attendee phone must match');
    assert.strictEqual(appt.lead_id, lead.id, 'Appointment must link to the lead');
    assert.strictEqual(appt.location, 'Indore', 'Appointment location must be Indore');
    assert.ok(appt.title.includes('Site Visit') && appt.title.includes('Amit Sharma'), 'Title must reflect site visit for Amit Sharma');

    // Check IST time resolution: Saturday 4 PM (16:00 IST)
    const startDate = new Date(appt.start_time);
    const startHourIST = (startDate.getUTCHours() + 5 + Math.floor((startDate.getUTCMinutes() + 30) / 60)) % 24;
    assert.strictEqual(startHourIST, 16, 'Appointment start time must be 16:00 (4 PM) IST');
    testPass('Appointment record verified with Site Visit on Saturday at 4 PM IST in PostgreSQL');

    // 6. Verify Calendar API Service List
    const { appointmentService } = await import('../src/lib/services/appointmentService.ts');
    const listRes = await appointmentService.listAppointments({
      organizationId: testOrgId,
      filter: 'upcoming',
    });
    assert.ok(listRes.appointments.some(a => a.id === appt.id), 'Appointment must appear in upcoming calendar list');
    testPass('Appointment successfully retrieved via listAppointments upcoming filter');

    // 7. Verify Idempotency on Repeated Analysis
    const repeatResult = await aiLeadAnalysisService.analyzeCallTranscript(testCallId, { force: true });
    assert.ok(repeatResult.success, 'Re-analysis must succeed');

    const leadCountRes = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2`,
      [testOrgId, testPhone]
    );
    assert.strictEqual(leadCountRes.rows[0].count, 1, 'Re-analysis must NOT create duplicate lead');

    const apptCountRes = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.appointments WHERE organization_id = $1 AND call_record_id = $2`,
      [testOrgId, testCallId]
    );
    assert.strictEqual(apptCountRes.rows[0].count, 1, 'Re-analysis must NOT create duplicate appointment');
    testPass('Idempotency verified: 0 duplicate leads, 0 duplicate appointments on repeated analysis');

    // 8. Verify Leads API Service
    const { leadService } = await import('../src/lib/services/leadService.ts');
    const leadsList = await leadService.listLeads({
      organizationId: testOrgId,
      temperature: 'ALL',
    });
    assert.ok(leadsList.leads.some(l => l.id === lead.id), 'Lead must appear in leadService.listLeads');
    testPass('Lead successfully retrieved via leadService.listLeads');

    // 9. Cleanup Test Records
    await pool.query(`DELETE FROM public.appointments WHERE organization_id = $1`, [testOrgId]);
    await pool.query(`DELETE FROM public.call_records WHERE organization_id = $1`, [testOrgId]);
    await pool.query(`DELETE FROM public.leads WHERE organization_id = $1`, [testOrgId]);
    await pool.query(`DELETE FROM public.organizations WHERE id = $1`, [testOrgId]);
    testPass('Test organization and records cleanly removed');

    console.log('\n---------------------------------------------------------------');
    console.log(`ALL TESTS PASSED: ${passed} passed, ${failed} failed`);
    console.log('---------------------------------------------------------------\n');
  } catch (err) {
    testFail('Unexpected error during test execution', err);
    console.error(err);
  } finally {
    await pool.end();
  }
}

runMasterTest();
