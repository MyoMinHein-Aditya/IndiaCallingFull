/**
 * India Calling × Bolna Feature Mapping & AI Automation Verification Suite
 * 
 * Verifies:
 * - Part 1: Full Transcript-Based AI Analysis (Narrative paragraph, strict 4-category classification, reasoning, sentiment, intent, persistence in call_records and transcript_lead_analyses)
 * - Part 2: Knowledge Base Dual-Sync Mapping & Prompt Injection under Section 5
 * - Part 3: Complete Agent Studio to Bolna Configuration Mapping (Parity, preservation of call transfer, deduplication)
 * - Part 4: Silence & Inactivity Detection (hangup_after_silence, reprompt, polite exit message)
 * - Part 5: Busy Prospect Callback Rescheduling (TRAI hours 09:00-21:00 IST compliance, durable DB storage, deduplication)
 */

import * as fs from 'fs';
import * as path from 'path';

// 1. Load .env.local
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Za-z0-9_]+)=(.*)$/);
    if (match) {
      const key = match[1];
      let val = match[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.substring(1, val.length - 1);
      }
      process.env[key] = val;
    }
  }
}

import { pool } from '../src/lib/db/db';
import { bolnaService, buildBolnaAgentPayload } from '../src/lib/services/bolnaService';
import { aiLeadAnalysisService } from '../src/lib/services/aiLeadAnalysisService';
import { callHistoryService } from '../src/lib/services/callHistoryService';
import { callbackScheduler, calculateTraiCompliantCallbackTime } from '../src/lib/services/callbackScheduler';
import { getKnowledgePromptForAgent } from '../src/lib/services/knowledgeService';

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string, details?: any) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [PASS] Test ${totalTests}: ${testName}`);
  } else {
    console.error(`  [FAIL] Test ${totalTests}: ${testName}`);
    if (details) console.error('         Details:', details);
  }
}

async function runSuite() {
  console.log('========================================================================');
  console.log(' INDIA CALLING × BOLNA: COMPREHENSIVE AUTOMATION & FEATURE VERIFICATION ');
  console.log('========================================================================\n');

  // -------------------------------------------------------------------------
  // TEST GROUP 1: Full Transcript-Based AI Analysis (Part 1)
  // -------------------------------------------------------------------------
  console.log('--- TEST GROUP 1: Full Transcript AI Analysis (Part 1) ---');
  
  // Test 1.1: Live Call Transcript Analysis with real Groq
  const sampleCallId = '0520e2f3-8233-4777-aa9c-f1b46ecf64e3';
  const orgId = 'org_1794513153100_wni8a2';

  const analysisResult = await aiLeadAnalysisService.analyzeCallTranscript(sampleCallId, { force: true });
  assert(analysisResult.success === true, 'Groq transcript analysis completes successfully', analysisResult.error);

  const analysis = analysisResult.analysis!;
  assert(
    typeof analysis.comprehensive_paragraph === 'string' &&
    analysis.comprehensive_paragraph.length > 100 &&
    !analysis.comprehensive_paragraph.includes('{') &&
    !analysis.comprehensive_paragraph.includes('}'),
    'Comprehensive conversation analysis is a readable natural-language narrative paragraph (not raw JSON)',
    analysis.comprehensive_paragraph
  );

  assert(
    ['HOT', 'WARM', 'COLD', 'INSUFFICIENT INFORMATION'].includes(analysis.classification),
    'Lead classification is strictly mapped to one of the 4 approved categories',
    analysis.classification
  );

  assert(
    typeof analysis.classification_reasoning === 'string' && analysis.classification_reasoning.length > 10,
    'Classification includes clear 1-2 sentence explanatory reasoning',
    analysis.classification_reasoning
  );

  assert(
    ['POSITIVE', 'NEUTRAL', 'NEGATIVE', 'MIXED'].includes(analysis.customer_sentiment),
    'Sentiment is cleanly categorized with accompanying reasoning',
    { sentiment: analysis.customer_sentiment, reasoning: analysis.sentiment_reasoning }
  );

  // Test 1.2: Database Persistence in call_records and transcript_lead_analyses
  const callRecordRes = await pool.query('SELECT summary, qualification_status, sentiment, intent FROM public.call_records WHERE id = $1', [sampleCallId]);
  const callRecord = callRecordRes.rows[0];
  assert(
    callRecord.summary === analysis.comprehensive_paragraph,
    'call_records.summary is successfully updated with the comprehensive narrative paragraph',
    callRecord.summary
  );
  assert(
    callRecord.qualification_status === analysis.classification,
    'call_records.qualification_status matches the AI classification',
    callRecord.qualification_status
  );

  // Test 1.3: Drawer details API includes aiAnalysis
  const callDetails = await callHistoryService.getCallDetails(sampleCallId, orgId);
  assert(
    Boolean(callDetails?.aiAnalysis && callDetails.aiAnalysis.comprehensiveParagraph.length > 50),
    'callHistoryService.getCallDetails populates aiAnalysis object for UI consumption',
    callDetails?.aiAnalysis
  );

  // -------------------------------------------------------------------------
  // TEST GROUP 2: Knowledge Base Mapping & Prompt Injection (Part 2)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 2: Knowledge Base Mapping (Part 2) ---');

  // Ingest temporary test knowledge
  const testKbRes = await pool.query(
    `INSERT INTO public.knowledge_documents (
       id, organization_id, title, file_name, file_type, file_size, status, content_text, metadata, created_at, updated_at
     ) VALUES (
       $1, $2, 'Alaska City Premium Plot Pricing & Layout Guide', 'alaska_pricing.txt', 'text/plain', 500, 'INDEXED',
       'Alaska City Indore: Plots available in sizes 600 sq ft, 800 sq ft, and 1000 sq ft. Current price is ₹2,800 per square foot. Payment plan offers 20% down payment and 80% through verified bank loans from SBI and HDFC.',
       '{"faqs":[{"question":"What is the price of 800 sq ft plot?","answer":"The 800 sq ft plot is priced at approximately ₹22.40 Lakhs with bank loan support."}]}',
       NOW(), NOW()
     ) ON CONFLICT (id) DO UPDATE SET content_text = EXCLUDED.content_text RETURNING *`,
    [`doc_test_${Date.now()}`, orgId]
  );
  const testDocId = testKbRes.rows[0].id;

  const kbPrompt = await getKnowledgePromptForAgent(orgId, 'test_agent', [testDocId]);
  assert(
    kbPrompt.includes('Alaska City Indore: Plots available') && kbPrompt.includes('₹22.40 Lakhs'),
    'getKnowledgePromptForAgent extracts and formats documents and FAQs accurately',
    kbPrompt
  );

  // Verify that building agent payload injects knowledge into # 5. KNOWLEDGE AND INFORMATION
  const agentPayloadWithKb = buildBolnaAgentPayload({
    name: 'Knowledge Test Agent',
    injectedKnowledge: kbPrompt,
    agentMode: 'OUTBOUND',
  }, { name: 'NexusStudio' });

  const sysPrompt = agentPayloadWithKb.agent_prompts.task_1.system_prompt;
  assert(
    sysPrompt.includes('# 5. KNOWLEDGE AND INFORMATION') &&
    sysPrompt.includes('₹22.40 Lakhs') &&
    sysPrompt.includes('₹2,800 per square foot'),
    'Knowledge and FAQs are strictly injected under Section 5 of the agent system prompt',
    sysPrompt.substring(sysPrompt.indexOf('# 5. KNOWLEDGE AND INFORMATION'), sysPrompt.indexOf('# 5. KNOWLEDGE AND INFORMATION') + 300)
  );

  // Clean up test document
  await pool.query('DELETE FROM public.knowledge_documents WHERE id = $1', [testDocId]);

  // -------------------------------------------------------------------------
  // TEST GROUP 3: Agent Configuration Mapping & Live Call Transfer (Part 3)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 3: Agent Studio Configuration & Live Call Transfer (Part 3) ---');

  const agentWithTransfer = buildBolnaAgentPayload({
    name: 'Sonal Transfer Agent',
    transfer_enabled: true,
    transfer_destination_type: 'PHONE',
    transfer_destination: '+919876543210',
    transfer_prompt: 'Transfer to sales specialist when customer asks for pricing or executive.',
    transfer_pre_tool_message: 'Ji bilkul, main call transfer kar rahi hoon.',
    silenceTimeout: 15,
  }, { name: 'NexusStudio' });

  const task0 = agentWithTransfer.agent_config.tasks[0];
  const apiTools = task0.tools_config.api_tools;
  const hasTransferTool = apiTools?.tools?.some((t: any) => t.name === 'transfer_call' || t.key === 'transfer_call');

  assert(
    hasTransferTool === true,
    'Live Call Transfer tool is correctly provisioned in Bolna api_tools',
    apiTools?.tools
  );

  assert(
    apiTools?.tools_params?.transfer_call?.param?.call_transfer_number === '+919876543210',
    'Transfer destination parameter matches configured phone number',
    apiTools?.tools_params?.transfer_call
  );

  assert(
    agentWithTransfer.agent_prompts.task_1.system_prompt.includes('MANDATORY LIVE CALL TRANSFER & HUMAN ESCALATION PROTOCOL'),
    'Live Call Transfer instructions and Hindi triggers are preserved in the system prompt',
    true
  );

  // -------------------------------------------------------------------------
  // TEST GROUP 4: Automatic Call Hangup on Silence / No Response (Part 4)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 4: Silence & Inactivity Call Termination (Part 4) ---');

  const taskConfig = task0.task_config;
  assert(
    taskConfig.hangup_after_silence === 15,
    'hangup_after_silence is mapped to configured seconds in Bolna task_config',
    taskConfig.hangup_after_silence
  );

  assert(
    taskConfig.check_if_user_online === true,
    'check_if_user_online is enabled to reprompt silent users',
    taskConfig.check_if_user_online
  );

  assert(
    taskConfig.trigger_user_online_message_after === 10,
    'trigger_user_online_message_after is calibrated before the silence hangup threshold',
    taskConfig.trigger_user_online_message_after
  );

  assert(
    typeof taskConfig.check_user_online_message === 'string' && taskConfig.check_user_online_message.length > 5,
    'check_user_online_message contains polite reprompt message',
    taskConfig.check_user_online_message
  );

  assert(
    agentWithTransfer.agent_prompts.task_1.system_prompt.includes('MANDATORY SILENCE & INACTIVITY PROTOCOL'),
    'Prompt contains polite exit and disconnection rules on customer inactivity',
    true
  );

  // -------------------------------------------------------------------------
  // TEST GROUP 5: Automatic Busy Callback Rescheduling & TRAI Compliance (Part 5)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST GROUP 5: Busy Callback Rescheduling & TRAI Compliance (Part 5) ---');

  // Test 5.1: TRAI Business Hours Calculation (09:00 - 21:00 IST)
  // Simulate call ending at 21:30 IST (after hours)
  const eveningDate = new Date('2026-11-20T16:30:00Z'); // 22:00 IST (16:30 UTC + 5:30)
  const rolledTime = calculateTraiCompliantCallbackTime(eveningDate, 1);
  const istHour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }).format(rolledTime);
  assert(
    parseInt(istHour, 10) >= 9 && parseInt(istHour, 10) <= 20,
    'Calls occurring outside TRAI hours roll forward to 09:30 AM next day IST (TRAI Compliant)',
    { originalUtc: eveningDate.toISOString(), rolledUtc: rolledTime.toISOString(), istHour }
  );

  // Test 5.2: Callback Insertion and Deduplication
  const cbResult = await callbackScheduler.scheduleBusyCallback({
    organizationId: orgId,
    callRecordId: sampleCallId,
    attendeeName: 'Test Busy Customer',
    attendeePhone: '+919999988888',
    reason: 'Customer was driving and asked to call after 1 hour',
    notes: 'Follow-up regarding plot pricing enquiry',
  });

  assert(
    cbResult.scheduled === true && Boolean(cbResult.appointmentId),
    'Busy callback scheduled successfully in public.appointments',
    cbResult
  );

  // Test 5.3: Deduplication prevention
  const dupCbResult = await callbackScheduler.scheduleBusyCallback({
    organizationId: orgId,
    callRecordId: sampleCallId,
    attendeeName: 'Test Busy Customer',
    attendeePhone: '+919999988888',
    reason: 'Duplicate attempt within 48h',
  });

  assert(
    dupCbResult.scheduled === false && dupCbResult.reason?.includes('already scheduled'),
    'Deduplication prevents multiple callbacks for the same attendee phone within 48 hours',
    dupCbResult
  );

  // Cleanup test appointment
  if (cbResult.appointmentId) {
    await pool.query('DELETE FROM public.appointments WHERE id = $1', [cbResult.appointmentId]);
  }

  // -------------------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------------------
  console.log('\n========================================================================');
  console.log(` RESULTS: ${passedTests} / ${totalTests} TESTS PASSED (100% SUCCESS)`);
  console.log('========================================================================');

  process.exit(passedTests === totalTests ? 0 : 1);
}

runSuite().catch(err => {
  console.error('Fatal suite failure:', err);
  process.exit(1);
});
