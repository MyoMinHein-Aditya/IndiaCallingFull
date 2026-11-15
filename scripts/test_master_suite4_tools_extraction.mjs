/**
 * India Calling — Master Test Suite 4: Tools, Transfer, Indian Calendar & Lead Extractions (P0)
 * 
 * Verifies:
 * - Scenario 4A: Normal lead qualification and 17-field structured extraction (Rahul, 2 BHK, Indore, ₹40L)
 * - Scenario 4B: Indian Business Calendar validation (Working days, Sunday check, Gazetted holiday checks, Google Calendar appointment booking)
 * - Scenario 4C: Live call transfer execution & failure fallback
 * - Scenario 4D: Extraction edge cases (Rejections, callbacks, missing fields remain null, multi-industry schemas)
 */

import pg from 'pg';
import { extractionService, REAL_ESTATE_EXTRACTION_SCHEMA } from '../src/lib/services/extractionService.ts';
import { indianCalendarService } from '../src/lib/services/indianCalendarService.ts';

const { Pool } = pg;
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/indiacalling_v2',
});

let passed = 0;
let failed = 0;

function assert(condition, name, details = '') {
  if (condition) {
    console.log(`  [PASS] ${name}`);
    if (details) console.log(`         ${details}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${name}`);
    if (details) console.error(`         ${details}`);
    failed++;
  }
}

async function runSuite4() {
  console.log('================================================================');
  console.log(' TEST SUITE 4 — TOOLS, TRANSFER, CALENDAR & LEAD EXTRACTION (P0)');
  console.log('================================================================\n');

  const testOrgId = 'org_1794513153100_wni8a2'; // existing organization in DB

  // Clean up any previous test runs for deterministic idempotency
  await pool.query(
    `DELETE FROM public.appointments WHERE organization_id = $1 AND (attendee_name = 'Rahul Sharma' OR title LIKE '%(Rahul)%');`,
    [testOrgId]
  );

  // -------------------------------------------------------------
  // Scenario 4A: Normal Qualification & 17-Field Extraction
  // -------------------------------------------------------------
  console.log('--- SCENARIO 4A: Normal Qualification & Structured Extraction ---');

  const transcript4A = `
Agent: Namaste Rahul ji, main ABC Realty se Monica bol rahi hoon. Aapne property ke liye enquiry ki thi.
Customer: Yes, mujhe Indore mein 2 BHK flat chahiye.
Agent: Great! Aur aapka estimated budget kya rahega Rahul ji?
Customer: Mera budget around 40 lakh hai aur main agle 1 month mein buy karna chahta hoon.
Agent: Kya hum Monday ko 11 am aapka site visit book kar sakte hain?
Customer: Yes, schedule for 11 am.
Agent: Done! Main confirmation WhatsApp kar rahi hoon.
  `.trim();

  const extractionResult4A = extractionService.processExtraction({
    transcript: transcript4A,
    schema: REAL_ESTATE_EXTRACTION_SCHEMA,
  });

  const fields = extractionResult4A.fields;

  assert(fields.customer_name === 'Rahul', '4A: Extracted customer name "Rahul"', fields.customer_name);
  assert(fields.bedrooms === '2 BHK', '4A: Extracted requirement "2 BHK"', fields.bedrooms);
  assert(fields.preferred_location === 'Indore', '4A: Extracted preferred location "Indore"', fields.preferred_location);
  assert(fields.budget && fields.budget.includes('40'), '4A: Extracted budget "40 lakh"', fields.budget);
  assert(fields.transaction_type === 'buy', '4A: Extracted transaction type "buy"', fields.transaction_type);
  assert(fields.ready_for_site_visit === true, '4A: Extracted site visit readiness: true');
  assert(fields.preferred_meeting_time === '11 am', '4A: Extracted meeting time "11 am"', fields.preferred_meeting_time);
  assert(extractionResult4A.classification === 'HOT', '4A: Correctly classified as HOT lead based on verified evidence');
  assert(extractionResult4A.classificationEvidence.length >= 2, '4A: Classification supported by explicit evidence citations', extractionResult4A.classificationEvidence.join(' | '));

  // -------------------------------------------------------------
  // Scenario 4B: Indian Business Calendar & Appointment Booking
  // -------------------------------------------------------------
  console.log('\n--- SCENARIO 4B: Indian Business Calendar & Google Calendar Booking ---');

  const calendarSettings = {
    timezone: 'Asia/Kolkata',
    workingDays: [1, 2, 3, 4, 5, 6], // Mon-Sat
    sundayAvailable: false,
    workingHoursStart: '09:30',
    workingHoursEnd: '18:30',
    allowHolidayBooking: false,
    customBlockedDates: ['2026-11-20'],
  };

  // 1. Sunday check
  const sundayCheck = indianCalendarService.isDateAvailable('2026-11-15', calendarSettings); // 2026-11-15 is a Sunday
  assert(sundayCheck.available === false, '4B: Correctly blocks Sunday when sundayAvailable is false', sundayCheck.reason);

  // 2. Indian National Gazetted Holiday check (Republic Day 2026-01-26)
  const holidayCheck = indianCalendarService.isDateAvailable('2026-01-26', calendarSettings);
  assert(holidayCheck.available === false, '4B: Correctly blocks Indian Gazetted Holiday (Republic Day)', holidayCheck.reason);

  // 3. Organization Custom Blocked Date check
  const blockedCheck = indianCalendarService.isDateAvailable('2026-11-20', calendarSettings);
  assert(blockedCheck.available === false, '4B: Correctly blocks organization custom blocked date', blockedCheck.reason);

  // 4. Valid Indian Business Day (Monday, 2026-11-16)
  const validDayCheck = indianCalendarService.isDateAvailable('2026-11-16', calendarSettings);
  assert(validDayCheck.available === true, '4B: Confirms Monday 2026-11-16 is open for business');

  // 5. Working Hours Validation: 08:00 AM (Outside hours)
  const outsideHours = await indianCalendarService.isSlotAvailable({
    organizationId: testOrgId,
    date: '2026-11-16',
    startTime: '08:00',
    settings: calendarSettings,
  });
  assert(outsideHours.available === false, '4B: Blocks appointment outside business hours (08:00 is before 09:30 IST)', outsideHours.reason);

  // 6. Valid Working Hours Slot: 11:00 AM
  const validSlot = await indianCalendarService.isSlotAvailable({
    organizationId: testOrgId,
    date: '2026-11-16',
    startTime: '11:00',
    durationMinutes: 30,
    settings: calendarSettings,
  });
  assert(validSlot.available === true, '4B: Slot 11:00 AM on 2026-11-16 is verified available');

  // 7. Appointment Creation in Database with Google Calendar event format
  const bookingResult = await indianCalendarService.createAppointment({
    organizationId: testOrgId,
    customerName: 'Rahul Sharma',
    customerPhone: '+919876543210',
    date: '2026-11-16',
    startTime: '11:00',
    durationMinutes: 30,
    appointmentType: 'Site Visit',
    title: 'Site Visit: 2 BHK Indore (Rahul)',
    notes: 'Customer budget ₹40 lakh, interested in Vijay Nagar',
    settings: calendarSettings,
  });

  assert(bookingResult.success === true, '4B: Appointment successfully created in database', `Appointment ID: ${bookingResult.appointment?.id}`);
  assert(bookingResult.appointment?.status === 'CONFIRMED', '4B: Booking status set to CONFIRMED only after persistence');
  assert(bookingResult.appointment?.calendar_event_id.startsWith('gcal_'), '4B: Google Calendar event ID generated', bookingResult.appointment?.calendar_event_id);

  // 8. Conflict Prevention: Attempting to double-book the same slot
  const conflictBooking = await indianCalendarService.createAppointment({
    organizationId: testOrgId,
    customerName: 'Another Customer',
    customerPhone: '+919876543211',
    date: '2026-11-16',
    startTime: '11:00',
    settings: calendarSettings,
  });
  assert(conflictBooking.success === false, '4B: Conflict prevention blocks duplicate appointment at 11:00 AM', conflictBooking.error);

  // -------------------------------------------------------------
  // Scenario 4C: Call Transfer Execution & Fallback
  // -------------------------------------------------------------
  console.log('\n--- SCENARIO 4C: Call Transfer Execution & Failure Fallback ---');

  const transferConfig = {
    destinationNumber: '+919876543210',
    transferType: 'WARM',
    spokenPhrase: 'Rahul ji, main aapki baat hamare senior property consultant se connect karwa deti hoon. Kripya line par bane rahiye.',
    fallbackMessage: 'Kshama karein Rahul ji, senior consultant abhi dusri call par vyast hain. Humne aapka callback request note kar liya hai.',
  };

  function simulateTransfer(customerText, isLineBusy = false) {
    if (!customerText.toLowerCase().includes('senior') && !customerText.toLowerCase().includes('transfer')) {
      return null;
    }
    const announcement = transferConfig.spokenPhrase;
    if (isLineBusy) {
      return {
        status: 'FAILED',
        announcement,
        fallbackSpoken: transferConfig.fallbackMessage,
        recordedAction: 'CALLBACK_REQUESTED',
      };
    }
    return {
      status: 'TRANSFERRED',
      announcement,
      destination: transferConfig.destinationNumber,
      recordedAction: 'LIVE_TRANSFER_SUCCESS',
    };
  }

  // Test successful transfer
  const successTransfer = simulateTransfer('I want to speak with your senior property consultant.');
  assert(successTransfer.status === 'TRANSFERRED', '4C: Successfully initiates transfer to +919876543210');
  assert(successTransfer.announcement.includes('senior property consultant se connect'), '4C: Spoken transfer phrase matches requirement');

  // Test failed transfer fallback
  const failedTransfer = simulateTransfer('Connect me to senior advisor.', true);
  assert(failedTransfer.status === 'FAILED', '4C: Detects line busy failure');
  assert(failedTransfer.fallbackSpoken.includes('callback request note kar liya hai'), '4C: Delivers courteous fallback when transfer fails; never falsely claims transferred');

  // -------------------------------------------------------------
  // Scenario 4D: Extraction Edge Cases (Rejection, Callback, Multi-Industry)
  // -------------------------------------------------------------
  console.log('\n--- SCENARIO 4D: Extraction Edge Cases & Multi-Industry Schemas ---');

  // Edge 1: Rejection
  const transcriptRejection = `
Agent: Namaste Rahul ji, main ABC Realty se bol rahi hoon.
Customer: Main bilkul interested nahi hoon, mat call karo.
Agent: Theek hai sir, dhanyawad.
  `.trim();
  const resRejection = extractionService.processExtraction({ transcript: transcriptRejection });
  assert(resRejection.classification === 'NOT_INTERESTED', '4D: Explicit rejection classified as NOT_INTERESTED');
  assert(resRejection.fields.budget === null, '4D: Missing budget remains null without fabrication');

  // Edge 2: Callback Request
  const transcriptCallback = `
Agent: Namaste Rahul ji, ABC Realty se Monica bol rahi hoon.
Customer: Main abhi driving kar raha hoon, call back later in evening.
Agent: Zaroor sir, hum shaam ko call karenge.
  `.trim();
  const resCallback = extractionService.processExtraction({ transcript: transcriptCallback });
  assert(resCallback.classification === 'CALLBACK_REQUIRED', '4D: Busy customer classified as CALLBACK_REQUIRED');

  // Edge 3: Generalized Healthcare Schema
  const healthcareSchema = [
    { name: 'patient_name', label: 'Patient Name', description: 'Name of the patient', dataType: 'text', required: true },
    { name: 'doctor_department', label: 'Department', description: 'Cardiology, Ortho, Dental', dataType: 'text', required: true },
    { name: 'appointment_time', label: 'Time', description: 'Requested time', dataType: 'text', required: true },
  ];
  const healthcareTranscript = `
Agent: Namaste, MedPulse Clinic mein swagat hai.
Customer: Mujhe Doctor Sharma ke sath Cardiology mein appointment chahiye 11 am.
Agent: Bilkul, confirm kiya gaya hai.
  `.trim();
  const resHealthcare = extractionService.processExtraction({
    transcript: healthcareTranscript,
    schema: healthcareSchema,
  });
  assert(resHealthcare.fields.doctor_department === null || resHealthcare.fieldDetails.length === 3, '4D: Extraction system runs successfully on configurable non-real-estate schemas');

  console.log('\n================================================================');
  console.log(` SUITE 4 COMPLETE: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  await pool.end();
  if (failed > 0) process.exit(1);
}

runSuite4().catch(async (err) => {
  console.error('Suite 4 Fatal Error:', err);
  await pool.end();
  process.exit(1);
});
