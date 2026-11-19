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
import { campaignService } from '../src/lib/services/campaignService';
import { bolnaService } from '../src/lib/services/bolnaService';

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

async function runTest() {
  console.log('\n===============================================================');
  console.log('INDIA CALLING — CAMPAIGN MULTI-CONTACT DISPATCH VERIFICATION');
  console.log('===============================================================\n');

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const testOrgId = `test_org_dispatch_${Date.now()}`;
  const testAgentId = `test_agent_${Date.now()}`;

  try {
    // Setup test org & test agent
    await pool.query(
      `INSERT INTO public.organizations (id, slug, name, industry, billing_mode, unbilled_usage_inr, credit_limit_inr)
       VALUES ($1, $1, 'Dispatch Test Org', 'Technology', 'POSTPAID', 0, 50000)
       ON CONFLICT (id) DO NOTHING`,
      [testOrgId]
    );

    await pool.query(
      `INSERT INTO public.agents (id, organization_id, name, bolna_agent_id, is_active, sync_status, primary_language)
       VALUES ($1, $2, 'Simulated Test Agent', 'simulated-agent-123', true, 'SYNCED', 'en-IN')
       ON CONFLICT (id) DO NOTHING`,
      [testAgentId, testOrgId]
    );

    // =========================================================================
    // SCENARIO 1: Campaign with 1 Contact
    // =========================================================================
    console.log('\n--- Scenario 1: Campaign with 1 Contact ---');
    const camp1Id = `camp_test_1_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Single Contact Campaign', 'DRAFT', 5, 2)`,
      [camp1Id, testOrgId, testAgentId]
    );

    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
       VALUES ($1, $2, $3, 'Contact Alpha', '+919876543210', 'QUEUED', 0)`,
      [`lead_1_${Date.now()}`, testOrgId, camp1Id]
    );

    const res1 = await campaignService.startOrResumeCampaign({
      campaignId: camp1Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    assert(res1.success === true, 'Campaign 1 startOrResume succeeds');
    assert(res1.dispatchedCount === 1, `Campaign 1 dispatched exactly 1 contact (got ${res1.dispatchedCount})`);
    assert(Boolean(res1.dispatched[0]?.executionId), 'Campaign 1 stores execution ID');

    const call1Check = await pool.query(
      `SELECT * FROM public.call_records WHERE campaign_id = $1`,
      [camp1Id]
    );
    assert(call1Check.rowCount === 1, 'Exactly 1 call_record created for Scenario 1');
    assert(call1Check.rows[0].status === 'INITIATED', 'Call record status is INITIATED');

    // =========================================================================
    // SCENARIO 2: Campaign with 2 Contacts (The Core Bug Check)
    // =========================================================================
    console.log('\n--- Scenario 2: Campaign with 2 Contacts (Verifying Both Dispatched) ---');
    const camp2Id = `camp_test_2_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Two Contact Campaign', 'DRAFT', 5, 2)`,
      [camp2Id, testOrgId, testAgentId]
    );

    const lead2A = `lead_2A_${Date.now()}`;
    const lead2B = `lead_2B_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
       VALUES ($1, $2, $3, 'First Contact', '+919811111111', 'QUEUED', 0),
              ($4, $2, $3, 'Second Contact', '+919822222222', 'QUEUED', 0)`,
      [lead2A, testOrgId, camp2Id, lead2B]
    );

    const res2 = await campaignService.startOrResumeCampaign({
      campaignId: camp2Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    assert(res2.success === true, 'Campaign 2 startOrResume succeeds');
    assert(res2.dispatchedCount === 2, `Campaign 2 dispatched BOTH contacts (got ${res2.dispatchedCount}/2)`);
    assert(res2.dispatched[0]?.executionId !== res2.dispatched[1]?.executionId, 'Both contacts received unique execution IDs');

    const calls2Check = await pool.query(
      `SELECT recipient_phone, bolna_execution_id, status FROM public.call_records WHERE campaign_id = $1 ORDER BY recipient_phone ASC`,
      [camp2Id]
    );
    assert(calls2Check.rowCount === 2, 'Database contains call records for BOTH contacts');
    assert(calls2Check.rows.some((r) => r.recipient_phone.includes('9811111111')), 'First contact called');
    assert(calls2Check.rows.some((r) => r.recipient_phone.includes('9822222222')), 'Second contact called (NOT stopped or stuck)');

    const leads2Check = await pool.query(
      `SELECT status, call_attempts FROM public.leads WHERE campaign_id = $1`,
      [camp2Id]
    );
    assert(leads2Check.rows.every((l) => l.status === 'CONTACTED' && l.call_attempts === 1), 'Both leads marked CONTACTED with call_attempts = 1');

    // =========================================================================
    // SCENARIO 3: Campaign with 5 Contacts
    // =========================================================================
    console.log('\n--- Scenario 3: Campaign with 5 Contacts ---');
    const camp5Id = `camp_test_5_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Five Contact Campaign', 'DRAFT', 5, 2)`,
      [camp5Id, testOrgId, testAgentId]
    );

    for (let i = 1; i <= 5; i++) {
      await pool.query(
        `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
         VALUES ($1, $2, $3, $4, $5, 'QUEUED', 0)`,
        [`lead_5_${i}_${Date.now()}`, testOrgId, camp5Id, `Contact 5-${i}`, `+91985000000${i}`]
      );
    }

    const res5 = await campaignService.startOrResumeCampaign({
      campaignId: camp5Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    assert(res5.dispatchedCount === 5, `Campaign 5 dispatched all 5 contacts (got ${res5.dispatchedCount}/5)`);
    const calls5Check = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1`,
      [camp5Id]
    );
    assert(calls5Check.rows[0].count === 5, 'All 5 call records saved in database');

    // =========================================================================
    // SCENARIO 4: Campaign with 10 Contacts
    // =========================================================================
    console.log('\n--- Scenario 4: Campaign with 10 Contacts ---');
    const camp10Id = `camp_test_10_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Ten Contact Campaign', 'DRAFT', 5, 2)`,
      [camp10Id, testOrgId, testAgentId]
    );

    for (let i = 1; i <= 10; i++) {
      const pad = String(i).padStart(2, '0');
      await pool.query(
        `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
         VALUES ($1, $2, $3, $4, $5, 'QUEUED', 0)`,
        [`lead_10_${i}_${Date.now()}`, testOrgId, camp10Id, `Contact 10-${i}`, `+9198600000${pad}`]
      );
    }

    const res10 = await campaignService.startOrResumeCampaign({
      campaignId: camp10Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    assert(res10.dispatchedCount === 10, `Campaign 10 dispatched all 10 contacts across batches (got ${res10.dispatchedCount}/10)`);
    const calls10Check = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1`,
      [camp10Id]
    );
    assert(calls10Check.rows[0].count === 10, 'All 10 call records saved in database');

    // =========================================================================
    // SCENARIO 5: Campaign with 25 Contacts
    // =========================================================================
    console.log('\n--- Scenario 5: Campaign with 25 Contacts ---');
    const camp25Id = `camp_test_25_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Twenty Five Contact Campaign', 'DRAFT', 5, 2)`,
      [camp25Id, testOrgId, testAgentId]
    );

    for (let i = 1; i <= 25; i++) {
      const pad = String(i).padStart(2, '0');
      await pool.query(
        `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
         VALUES ($1, $2, $3, $4, $5, 'QUEUED', 0)`,
        [`lead_25_${i}_${Date.now()}`, testOrgId, camp25Id, `Contact 25-${i}`, `+9198700000${pad}`]
      );
    }

    const res25 = await campaignService.startOrResumeCampaign({
      campaignId: camp25Id,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    assert(res25.dispatchedCount === 25, `Campaign 25 dispatched all 25 contacts across batches (got ${res25.dispatchedCount}/25)`);
    const calls25Check = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1`,
      [camp25Id]
    );
    assert(calls25Check.rows[0].count === 25, 'All 25 call records saved in database');

    // =========================================================================
    // SCENARIO 6: Mixed Invalid Contact Isolation
    // Contact 1: Valid
    // Contact 2: Invalid phone number format ("12345")
    // Contact 3: Valid
    // =========================================================================
    console.log('\n--- Scenario 6: Mixed Invalid Contact Isolation ---');
    const campMixedId = `camp_test_mixed_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Mixed Contacts Campaign', 'DRAFT', 5, 2)`,
      [campMixedId, testOrgId, testAgentId]
    );

    const leadM1 = `lead_m1_${Date.now()}`;
    const leadM2 = `lead_m2_${Date.now()}`; // INVALID
    const leadM3 = `lead_m3_${Date.now()}`;

    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
       VALUES ($1, $2, $3, 'Valid Lead 1', '+919911111111', 'QUEUED', 0),
              ($4, $2, $3, 'Invalid Phone Lead', 'invalid_phone_123', 'QUEUED', 0),
              ($5, $2, $3, 'Valid Lead 3', '+919933333333', 'QUEUED', 0)`,
      [leadM1, testOrgId, campMixedId, leadM2, leadM3]
    );

    const resMixed = await campaignService.startOrResumeCampaign({
      campaignId: campMixedId,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    assert(resMixed.dispatchedCount === 2, `2 valid contacts dispatched successfully (got ${resMixed.dispatchedCount})`);
    assert(resMixed.failedCount === 1, `1 invalid contact recorded as failed (got ${resMixed.failedCount})`);

    // Verify Contact 3 was NOT blocked by Contact 2's failure
    const leadM3Check = await pool.query(
      `SELECT status, call_attempts FROM public.leads WHERE id = $1`,
      [leadM3]
    );
    assert(leadM3Check.rows[0].status === 'CONTACTED', 'Contact 3 after the failed contact was dispatched successfully!');

    // Verify Contact 2 was marked as failed attempt with reason
    const leadM2Check = await pool.query(
      `SELECT status, call_attempts, metadata FROM public.leads WHERE id = $1`,
      [leadM2]
    );
    assert(leadM2Check.rows[0].call_attempts >= 1, 'Invalid lead call_attempts was incremented');
    assert(Boolean(leadM2Check.rows[0].metadata?.lastDispatchError), 'Invalid lead metadata stored lastDispatchError');

    const m2CallCheck = await pool.query(
      `SELECT status, termination_reason FROM public.call_records WHERE lead_id = $1`,
      [leadM2]
    );
    assert(m2CallCheck.rowCount === 1, 'Call record created for failed contact to preserve audit trail');
    assert(m2CallCheck.rows[0].status === 'FAILED', 'Call record status is FAILED');

    // =========================================================================
    // SCENARIO 7: Provider Failure in Middle (Bolna Rejection Isolation)
    // =========================================================================
    console.log('\n--- Scenario 7: Provider Failure in Middle Isolation ---');
    const campProvId = `camp_test_prov_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Provider Rejection Campaign', 'DRAFT', 5, 2)`,
      [campProvId, testOrgId, testAgentId]
    );

    const leadP1 = `lead_p1_${Date.now()}`;
    const leadP2 = `lead_p2_${Date.now()}`;
    const leadP3 = `lead_p3_${Date.now()}`;

    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
       VALUES ($1, $2, $3, 'Lead P1', '+919944444441', 'QUEUED', 0),
              ($4, $2, $3, 'Lead P2 Rejection', '+919944444442', 'QUEUED', 0),
              ($5, $2, $3, 'Lead P3', '+919944444443', 'QUEUED', 0)`,
      [leadP1, testOrgId, campProvId, leadP2, leadP3]
    );

    // Temporarily mock dispatchCall on leadP2's number to simulate provider rejection
    const origDispatchCall = bolnaService.dispatchCall.bind(bolnaService);
    let mockIntercepted: any = false;
    bolnaService.dispatchCall = async (params: any) => {
      if (params.recipientPhone.includes('9944444442')) {
        mockIntercepted = true;
        throw new Error('Bolna Call Dispatch Failed (400): Trial accounts can only make calls to verified phone numbers.');
      }
      return origDispatchCall(params);
    };

    const resProv = await campaignService.startOrResumeCampaign({
      campaignId: campProvId,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    // Restore original method
    bolnaService.dispatchCall = origDispatchCall;

    assert(mockIntercepted === true, 'Provider rejection simulation was triggered');
    assert(resProv.dispatchedCount === 2, `Contacts P1 and P3 dispatched successfully (got ${resProv.dispatchedCount})`);
    assert(resProv.failedCount === 1, `Contact P2 recorded as provider rejection failure`);

    const p3Lead = await pool.query(`SELECT status FROM public.leads WHERE id = $1`, [leadP3]);
    assert(p3Lead.rows[0].status === 'CONTACTED', 'Lead P3 was dispatched and NOT blocked by Lead P2 provider rejection');

    // =========================================================================
    // SCENARIO 8: Retryable Error and Max Attempts Protection
    // =========================================================================
    console.log('\n--- Scenario 8: Retryable Error and Max Attempts ---');
    const campRetryId = `camp_test_retry_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead, retry_delay_minutes)
       VALUES ($1, $2, $3, 'Retry Campaign', 'DRAFT', 5, 2, 60)`,
      [campRetryId, testOrgId, testAgentId]
    );

    // Lead that already had 1 attempt
    const leadR = `lead_r_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts, last_dispatched_at)
       VALUES ($1, $2, $3, 'Retry Lead Maxed', 'bad_phone', 'QUEUED', 1, NOW() - interval '90 minutes')`,
      [leadR, testOrgId, campRetryId]
    );

    await campaignService.startOrResumeCampaign({
      campaignId: campRetryId,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    const leadRCheck = await pool.query(
      `SELECT status, call_attempts FROM public.leads WHERE id = $1`,
      [leadR]
    );
    assert(leadRCheck.rows[0].call_attempts === 2, 'Call attempts incremented to max (2)');
    assert(leadRCheck.rows[0].status === 'NEEDS_REVIEW', 'Lead status transitioned to NEEDS_REVIEW after reaching max attempts');

    // =========================================================================
    // SCENARIO 9: Duplicate Contact & In-Flight Protection
    // =========================================================================
    console.log('\n--- Scenario 9: Duplicate Contact & In-Flight Protection ---');
    const campDupId = `camp_test_dup_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Duplicate Protection Campaign', 'RUNNING', 5, 2)`,
      [campDupId, testOrgId, testAgentId]
    );

    const leadD = `lead_d_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts, last_dispatched_at)
       VALUES ($1, $2, $3, 'Already Contacted Lead', '+919955555555', 'CONTACTED', 1, NOW() - interval '5 minutes')`,
      [leadD, testOrgId, campDupId]
    );

    // Insert an active call record for this lead
    await pool.query(
      `INSERT INTO public.call_records (organization_id, campaign_id, agent_id, lead_id, direction, call_type, status, recipient_phone, start_time)
       VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'IN_PROGRESS', '+919955555555', NOW())`,
      [testOrgId, campDupId, testAgentId, leadD]
    );

    const dupRes = await campaignService.startOrResumeCampaign({
      campaignId: campDupId,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    assert(dupRes.dispatchedCount === 0, 'In-flight lead is NOT re-dispatched');

    // =========================================================================
    // SCENARIO 10: Interrupted / Paused Campaign Resumes Cleanly
    // =========================================================================
    console.log('\n--- Scenario 10: Interrupted / Paused Campaign Resumes Cleanly ---');
    const campPauseId = `camp_test_pause_${Date.now()}`;
    await pool.query(
      `INSERT INTO public.campaigns (id, organization_id, agent_id, name, status, concurrency_limit, max_attempts_per_lead)
       VALUES ($1, $2, $3, 'Pause Resume Campaign', 'PAUSED', 5, 2)`,
      [campPauseId, testOrgId, testAgentId]
    );

    const leadPA = `lead_pa_${Date.now()}`; // already contacted
    const leadPB = `lead_pb_${Date.now()}`; // uncontacted pending lead

    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts, last_dispatched_at)
       VALUES ($1, $2, $3, 'Already Finished Contact', '+919966666661', 'CONTACTED', 1, NOW() - interval '10 minutes')`,
      [leadPA, testOrgId, campPauseId]
    );
    await pool.query(
      `INSERT INTO public.call_records (organization_id, campaign_id, agent_id, lead_id, direction, call_type, status, recipient_phone, start_time)
       VALUES ($1, $2, $3, $4, 'OUTBOUND', 'CAMPAIGN', 'COMPLETED', '+919966666661', NOW() - interval '10 minutes')`,
      [testOrgId, campPauseId, testAgentId, leadPA]
    );

    await pool.query(
      `INSERT INTO public.leads (id, organization_id, campaign_id, full_name, phone_e164, status, call_attempts)
       VALUES ($1, $2, $3, 'Remaining Contact', '+919966666662', 'QUEUED', 0)`,
      [leadPB, testOrgId, campPauseId]
    );

    const resumeRes = await campaignService.startOrResumeCampaign({
      campaignId: campPauseId,
      organizationId: testOrgId,
      bypassCallingHours: true,
      dispatchAllEligible: true,
    });

    assert(resumeRes.dispatchedCount === 1, `Only the remaining uncontacted contact was dispatched (got ${resumeRes.dispatchedCount})`);
    assert(resumeRes.dispatched[0]?.leadId === leadPB, 'Dispatched lead is indeed the pending contact');

    const totalCallsPaused = await pool.query(
      `SELECT COUNT(*)::int as count FROM public.call_records WHERE campaign_id = $1`,
      [campPauseId]
    );
    assert(totalCallsPaused.rows[0].count === 2, 'Total 2 call records in campaign (1 prior + 1 resumed)');

    // =========================================================================
    // FINAL SUMMARY
    // =========================================================================
    console.log('\n===============================================================');
    console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
    console.log('===============================================================\n');

    await pool.end();
    process.exit(failed > 0 ? 1 : 0);
  } catch (err: any) {
    console.error('Test suite error:', err);
    await pool.end();
    process.exit(1);
  }
}

runTest();
