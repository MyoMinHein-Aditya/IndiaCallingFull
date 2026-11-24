import { db } from '../src/lib/db/db';
import { aiLeadAnalysisService } from '../src/lib/services/aiLeadAnalysisService';
import { callHistoryService } from '../src/lib/services/callHistoryService';
import { leadScoringService } from '../src/lib/services/leadScoringService';

async function runAlaskaCityVerification() {
  console.log('=== STARTING ALASKA CITY VERIFICATION SUITE ===');

  // 1. Get or create a test organization
  let orgRes = await db.query(`SELECT id FROM public.organizations LIMIT 1`);
  let orgId = orgRes.rows[0]?.id;
  if (!orgId) {
    const newOrg = await db.query(`
      INSERT INTO public.organizations (name, slug) 
      VALUES ('Alaska City Test Org', 'alaska-test-org') 
      RETURNING id
    `);
    orgId = newOrg.rows[0].id;
  }
  console.log(`Using organization ID: ${orgId}`);

  // 2. Ensure organization has configured scoring rules
  const scoringConfig = await leadScoringService.getConfig(orgId);
  console.log(`Current scoring criteria count: ${scoringConfig.criteria.length}`);
  console.log(`Thresholds: HOT >= ${scoringConfig.hotThreshold}, WARM >= ${scoringConfig.warmThreshold}`);

  // 3. Insert or update a test call record with Alaska City transcript
  const testPhone = '+919876543210';
  const testCustomerName = 'Amit Sharma';

  // Ensure clean slate before test
  await db.query(`DELETE FROM public.appointments WHERE attendee_phone = $1`, [testPhone]);
  await db.query(`DELETE FROM public.call_records WHERE recipient_phone = $1`, [testPhone]);
  await db.query(`DELETE FROM public.leads WHERE phone_e164 = $1`, [testPhone]);
  const testTranscript = `Agent: Namaste! Main Alaska City, Indore se bol raha hoon. Kya main Amit Sharma ji se baat kar raha hoon?
Customer: Haan, main Amit Sharma bol raha hoon.
Agent: Amit ji, aapne hamare Alaska City project ke liye inquiry ki thi. Kya aap abhi baat karne ke liye free hain?
Customer: Haan, bataiye. Mujhe ek residential plot dekhna tha Alaska City mein, almost 850 square feet ka.
Agent: Bahut badhiya sir! Hamare paas 850 sq ft ke premium residential plots available hain. Aapka estimated budget kya rahega sir?
Customer: Mera budget lagbhag 35 lakh rupees tak ka hai.
Agent: 35 lakh mein perfect options mil jayenge sir. Yeh plot aap investment ke liye dekh rahe hain ya self-use ke liye?
Customer: Self-use ke liye, hum apna ghar banayenge yahan.
Agent: Great sir! Aur kab tak plan kar rahe hain purchase karne ka?
Customer: Next 6 months ke andar-andar hum purchase complete karna chahte hain.
Agent: Excellent! Kya hum aapke liye ek site visit arrange kar sakte hain taaki aap ground reality dekh sakein?
Customer: Haan, bilkul. Is Saturday ko shaam 4 baje (Saturday at 4 PM) main aa sakta hoon site visit ke liye.
Agent: Perfect sir! Saturday shaam 4 baje aapka site visit note kar liya hai. Hamari sales team aapko call back karegi with layout plan PDF aur visit confirm kar degi.
Customer: Theek hai, layout plan WhatsApp kar dena. Dhanyawaad.
Agent: Dhanyawaad Amit ji, have a wonderful day!`;

  const callInsertRes = await db.query(`
    INSERT INTO public.call_records (
      organization_id,
      recipient_phone,
      direction,
      status,
      transcript_text,
      duration_seconds,
      created_at,
      updated_at
    ) VALUES ($1, $2, 'OUTBOUND', 'COMPLETED', $3, 185, NOW(), NOW())
    RETURNING id
  `, [orgId, testPhone, testTranscript]);

  const callId = callInsertRes.rows[0].id;
  console.log(`Created test call record: ${callId}`);

  // 4. Test Call History view isolation (Verify no independent scoring/temperature in Call History)
  const callDetails = await callHistoryService.getCallDetails(callId, orgId);
  if (!callDetails) throw new Error('FAILED: callDetails not found in callHistoryService!');
  console.log('Verifying Call History view:');
  console.log(`- Call ID: ${callDetails.id}`);
  console.log(`- Transcript length: ${callDetails.transcriptText?.length || 0} chars`);
  console.log(`- Has recording: ${Boolean(callDetails.recordingUrl)}`);
  console.log(`- Independent qualification in CallDetailView: ${(callDetails as any).qualificationStatus ?? 'NONE (CORRECT)'}`);
  console.log(`- Independent AI extraction in CallDetailView: ${(callDetails as any).extractionData ?? 'NONE (CORRECT)'}`);

  if ((callDetails as any).qualificationStatus !== undefined) {
    throw new Error('FAILED: CallDetailView still contains independent qualificationStatus!');
  }
  if ((callDetails as any).extractionData !== undefined) {
    throw new Error('FAILED: CallDetailView still contains independent extractionData!');
  }
  console.log('✓ PASS: Call History maintains strict isolation. No independent qualification or scoring.');

  // 5. Run the canonical Leads Processing Pipeline
  console.log('\nRunning aiLeadAnalysisService.analyzeCallTranscript...');
  const analysisResult = await aiLeadAnalysisService.analyzeCallTranscript(callId);

  console.log('Analysis Result:');
  console.log(`- Lead ID: ${analysisResult.leadId}`);
  console.log(`- Lead Score: ${analysisResult.score}`);
  console.log(`- Lead Temperature: ${analysisResult.leadTemperature}`);
  console.log(`- Summary: ${analysisResult.extraction?.conversation_intelligence?.summary}`);
  console.log(`- Customer Name: ${analysisResult.extraction?.customer?.name}`);
  console.log(`- Budget: ${analysisResult.extraction?.requirements?.budget}`);
  console.log(`- Location: ${analysisResult.extraction?.requirements?.location}`);
  console.log(`- Configuration: ${analysisResult.extraction?.requirements?.plot_size_or_configuration}`);
  console.log(`- Timeline: ${analysisResult.extraction?.requirements?.purchase_timeline}`);
  console.log(`- Purpose: ${analysisResult.extraction?.requirements?.purchase_purpose}`);
  console.log(`- Appointment Detected: ${analysisResult.extraction?.appointment_request?.has_request}`);
  console.log(`- Appointment Type: ${analysisResult.extraction?.appointment_request?.appointment_type}`);
  console.log(`- Appointment Date/Time: ${analysisResult.extraction?.appointment_request?.requested_date_expression} ${analysisResult.extraction?.appointment_request?.requested_time_expression}`);

  // 6. Verify Lead Record in Database
  const leadRes = await db.query(`SELECT * FROM public.leads WHERE id = $1`, [analysisResult.leadId]);
  const lead = leadRes.rows[0];
  if (!lead) throw new Error('FAILED: Lead was not found in public.leads!');

  console.log('\nVerifying persisted Lead in DB:');
  console.log(`- Full Name: ${lead.full_name}`);
  console.log(`- Phone: ${lead.phone_e164}`);
  console.log(`- Score: ${lead.score}`);
  console.log(`- Temperature: ${lead.lead_temperature}`);
  console.log(`- Qualification Status: ${lead.qualification_status}`);
  const breakdownCount = Array.isArray(lead.metadata?.score_breakdown)
    ? lead.metadata.score_breakdown.length
    : Object.keys(lead.metadata?.score_breakdown || {}).length;
  console.log(`- Metadata Score Breakdown items: ${breakdownCount}`);

  if (lead.full_name !== 'Amit Sharma') {
    throw new Error(`Expected lead full_name Amit Sharma, got: ${lead.full_name}`);
  }
  if (!lead.score || lead.score <= 0) {
    throw new Error(`Expected positive lead score from configured rules, got: ${lead.score}`);
  }

  // 7. Verify Appointment in Database
  const apptRes = await db.query(
    `SELECT * FROM public.appointments WHERE lead_id = $1 AND call_record_id = $2`,
    [analysisResult.leadId, callId]
  );
  if (apptRes.rows.length === 0) {
    throw new Error('FAILED: Appointment was not persisted in public.appointments!');
  }
  const appt = apptRes.rows[0];
  console.log('\nVerifying persisted Appointment:');
  console.log(`- Appointment ID: ${appt.id}`);
  console.log(`- Title: ${appt.title}`);
  console.log(`- Type: ${appt.appointment_type}`);
  console.log(`- Status: ${appt.status}`);
  console.log(`- Start Time: ${appt.start_time}`);
  console.log(`- Timezone: ${appt.timezone}`);
  console.log(`- Location: ${appt.location}`);

  if (appt.status !== 'PENDING_CONFIRMATION') {
    throw new Error(`Expected appointment status PENDING_CONFIRMATION, got: ${appt.status}`);
  }
  if (appt.appointment_type !== 'SITE_VISIT') {
    throw new Error(`Expected appointment_type SITE_VISIT, got: ${appt.appointment_type}`);
  }

  // 8. Test Idempotency (Re-run analysis on the same call)
  console.log('\nTesting Idempotency: Re-running analyzeCallTranscript...');
  const rerunResult = await aiLeadAnalysisService.analyzeCallTranscript(callId);

  const allLeadsForPhone = await db.query(
    `SELECT id FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2`,
    [orgId, testPhone]
  );
  const allApptsForCall = await db.query(
    `SELECT id FROM public.appointments WHERE call_record_id = $1`,
    [callId]
  );

  console.log(`- Leads with phone ${testPhone}: ${allLeadsForPhone.rows.length} (expected: 1)`);
  console.log(`- Appointments for call ${callId}: ${allApptsForCall.rows.length} (expected: 1)`);

  if (allLeadsForPhone.rows.length !== 1) {
    throw new Error(`FAILED: Duplicate leads created! Found ${allLeadsForPhone.rows.length}`);
  }
  if (allApptsForCall.rows.length !== 1) {
    throw new Error(`FAILED: Duplicate appointments created! Found ${allApptsForCall.rows.length}`);
  }
  console.log('✓ PASS: Re-analysis is completely idempotent.');

  // Clean up test data
  console.log('\nCleaning up test fixture data...');
  await db.query(`DELETE FROM public.appointments WHERE call_record_id = $1`, [callId]);
  await db.query(`DELETE FROM public.call_records WHERE id = $1`, [callId]);
  await db.query(`DELETE FROM public.leads WHERE id = $1`, [analysisResult.leadId]);
  console.log('✓ PASS: Test data cleaned up successfully.');

  console.log('\n=== ALL ALASKA CITY VERIFICATION CHECKS PASSED ===\n');
  process.exit(0);
}

runAlaskaCityVerification().catch(err => {
  console.error('\n❌ VERIFICATION ERROR:', err);
  process.exit(1);
});
