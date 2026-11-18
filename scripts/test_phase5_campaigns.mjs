import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

process.env.ALLOW_DEV_TEST_CALLS = 'true';

test('Phase 5 Verification: Client Campaign Management & Batch Calling', async (t) => {
  const client = new Client({ connectionString });
  await client.connect();

  const { campaignService } = await import('../src/lib/services/campaignService.ts');
  const { leadService } = await import('../src/lib/services/leadService.ts');

  // Fetch two existing organizations from database
  const orgsRes = await client.query(`SELECT id, name FROM public.organizations ORDER BY created_at ASC LIMIT 2;`);
  assert.ok(orgsRes.rows.length >= 1, 'Must have at least one organization in DB');
  const org1Id = orgsRes.rows[0].id;
  const org2Id = orgsRes.rows[1]?.id || 'org_test_secondary_isolation';

  if (!orgsRes.rows[1]) {
    await client.query(`
      INSERT INTO public.organizations (id, name, slug, industry, display_name)
      VALUES ($1, 'Secondary Org', 'secondary-org-camp', 'REAL_ESTATE', 'Secondary Org')
      ON CONFLICT (id) DO NOTHING;
    `, [org2Id]);
  }

  // Create an authorized AI Agent for Org 1
  const agentRes = await client.query(`
    INSERT INTO public.agents (
      organization_id, name, agent_type, is_active, sync_status, primary_language, bolna_agent_id
    ) VALUES ($1, 'Campaign Assistant Swara', 'sales', true, 'SYNCED', 'hi-IN', 'bolna_test_agent_123')
    RETURNING id;
  `, [org1Id]);
  const agent1Id = agentRes.rows[0].id;

  // Clean previous test campaigns and leads for clean test run
  await client.query(`DELETE FROM public.campaigns WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.leads WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);

  let createdCampaignId = '';

  await t.test('1. Campaign Creation with Authorized Agent, Schedule & Retry Policies', async () => {
    const campaign = await campaignService.createCampaign({
      organizationId: org1Id,
      name: 'Diwali Real Estate Outreach 2026',
      agentId: agent1Id,
      scheduleType: 'IMMEDIATE',
      callingDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
      dailyStartTime: '10:00',
      dailyEndTime: '19:00',
      concurrencyLimit: 4,
      maxAttemptsPerLead: 3,
      retryDelayMinutes: 30,
      retryOnUnanswered: true,
      retryOnBusy: true,
      retryOnFailed: false,
    });

    assert.ok(campaign.id);
    assert.equal(campaign.name, 'Diwali Real Estate Outreach 2026');
    assert.equal(campaign.agent_id, agent1Id);
    assert.equal(campaign.status, 'DRAFT');
    assert.equal(campaign.concurrency_limit, 4);
    assert.equal(campaign.max_attempts_per_lead, 3);
    assert.equal(campaign.retry_delay_minutes, 30);
    assert.deepEqual(campaign.calling_days, ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY']);

    createdCampaignId = campaign.id;

    // Cross-tenant agent assignment check: assigning org2's agent to org1 must fail
    await assert.rejects(
      async () => {
        await campaignService.createCampaign({
          organizationId: org2Id,
          name: 'Hacked Agent Campaign',
          agentId: agent1Id, // Belongs to org1
        });
      },
      /Assigned AI agent not found or unauthorized/
    );
  });

  await t.test('2. Campaign Details Update (Schedule & Retry Policy)', async () => {
    const updated = await campaignService.updateCampaign(createdCampaignId, org1Id, {
      concurrencyLimit: 6,
      maxAttemptsPerLead: 2,
      retryDelayMinutes: 45,
      callingDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
    });

    assert.equal(updated.concurrency_limit, 6);
    assert.equal(updated.max_attempts_per_lead, 2);
    assert.equal(updated.retry_delay_minutes, 45);
    assert.equal(updated.calling_days.length, 6);
  });

  await t.test('3. Assign Leads & Prevent Duplicate Assignment', async () => {
    // Create 3 test leads in Org 1
    const lead1 = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'Aarav Mehta',
      phone: '9811223301',
      qualificationStatus: 'WARM',
      consentStatus: 'CONSENT_GRANTED',
    });

    const lead2 = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'Bhavna Sharma',
      phone: '9811223302',
      qualificationStatus: 'HOT',
      consentStatus: 'CONSENT_GRANTED',
    });

    const lead3 = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'Chirag Dave',
      phone: '9811223303',
      qualificationStatus: 'UNQUALIFIED',
      consentStatus: 'CONSENT_GRANTED',
    });

    // Assign leads 1 and 2 to the campaign
    const assignResult = await campaignService.assignLeads(
      createdCampaignId,
      org1Id,
      [lead1.id, lead2.id]
    );

    assert.equal(assignResult.assignedCount, 2);

    // Verify campaign details reflect assigned leads
    const details = await campaignService.getCampaignDetails(createdCampaignId, org1Id);
    assert.equal(details.stats.totalLeads, 2);
    assert.equal(details.stats.pendingLeads, 2);
    assert.equal(details.stats.completedLeads, 0);

    // Re-assigning lead1 should be idempotent without duplicate rows
    const reassign = await campaignService.assignLeads(
      createdCampaignId,
      org1Id,
      [lead1.id]
    );
    assert.equal(reassign.assignedCount, 1);
    const detailsAfter = await campaignService.getCampaignDetails(createdCampaignId, org1Id);
    assert.equal(detailsAfter.stats.totalLeads, 2);

    // Assign lead 3 as well
    await campaignService.assignLeads(createdCampaignId, org1Id, [lead3.id]);
    const details3 = await campaignService.getCampaignDetails(createdCampaignId, org1Id);
    assert.equal(details3.stats.totalLeads, 3);
  });

  await t.test('4. Start Campaign & Lead-to-Call Dispatch Orchestration', async () => {
    // Start campaign dispatch with bypassCallingHours for deterministic test
    const startRes = await campaignService.startOrResumeCampaign({
      campaignId: createdCampaignId,
      organizationId: org1Id,
      bypassCallingHours: true,
    });

    assert.ok(startRes.success);
    assert.equal(startRes.campaignStatus, 'RUNNING');
    assert.ok(startRes.dispatchedCount > 0, 'Should dispatch candidate leads');

    // Verify campaign is now RUNNING
    const details = await campaignService.getCampaignDetails(createdCampaignId, org1Id);
    assert.equal(details.campaign.status, 'RUNNING');
    assert.ok(details.stats.totalCalls >= startRes.dispatchedCount);

    // Verify call records were created and linked to the campaign
    const callsRes = await client.query(
      `SELECT * FROM public.call_records WHERE campaign_id = $1`,
      [createdCampaignId]
    );
    assert.ok(callsRes.rowCount >= startRes.dispatchedCount);
    assert.equal(callsRes.rows[0].call_type, 'CAMPAIGN');
    assert.equal(callsRes.rows[0].direction, 'OUTBOUND');

    // Verify lead attempts were incremented
    const leadsRes = await client.query(
      `SELECT id, call_attempts, status, last_dispatched_at FROM public.leads WHERE campaign_id = $1`,
      [createdCampaignId]
    );
    assert.ok(leadsRes.rows.every((l) => l.call_attempts >= 1));
    assert.ok(leadsRes.rows.every((l) => l.last_dispatched_at !== null));
  });

  await t.test('5. Duplicate Dispatch & Concurrency Protection', async () => {
    // Immediate subsequent dispatch should NOT dispatch the same leads because they are in-flight / waiting for retry delay
    const duplicateDispatch = await campaignService.startOrResumeCampaign({
      campaignId: createdCampaignId,
      organizationId: org1Id,
      bypassCallingHours: true,
    });

    assert.equal(duplicateDispatch.dispatchedCount, 0, 'Must prevent duplicate dispatch for in-flight/recent leads');
  });

  await t.test('6. Consent and Suppression Enforcement (DNC & REVOKED)', async () => {
    // Add a DNC lead to campaign
    const dncLead = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'DNC Prospect',
      phone: '9811223399',
      status: 'DNC',
      campaignId: createdCampaignId,
    });

    // Add a REVOKED consent lead
    const revokedLead = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'Revoked Consent Prospect',
      phone: '9811223388',
      consentStatus: 'REVOKED',
      campaignId: createdCampaignId,
    });

    // Verify candidate query ignores DNC and REVOKED leads
    const candidatesRes = await client.query(`
      SELECT id, full_name, status, consent_status 
      FROM public.leads 
      WHERE campaign_id = $1 AND (status = 'DNC' OR consent_status = 'REVOKED')
    `, [createdCampaignId]);

    assert.equal(candidatesRes.rowCount, 2);

    // Attempt dispatch with retry delay simulated
    await client.query(`UPDATE public.leads SET last_dispatched_at = NOW() - interval '2 hours' WHERE id IN ($1, $2)`, [dncLead.id, revokedLead.id]);
    
    // Attempting dispatch must NOT pick up DNC or REVOKED leads
    const dispatchAttempt = await campaignService.startOrResumeCampaign({
      campaignId: createdCampaignId,
      organizationId: org1Id,
      bypassCallingHours: true,
    });

    const callDnc = await client.query(
      `SELECT id FROM public.call_records WHERE lead_id IN ($1, $2)`,
      [dncLead.id, revokedLead.id]
    );
    assert.equal(callDnc.rowCount, 0, 'No call must ever be dispatched to DNC or REVOKED leads');
  });

  await t.test('7. Campaign Pause, Resume and Cancel Lifecycle', async () => {
    // Pause
    const paused = await campaignService.pauseCampaign(createdCampaignId, org1Id);
    assert.equal(paused.status, 'PAUSED');

    // Cancel
    const cancelled = await campaignService.cancelCampaign(createdCampaignId, org1Id);
    assert.equal(cancelled.status, 'CANCELLED');
  });

  await t.test('8. Multi-Tenant Isolation Enforcement', async () => {
    // Org 2 trying to view Org 1 campaign must fail
    await assert.rejects(
      async () => {
        await campaignService.getCampaignDetails(createdCampaignId, org2Id);
      },
      /Campaign not found or unauthorized/
    );

    // Org 2 trying to update Org 1 campaign must fail
    await assert.rejects(
      async () => {
        await campaignService.updateCampaign(createdCampaignId, org2Id, { name: 'Compromised' });
      },
      /Campaign not found or unauthorized/
    );

    // Org 2 trying to start Org 1 campaign must fail
    await assert.rejects(
      async () => {
        await campaignService.startOrResumeCampaign({
          campaignId: createdCampaignId,
          organizationId: org2Id,
        });
      },
      /Campaign not found or unauthorized/
    );

    // Org 2 trying to delete Org 1 campaign must fail
    await assert.rejects(
      async () => {
        await campaignService.deleteCampaign(createdCampaignId, org2Id);
      },
      /Campaign not found or unauthorized/
    );
  });

  await t.test('9. Statutory TRAI Calling Hours (09:00 - 21:00 IST) Enforcement', async () => {
    // Test compliance validator with simulated timestamps outside TRAI window
    const lateNightDate = new Date('2026-11-16T22:30:00+05:30');
    const earlyMorningDate = new Date('2026-11-16T06:30:00+05:30');
    const validDayDate = new Date('2026-11-16T14:30:00+05:30');

    const testCampaign = {
      calling_days: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
      daily_start_time: '09:00',
      daily_end_time: '21:00',
    };

    const lateNightCheck = campaignService.validateCampaignSchedule(testCampaign, lateNightDate);
    assert.equal(lateNightCheck.isPermitted, false, 'Late night (22:30 IST) must be prohibited');
    assert.ok(lateNightCheck.reason.includes('09:00 - 21:00 IST'));

    const earlyMorningCheck = campaignService.validateCampaignSchedule(testCampaign, earlyMorningDate);
    assert.equal(earlyMorningCheck.isPermitted, false, 'Early morning (06:30 IST) must be prohibited');
    assert.ok(earlyMorningCheck.reason.includes('09:00 - 21:00 IST'));

    const validDayCheck = campaignService.validateCampaignSchedule(testCampaign, validDayDate);
    assert.equal(validDayCheck.isPermitted, true, 'Business hours (14:30 IST) must be permitted');

    // Test Sunday prohibition when not allowed
    const sundayDate = new Date('2026-11-22T14:30:00+05:30'); // Sunday
    const sundayCheck = campaignService.validateCampaignSchedule(testCampaign, sundayDate);
    assert.equal(sundayCheck.isPermitted, false, 'Sunday dispatch must be prohibited if not configured');
  });

  // Cleanup test data
  await client.query(`DELETE FROM public.call_records WHERE campaign_id = $1;`, [createdCampaignId]);
  await client.query(`DELETE FROM public.leads WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.campaigns WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.query(`DELETE FROM public.agents WHERE id = $1;`, [agent1Id]);
  await client.end();
});
