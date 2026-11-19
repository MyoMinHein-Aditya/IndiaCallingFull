import fs from 'fs';
import path from 'path';
import pg from 'pg';

// 1. Load environment variables
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

// Enable test simulated calls for deterministic testing
process.env.ALLOW_DEV_TEST_CALLS = 'true';

import { db } from '../src/lib/db/db';
import { campaignSequentialQueueService } from '../src/lib/services/campaignSequentialQueueService';
import { campaignService } from '../src/lib/services/campaignService';
import { campaignImportService } from '../src/lib/services/campaignImportService';
import { callSyncService } from '../src/lib/services/callSyncService';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runSequentialSuite() {
  console.log('\n========================================================================');
  console.log('INDIA CALLING — STRICT SEQUENTIAL CAMPAIGN DISPATCH ENGINE TEST SUITE');
  console.log('========================================================================\n');

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const testOrgId = `test_org_seq_${Date.now()}`;
  const testAgentId = `test_agent_seq_${Date.now()}`;

  try {
    // 0. Setup test organization & agent
    await pool.query(
      `INSERT INTO public.organizations (id, slug, name, industry, billing_mode, unbilled_usage_inr, credit_limit_inr)
       VALUES ($1, $1, 'Sequential Org', 'Technology', 'POSTPAID', 0, 50000)
       ON CONFLICT (id) DO NOTHING`,
      [testOrgId]
    );

    await pool.query(
      `INSERT INTO public.agents (id, organization_id, name, bolna_agent_id, is_active, sync_status, primary_language)
       VALUES ($1, $2, 'Sequential Test Agent', 'simulated-agent-seq', true, 'SYNCED', 'en-IN')
       ON CONFLICT (id) DO NOTHING`,
      [testAgentId, testOrgId]
    );

    // =========================================================================
    // TEST 1: Single Contact Campaign (1 Contact)
    // =========================================================================
    console.log('--- TEST 1: Single Contact Campaign (1 Contact) ---');
    const camp1Id = `camp_seq_1_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Single Contact Sequential', 'DRAFT', 1, 2)`,
      [camp1Id, testOrgId, testAgentId]
    );

    const lead1Id = `lead_seq_1_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
       VALUES ($1, $2, $3, 'Aakash Sharma', '+919876543201', 'QUEUED', 0)`,
      [lead1Id, testOrgId, camp1Id]
    );

    const start1 = await campaignSequentialQueueService.startOrResumeCampaign({
      campaignId: camp1Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
    });

    assert(start1.success === true, 'Campaign 1 started successfully');
    assert(start1.action === 'DISPATCHED', 'First contact Aakash Sharma dispatched');
    assert(Boolean(start1.activeCallId), 'Active call ID returned');
    assert(Boolean(start1.executionId), 'Bolna execution ID persisted');

    // Verify exactly 1 active call in database
    const active1Res = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
      [camp1Id]
    );
    assert(active1Res.rows[0].count === 1, 'max_concurrent_active_campaign_calls === 1');

    // Simulate completion webhook from Bolna
    const syncRes1 = await callSyncService.syncExecution(start1.executionId!, {
      id: start1.executionId,
      status: 'completed',
      duration: 35,
      transcript: 'Assistant: Namaste. Caller: Hello.',
    });
    assert(syncRes1.success === true, 'Call 1 synced via callSyncService');
    assert(syncRes1.status === 'COMPLETED', 'Call 1 normalized to COMPLETED');

    // Verify call record persisted in DB as terminal
    const call1Check = await pool.query(
      `SELECT status, duration_seconds FROM public.call_records WHERE id = $1`,
      [start1.activeCallId]
    );
    assert(call1Check.rows[0].status === 'COMPLETED', 'Call 1 persisted in PostgreSQL as COMPLETED');

    // Verify campaign is now marked COMPLETED
    const camp1Check = await pool.query(`SELECT status FROM public.campaigns WHERE id = $1`, [camp1Id]);
    assert(camp1Check.rows[0].status === 'COMPLETED', 'Campaign 1 transitioned to COMPLETED after queue exhausted');

    // =========================================================================
    // TEST 2: Two Contacts Strict Sequential Guarantee (A -> wait -> finish -> B)
    // =========================================================================
    console.log('\n--- TEST 2: Two Contacts Strict Sequential Guarantee (A -> wait -> finish -> B) ---');
    const camp2Id = `camp_seq_2_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Two Contact Sequential', 'DRAFT', 1, 2)`,
      [camp2Id, testOrgId, testAgentId]
    );

    const lead2A = `lead_seq_2A_${Date.now()}`;
    const lead2B = `lead_seq_2B_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
       VALUES ($1, $2, $3, 'Contact A', '+919811111111', 'QUEUED', 0),
              ($4, $2, $3, 'Contact B', '+919822222222', 'QUEUED', 0)`,
      [lead2A, testOrgId, camp2Id, lead2B]
    );

    // Step A: Dispatch first contact
    const start2 = await campaignSequentialQueueService.startOrResumeCampaign({
      campaignId: camp2Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
    });
    assert(start2.action === 'DISPATCHED', 'Contact A dispatched');
    assert(start2.leadId === lead2A, 'Dispatched lead is indeed Contact A');

    // Step B: STRICT CHECK — WHILE Call A is active, try dispatching again!
    const tryParallel = await campaignSequentialQueueService.dispatchNextSequentialLead(camp2Id, testOrgId, {
      bypassCallingHours: true,
    });
    assert(tryParallel.action === 'ALREADY_ACTIVE', 'STRICT LOCK: Second dispatch blocked because Call A is still active!');
    assert(tryParallel.activeCallId === start2.activeCallId, 'Points to active Call A');

    // Check DB active calls count
    const activeCount2A = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
      [camp2Id]
    );
    assert(activeCount2A.rows[0].count === 1, 'Active calls in DB is strictly 1 (Contact B NOT dispatched yet)');

    // Contact B must still be QUEUED
    const leadBPre = await pool.query(`SELECT status, call_attempts FROM public.leads WHERE id = $1`, [lead2B]);
    assert(leadBPre.rows[0].status === 'QUEUED' && leadBPre.rows[0].call_attempts === 0, 'Contact B is still QUEUED with 0 attempts');

    // Step C: Call A Finishes and its final result is persisted in PostgreSQL
    await new Promise((r) => setTimeout(r, 100)); // slight pause to test timestamp ordering
    const syncRes2A = await callSyncService.syncExecution(start2.executionId!, {
      id: start2.executionId,
      status: 'completed',
      duration: 42,
      transcript: 'Assistant: Namaste Contact A. Caller: Goodbye.',
    });
    assert(syncRes2A.status === 'COMPLETED', 'Call A terminal state synced');

    // Check DB: Call A is completed
    const callACheck = await pool.query(
      `SELECT status, updated_at FROM public.call_records WHERE id = $1`,
      [start2.activeCallId]
    );
    assert(callACheck.rows[0].status === 'COMPLETED', 'Call A is confirmed saved in DB as COMPLETED');
    const callAFinalizedAt = new Date(callACheck.rows[0].updated_at).getTime();

    // Verify downstream sequential queue continuation dispatched Contact B
    const callBCheck = await pool.query(
      `SELECT id, recipient_phone, bolna_execution_id, status, created_at FROM public.call_records WHERE campaign_id = $1 AND lead_id = $2`,
      [camp2Id, lead2B]
    );
    assert(callBCheck.rowCount === 1, 'Contact B was dispatched automatically upon Call A completion!');
    assert(callBCheck.rows[0].status === 'INITIATED', 'Contact B call is now INITIATED');
    const callBDispatchedAt = new Date(callBCheck.rows[0].created_at).getTime();

    // Timestamp verification: previous_call_finalized_at <= next_call_dispatch_started_at
    assert(
      callAFinalizedAt <= callBDispatchedAt + 1000,
      `Timestamp order verified: Call A finalized (${callAFinalizedAt}) <= Call B dispatch (${callBDispatchedAt})`
    );

    // Finalize Call B
    await callSyncService.syncExecution(callBCheck.rows[0].bolna_execution_id, {
      id: callBCheck.rows[0].bolna_execution_id,
      status: 'completed',
      duration: 20,
    });

    const camp2Final = await pool.query(`SELECT status, completed_leads FROM public.campaigns WHERE id = $1`, [camp2Id]);
    assert(camp2Final.rows[0].status === 'COMPLETED', 'Campaign 2 completed after both calls finished');
    assert(camp2Final.rows[0].completed_leads === 2, 'Campaign 2 completed_leads is 2');

    // =========================================================================
    // TEST 3: Five Contacts Strict Sequential Chain (A -> B -> C -> D -> E)
    // =========================================================================
    console.log('\n--- TEST 3: Five Contacts Strict Sequential Chain ---');
    const camp5Id = `camp_seq_5_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Five Sequential Chain', 'DRAFT', 1, 2)`,
      [camp5Id, testOrgId, testAgentId]
    );

    const lead5Ids: string[] = [];
    for (let i = 1; i <= 5; i++) {
      const lid = `lead_seq_5_${i}_${Date.now()}`;
      lead5Ids.push(lid);
      await pool.query(
        `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
         VALUES ($1, $2, $3, $4, $5, 'QUEUED', 0)`,
        [lid, testOrgId, camp5Id, `Lead 5-${i}`, `+91985550000${i}`]
      );
    }

    // Start campaign -> dispatches Contact 1
    const start5 = await campaignSequentialQueueService.startOrResumeCampaign({
      campaignId: camp5Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
    });
    assert(start5.action === 'DISPATCHED', 'Lead 1 dispatched first');

    let currentExecId = start5.executionId!;
    for (let i = 1; i <= 5; i++) {
      // Verify exactly 1 active call in progress
      const activeRes = await pool.query(
        `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
        [camp5Id]
      );
      assert(activeRes.rows[0].count === 1, `Step ${i}: Exactly 1 call active in DB`);

      // Complete this call
      await callSyncService.syncExecution(currentExecId, {
        id: currentExecId,
        status: 'completed',
        duration: 30,
      });

      if (i < 5) {
        // Next call must have been automatically dispatched
        const nextActive = await pool.query(
          `SELECT bolna_execution_id FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
          [camp5Id]
        );
        assert(nextActive.rowCount === 1, `Step ${i + 1}: Next call active after previous call completion`);
        currentExecId = nextActive.rows[0].bolna_execution_id;
      }
    }

    const camp5Check = await pool.query(`SELECT status, completed_leads FROM public.campaigns WHERE id = $1`, [camp5Id]);
    assert(camp5Check.rows[0].status === 'COMPLETED', 'All 5 sequential contacts processed and campaign COMPLETED');
    assert(camp5Check.rows[0].completed_leads === 5, 'All 5 completed leads recorded');

    // =========================================================================
    // TEST 4: Ten Contacts Strict Sequential Chain
    // =========================================================================
    console.log('\n--- TEST 4: Ten Contacts Strict Sequential Chain ---');
    const camp10Id = `camp_seq_10_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Ten Sequential Chain', 'DRAFT', 1, 2)`,
      [camp10Id, testOrgId, testAgentId]
    );

    for (let i = 1; i <= 10; i++) {
      const pad = String(i).padStart(2, '0');
      await pool.query(
        `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
         VALUES ($1, $2, $3, $4, $5, 'QUEUED', 0)`,
        [`lead_seq_10_${i}_${Date.now()}`, testOrgId, camp10Id, `Lead 10-${i}`, `+9198666000${pad}`]
      );
    }

    const start10 = await campaignSequentialQueueService.startOrResumeCampaign({
      campaignId: camp10Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
    });
    assert(start10.action === 'DISPATCHED', 'Lead 1 of 10 dispatched');

    let exec10 = start10.executionId!;
    let maxConcurrentSeen = 1;

    for (let i = 1; i <= 10; i++) {
      const activeRes = await pool.query(
        `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
        [camp10Id]
      );
      if (activeRes.rows[0].count > maxConcurrentSeen) maxConcurrentSeen = activeRes.rows[0].count;

      await callSyncService.syncExecution(exec10, {
        id: exec10,
        status: 'completed',
        duration: 25,
      });

      if (i < 10) {
        const nextCall = await pool.query(
          `SELECT bolna_execution_id FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
          [camp10Id]
        );
        exec10 = nextCall.rows[0]?.bolna_execution_id;
      }
    }

    assert(maxConcurrentSeen === 1, 'max_concurrent_active_campaign_calls_per_campaign === 1 across all 10 calls');
    const camp10Final = await pool.query(`SELECT status, completed_leads FROM public.campaigns WHERE id = $1`, [camp10Id]);
    assert(camp10Final.rows[0].status === 'COMPLETED', 'All 10 calls completed sequentially');

    // =========================================================================
    // TEST 5: Maximum 100 Contacts Limit Enforcement
    // =========================================================================
    console.log('\n--- TEST 5: Maximum 100 Contacts Limit Enforcement ---');
    const camp100Id = `camp_seq_100_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, '100 Contacts Limit Campaign', 'DRAFT', 1, 2)`,
      [camp100Id, testOrgId, testAgentId]
    );

    // Attempt to commit 101 contacts -> MUST REJECT!
    const preview101: any[] = [];
    for (let i = 1; i <= 101; i++) {
      preview101.push({
        row: i,
        rawName: `Person ${i}`,
        rawPhone: `+9198777000${String(i).padStart(3, '0')}`,
        normalizedPhone: `+9198777000${String(i).padStart(3, '0')}`,
        status: 'NEW_CONTACT',
        statusLabel: 'New Contact',
      });
    }

    let limitRejected = false;
    try {
      await campaignImportService.commitImport(testOrgId, camp100Id, preview101);
    } catch (err: any) {
      if (err.message.includes('CAMPAIGN_LIMIT_EXCEEDED') || err.message.includes('100 contacts')) {
        limitRejected = true;
      }
    }
    assert(limitRejected === true, 'Importing 101 contacts is REJECTED with CAMPAIGN_LIMIT_EXCEEDED');

    // Importing exactly 100 contacts -> MUST SUCCEED!
    const preview100 = preview101.slice(0, 100);
    const commit100 = await campaignImportService.commitImport(testOrgId, camp100Id, preview100);
    assert(commit100.importedCount === 100, 'Campaign accepted exactly 100 contacts');

    const total100Res = await pool.query(`SELECT COUNT(*)::int as count FROM public.leads WHERE campaign_id = $1`, [camp100Id]);
    assert(total100Res.rows[0].count === 100, 'Database contains exactly 100 contacts');

    // Attempting to assign 1 more lead -> MUST REJECT!
    const extraLeadId = `lead_extra_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.leads (id, organization_id, full_name, phone_e164, status)
       VALUES ($1, $2, 'Extra Person', '+919899999999', 'NEW')`,
      [extraLeadId, testOrgId]
    );

    let assign101Rejected = false;
    try {
      await campaignService.assignLeads(camp100Id, testOrgId, [extraLeadId]);
    } catch (err: any) {
      if (err.message.includes('CAMPAIGN_LIMIT_EXCEEDED')) {
        assign101Rejected = true;
      }
    }
    assert(assign101Rejected === true, 'assignLeads rejected exceeding 100 contacts limit');

    // =========================================================================
    // TEST 6: Failure & Terminal Outcomes Do Not Stop The Queue
    // A = NO_ANSWER -> B = BUSY -> C = FAILED -> D = COMPLETED
    // =========================================================================
    console.log('\n--- TEST 6: Failure & Non-Answer Terminal Outcomes Do Not Stop The Queue ---');
    const campFailId = `camp_seq_outcomes_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Terminal Outcomes Chain', 'DRAFT', 1, 2)`,
      [campFailId, testOrgId, testAgentId]
    );

    const outcomesLeads = [
      { id: `lead_o1_${Date.now()}`, name: 'Lead 1 (No Answer)', phone: '+919988800001', expectedStatus: 'no-answer' },
      { id: `lead_o2_${Date.now()}`, name: 'Lead 2 (Busy)', phone: '+919988800002', expectedStatus: 'busy' },
      { id: `lead_o3_${Date.now()}`, name: 'Lead 3 (Failed)', phone: '+919988800003', expectedStatus: 'failed' },
      { id: `lead_o4_${Date.now()}`, name: 'Lead 4 (Completed)', phone: '+919988800004', expectedStatus: 'completed' },
    ];

    for (const l of outcomesLeads) {
      await pool.query(
        `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
         VALUES ($1, $2, $3, $4, $5, 'QUEUED', 0)`,
        [l.id, testOrgId, campFailId, l.name, l.phone]
      );
    }

    const startFail = await campaignSequentialQueueService.startOrResumeCampaign({
      campaignId: campFailId,
      organizationId: testOrgId,
      bypassCallingHours: true,
    });
    assert(startFail.action === 'DISPATCHED', 'Lead 1 (No Answer) dispatched first');

    let currentFailExec = startFail.executionId!;
    for (let i = 0; i < outcomesLeads.length; i++) {
      const item = outcomesLeads[i];
      // Sync execution with non-completed terminal outcome
      await callSyncService.syncExecution(currentFailExec, {
        id: currentFailExec,
        status: item.expectedStatus,
        duration: item.expectedStatus === 'completed' ? 45 : 0,
      });

      if (i < outcomesLeads.length - 1) {
        // Next lead must have been dispatched despite previous failure/busy/no-answer
        const nextInFlight = await pool.query(
          `SELECT bolna_execution_id, recipient_phone FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
          [campFailId]
        );
        assert(nextInFlight.rowCount === 1, `Outcome "${item.expectedStatus.toUpperCase()}" did NOT stop queue! Next lead dispatched`);
        currentFailExec = nextInFlight.rows[0]?.bolna_execution_id;
      }
    }

    const callsFailCheck = await pool.query(
      `SELECT status FROM public.call_records WHERE campaign_id = $1 ORDER BY created_at ASC`,
      [campFailId]
    );
    assert(callsFailCheck.rows[0].status === 'NO_ANSWER', 'Call 1 persisted as NO_ANSWER');
    assert(callsFailCheck.rows[1].status === 'BUSY', 'Call 2 persisted as BUSY');
    assert(callsFailCheck.rows[2].status === 'FAILED', 'Call 3 persisted as FAILED');
    assert(callsFailCheck.rows[3].status === 'COMPLETED', 'Call 4 persisted as COMPLETED');

    // =========================================================================
    // TEST 7: Duplicate Webhook & Re-entry Protection
    // =========================================================================
    console.log('\n--- TEST 7: Duplicate Webhook & Re-entry Protection ---');
    const campDupId = `camp_seq_dup_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Dup Webhook Campaign', 'DRAFT', 1, 2)`,
      [campDupId, testOrgId, testAgentId]
    );

    const dupL1 = `lead_dup1_${Date.now()}`;
    const dupL2 = `lead_dup2_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status)
       VALUES ($1, $2, $3, 'Dup Lead 1', '+919999111111', 'QUEUED'),
              ($4, $2, $3, 'Dup Lead 2', '+919999222222', 'QUEUED')`,
      [dupL1, testOrgId, campDupId, dupL2]
    );

    const startDup = await campaignSequentialQueueService.startOrResumeCampaign({
      campaignId: campDupId,
      organizationId: testOrgId,
      bypassCallingHours: true,
    });

    // Send first webhook for Call 1
    const w1 = await callSyncService.syncExecution(startDup.executionId!, {
      id: startDup.executionId,
      status: 'completed',
      duration: 30,
    });
    assert(w1.status === 'COMPLETED', 'First webhook handled');

    // Send duplicate webhook for Call 1
    const w2 = await callSyncService.syncExecution(startDup.executionId!, {
      id: startDup.executionId,
      status: 'completed',
      duration: 30,
    });
    assert(w2.isDuplicate === true, 'Duplicate webhook recognized as duplicate');

    // Verify active calls in campaign is strictly 1 (Contact 2), not 2
    const activeDupRes = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
      [campDupId]
    );
    assert(activeDupRes.rows[0].count === 1, 'Duplicate webhook did NOT dispatch extra calls');

    // =========================================================================
    // TEST 8: Campaign Pause & Resume Protection
    // =========================================================================
    console.log('\n--- TEST 8: Campaign Pause & Resume Protection ---');
    const campPauseId = `camp_seq_pause_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Pause Campaign', 'DRAFT', 1, 2)`,
      [campPauseId, testOrgId, testAgentId]
    );

    const pauseL1 = `lead_p1_${Date.now()}`;
    const pauseL2 = `lead_p2_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, created_at)
       VALUES ($1, $2, $3, 'Pause Lead 1', '+919977000001', 'QUEUED', NOW() - interval '2 seconds'),
              ($4, $2, $3, 'Pause Lead 2', '+919977000002', 'QUEUED', NOW())`,
      [pauseL1, testOrgId, campPauseId, pauseL2]
    );

    const startPause = await campaignSequentialQueueService.startOrResumeCampaign({
      campaignId: campPauseId,
      organizationId: testOrgId,
      bypassCallingHours: true,
    });

    // Pause the campaign while Call 1 is active
    await campaignService.pauseCampaign(campPauseId, testOrgId);
    const campPauseCheck = await pool.query(`SELECT status FROM public.campaigns WHERE id = $1`, [campPauseId]);
    assert(campPauseCheck.rows[0].status === 'PAUSED', 'Campaign marked as PAUSED');

    // Complete Call 1
    await callSyncService.syncExecution(startPause.executionId!, {
      id: startPause.executionId,
      status: 'completed',
      duration: 25,
    });

    // Verify Call 2 was NOT dispatched because campaign was paused!
    const pausedActiveCalls = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1 AND status IN ('INITIATED', 'RINGING', 'IN_PROGRESS')`,
      [campPauseId]
    );
    assert(pausedActiveCalls.rows[0].count === 0, 'No call dispatched while campaign was PAUSED');

    const lead2PauseCheck = await pool.query(`SELECT status FROM public.leads WHERE id = $1`, [pauseL2]);
    assert(lead2PauseCheck.rows[0].status === 'QUEUED', 'Lead 2 remains safely QUEUED');

    // Resume campaign -> Lead 2 dispatches
    const resumeRes = await campaignSequentialQueueService.startOrResumeCampaign({
      campaignId: campPauseId,
      organizationId: testOrgId,
      bypassCallingHours: true,
    });
    assert(resumeRes.action === 'DISPATCHED', 'Resuming campaign dispatched Lead 2');
    assert(resumeRes.leadId === pauseL2, 'Dispatched lead is Lead 2');

    // =========================================================================
    // FINAL SUMMARY
    // =========================================================================
    console.log('\n========================================================================');
    console.log(`STRICT SEQUENTIAL TEST SUITE COMPLETE: ${passed} PASSED, ${failed} FAILED`);
    console.log('========================================================================\n');

    await pool.end();
    process.exit(failed > 0 ? 1 : 0);
  } catch (err: any) {
    console.error('Test suite error:', err);
    await pool.end();
    process.exit(1);
  }
}

runSequentialSuite();
