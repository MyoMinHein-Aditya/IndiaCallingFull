import { Pool } from 'pg';
import { resetService } from '../src/lib/services/resetService';
import { leadService } from '../src/lib/services/leadService';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function runResetTestSuite() {
  console.log('=== STARTING PART 2: APPLICATION DATA RESET TEST SUITE ===');

  // Step 1: Create two dedicated test organizations: Target Org and Neighbor Org (for isolation test)
  const timestamp = Date.now();
  const targetOrgId = `test_reset_org_${timestamp}`;
  const neighborOrgId = `test_neighbor_org_${timestamp}`;
  const userId = `00000000-0000-0000-0000-${String(timestamp).slice(-12)}`;

  console.log(`Setting up test organizations: Target=${targetOrgId}, Neighbor=${neighborOrgId}`);

  // Create Organizations
  await pool.query(
    `INSERT INTO public.organizations (id, name, slug, industry, is_active)
     VALUES ($1, 'Acme Reset Target Org', $1, 'TECHNOLOGY', true)`,
    [targetOrgId]
  );
  await pool.query(
    `INSERT INTO public.organizations (id, name, slug, industry, is_active)
     VALUES ($1, 'Neighbor Shielded Org', $1, 'FINANCE', true)`,
    [neighborOrgId]
  );

  // Create User and Membership for Target Org
  await pool.query(
    `INSERT INTO public.users (id, email, password_hash, full_name, is_active)
     VALUES ($1, $2, 'hash_test_123', 'Reset Tester', true)`,
    [userId, `reset_tester_${timestamp}@example.com`]
  );
  await pool.query(
    `INSERT INTO public.organization_members (organization_id, user_id, role)
     VALUES ($1, $2, 'ORGANIZATION_OWNER')`,
    [targetOrgId, userId]
  );

  // Step 2: Create preserved records: Agents, Invoices, Webhook configs, Credit transactions
  const agentRes = await pool.query(
    `INSERT INTO public.agents (organization_id, name, agent_type, is_active, primary_language)
     VALUES ($1, 'Persistent Main Agent', 'OUTBOUND', true, 'en-IN') RETURNING id`,
    [targetOrgId]
  );
  const agentId = agentRes.rows[0].id;

  await pool.query(
    `INSERT INTO public.crm_webhook_configs (organization_id, name, url, secret_encrypted, secret_prefix, is_active)
     VALUES ($1, 'Test Webhook', 'https://example.com/webhook', 'mock_secret_enc_test', 'whsec_test', true)`,
    [targetOrgId]
  );

  await pool.query(
    `INSERT INTO public.invoices (id, organization_id, invoice_number, period_start, period_end, due_date, total_amount_inr, status)
     VALUES ($1, $2, $3, NOW(), NOW(), NOW(), 5000.00, 'PAID')`,
    [`inv_${timestamp}`, targetOrgId, `INV-TEST-${timestamp}`]
  );

  await pool.query(
    `INSERT INTO public.credit_transactions (organization_id, amount_inr, balance_after_inr, type, description)
     VALUES ($1, 1000.00, 1000.00, 'TOPUP', 'Test Wallet Initial Balance')`,
    [targetOrgId]
  );

  // Step 3: Populate Target Org with Operational Data (Campaigns, Leads, Calls, Appts, Notes, AI Messages)
  const campRes = await pool.query(
    `INSERT INTO public.campaigns (organization_id, agent_id, name, status)
     VALUES ($1, $2, 'Operational Test Campaign', 'RUNNING') RETURNING id`,
    [targetOrgId, agentId]
  );
  const campId = campRes.rows[0].id;

  const lead1 = await leadService.createLead({
    organizationId: targetOrgId,
    fullName: 'Operational Lead 1',
    phone: '+919999000001',
    campaignId: campId,
    notes: 'Operational Note 1',
    customMessage: 'Operational Message 1',
  });

  const lead2 = await leadService.createLead({
    organizationId: targetOrgId,
    fullName: 'Operational Lead 2',
    phone: '+919999000002',
    campaignId: campId,
    notes: 'Operational Note 2',
    customMessage: 'Operational Message 2',
  });

  const callRes = await pool.query(
    `INSERT INTO public.call_records (organization_id, campaign_id, agent_id, lead_id, recipient_phone, status, transcript_text)
     VALUES ($1, $2, $3, $4, '+919999000001', 'COMPLETED', 'Test operational transcript') RETURNING id`,
    [targetOrgId, campId, agentId, lead1.id]
  );
  const callId = callRes.rows[0].id;

  await pool.query(
    `INSERT INTO public.appointments (organization_id, lead_id, agent_id, call_record_id, title, start_time, end_time, status)
     VALUES ($1, $2, $3, $4, 'Operational Demo Call', NOW(), NOW() + interval '30 minutes', 'SCHEDULED')`,
    [targetOrgId, lead1.id, agentId, callId]
  );

  const aiConvRes = await pool.query(
    `INSERT INTO public.ai_conversations (organization_id, user_id, title)
     VALUES ($1, $2, 'Operational AI Manager Chat') RETURNING id`,
    [targetOrgId, userId]
  );
  const convId = aiConvRes.rows[0].id;

  await pool.query(
    `INSERT INTO public.ai_messages (conversation_id, organization_id, role, content)
     VALUES ($1, $2, 'user', 'Analyze my campaign performance')`,
    [convId, targetOrgId]
  );

  await pool.query(
    `INSERT INTO public.notifications (organization_id, user_id, title, message, category, type)
     VALUES ($1, $2, 'Call Complete Alert', 'Operational call finished', 'CALL', 'CALL_COMPLETED')`,
    [targetOrgId, userId]
  );

  // Step 4: Populate Neighbor Org with Operational Data (To verify Tenant Isolation)
  const neighborCampRes = await pool.query(
    `INSERT INTO public.campaigns (organization_id, agent_id, name, status)
     VALUES ($1, $2, 'Neighbor Untouched Campaign', 'DRAFT') RETURNING id`,
    [neighborOrgId, agentId]
  );
  const neighborCampId = neighborCampRes.rows[0].id;

  const neighborLead = await leadService.createLead({
    organizationId: neighborOrgId,
    fullName: 'Neighbor Lead Do Not Touch',
    phone: '+919999000099',
    campaignId: neighborCampId,
    notes: 'Neighbor Note Shielded',
  });

  console.log('✓ Target Org & Neighbor Org successfully seeded with operational & configuration records.');

  try {
    // ----------------------------------------------------
    // TEST A: Negative test - Invalid confirmation phrase rejected
    // ----------------------------------------------------
    console.log('\n--- TEST A: Validation of confirmation phrase ---');
    let rejected = false;
    try {
      await resetService.resetOrganizationData(targetOrgId, userId, 'wrong phrase');
    } catch (err) {
      rejected = true;
      console.log('Successfully rejected invalid phrase with error:', err.message);
    }
    if (!rejected) throw new Error('Reset service should have thrown an error for invalid phrase!');
    console.log('✓ TEST A PASSED: Invalid confirmation phrase was strictly rejected.');

    // ----------------------------------------------------
    // TEST B: Execute Valid Reset on Target Org
    // ----------------------------------------------------
    console.log('\n--- TEST B: Execute organization-level reset ---');
    const summary = await resetService.resetOrganizationData(
      targetOrgId,
      userId,
      'RESET MY ORGANIZATION DATA'
    );

    console.log('Reset Summary Report:', JSON.stringify(summary, null, 2));

    if (summary.deleted.campaigns !== 1) throw new Error(`Expected 1 campaign deleted, got ${summary.deleted.campaigns}`);
    if (summary.deleted.leads !== 2) throw new Error(`Expected 2 leads deleted, got ${summary.deleted.leads}`);
    if (summary.deleted.callRecords !== 1) throw new Error(`Expected 1 call record deleted, got ${summary.deleted.callRecords}`);
    if (summary.deleted.appointments !== 1) throw new Error(`Expected 1 appointment deleted, got ${summary.deleted.appointments}`);
    if (summary.deleted.aiConversations !== 1) throw new Error(`Expected 1 ai conversation deleted, got ${summary.deleted.aiConversations}`);
    console.log('✓ TEST B PASSED: Reset executed successfully.');

    // ----------------------------------------------------
    // TEST C: Post-Reset Verification on Target Org
    // ----------------------------------------------------
    console.log('\n--- TEST C: Post-Reset Database Verification for Target Org ---');
    const checkCampaigns = await pool.query(`SELECT COUNT(*)::int as c FROM public.campaigns WHERE organization_id = $1`, [targetOrgId]);
    const checkLeads = await pool.query(`SELECT COUNT(*)::int as c FROM public.leads WHERE organization_id = $1`, [targetOrgId]);
    const checkCalls = await pool.query(`SELECT COUNT(*)::int as c FROM public.call_records WHERE organization_id = $1`, [targetOrgId]);
    const checkAppts = await pool.query(`SELECT COUNT(*)::int as c FROM public.appointments WHERE organization_id = $1`, [targetOrgId]);
    const checkAiMsgs = await pool.query(`SELECT COUNT(*)::int as c FROM public.ai_messages WHERE organization_id = $1`, [targetOrgId]);

    if (checkCampaigns.rows[0].c !== 0) throw new Error(`Campaigns not 0: ${checkCampaigns.rows[0].c}`);
    if (checkLeads.rows[0].c !== 0) throw new Error(`Leads not 0: ${checkLeads.rows[0].c}`);
    if (checkCalls.rows[0].c !== 0) throw new Error(`Calls not 0: ${checkCalls.rows[0].c}`);
    if (checkAppts.rows[0].c !== 0) throw new Error(`Appointments not 0: ${checkAppts.rows[0].c}`);
    if (checkAiMsgs.rows[0].c !== 0) throw new Error(`AI messages not 0: ${checkAiMsgs.rows[0].c}`);
    console.log('✓ Target Org operational data verified completely clean (0 records).');

    // Verify Preserved Records on Target Org
    const checkUser = await pool.query(`SELECT id, full_name, email FROM public.users WHERE id = $1`, [userId]);
    const checkOrg = await pool.query(`SELECT id, name FROM public.organizations WHERE id = $1`, [targetOrgId]);
    const checkAgent = await pool.query(`SELECT id, name FROM public.agents WHERE id = $1`, [agentId]);
    const checkInvoice = await pool.query(`SELECT id, status FROM public.invoices WHERE organization_id = $1`, [targetOrgId]);
    const checkLedger = await pool.query(`SELECT id, balance_after_inr FROM public.credit_transactions WHERE organization_id = $1`, [targetOrgId]);
    const checkAudit = await pool.query(`SELECT action, resource_type FROM public.audit_logs WHERE organization_id = $1 AND action = 'APPLICATION_DATA_RESET'`, [targetOrgId]);

    if (checkUser.rowCount !== 1) throw new Error('User was deleted!');
    if (checkOrg.rowCount !== 1) throw new Error('Organization was deleted!');
    if (checkAgent.rowCount !== 1) throw new Error('Agent was deleted!');
    if (checkInvoice.rowCount !== 1) throw new Error('Invoice was deleted!');
    if (checkLedger.rowCount !== 1) throw new Error('Credit ledger was deleted!');
    if (checkAudit.rowCount !== 1) throw new Error('Audit log was not recorded!');

    console.log('✓ Preserved verification passed: User, Organization, Agent, Invoices, Ledger, Audit Log intact.');
    console.log('✓ TEST C PASSED.');

    // ----------------------------------------------------
    // TEST D: Tenant Isolation Check - Neighbor Org Unaffected
    // ----------------------------------------------------
    console.log('\n--- TEST D: Tenant Isolation Check (Neighbor Org) ---');
    const neighborCampCheck = await pool.query(`SELECT COUNT(*)::int as c FROM public.campaigns WHERE organization_id = $1`, [neighborOrgId]);
    const neighborLeadCheck = await pool.query(`SELECT COUNT(*)::int as c FROM public.leads WHERE organization_id = $1`, [neighborOrgId]);

    if (neighborCampCheck.rows[0].c !== 1) throw new Error(`Neighbor campaign was affected! Count=${neighborCampCheck.rows[0].c}`);
    if (neighborLeadCheck.rows[0].c !== 1) throw new Error(`Neighbor lead was affected! Count=${neighborLeadCheck.rows[0].c}`);
    console.log('✓ TEST D PASSED: Neighbor organization operational data completely untouched.');

    // ----------------------------------------------------
    // TEST E: Create New Campaign & Leads in Reset Org
    // ----------------------------------------------------
    console.log('\n--- TEST E: Verify Organization can create fresh campaign & leads after reset ---');
    const newCampRes = await pool.query(
      `INSERT INTO public.campaigns (organization_id, agent_id, name, status)
       VALUES ($1, $2, 'Post-Reset Fresh Campaign', 'DRAFT') RETURNING id`,
      [targetOrgId, agentId]
    );
    const newCampId = newCampRes.rows[0].id;

    const freshLead = await leadService.createLead({
      organizationId: targetOrgId,
      fullName: 'Fresh Post-Reset Lead',
      phone: '+919999000088',
      campaignId: newCampId,
      notes: 'Fresh Note',
      customMessage: 'Fresh Message',
    });

    if (!freshLead || freshLead.phone_e164 !== '+919999000088') {
      throw new Error('Failed to create new lead in post-reset organization');
    }
    console.log('✓ TEST E PASSED: Post-reset organization created new campaign and lead seamlessly.');

    console.log('\n======================================================');
    console.log('ALL PART 2 APPLICATION DATA RESET TESTS PASSED 100%!');
    console.log('======================================================\n');
  } finally {
    // Cleanup both test organizations
    await pool.query(`DELETE FROM public.organizations WHERE id IN ($1, $2)`, [targetOrgId, neighborOrgId]);
    await pool.query(`DELETE FROM public.users WHERE id = $1`, [userId]);
    await pool.end();
  }
}

runResetTestSuite().catch((err) => {
  console.error('Reset Test Suite Failed:', err);
  process.exit(1);
});
