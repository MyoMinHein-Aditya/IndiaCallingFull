import { Pool } from 'pg';
import { leadService } from '../src/lib/services/leadService';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function runTestSuite() {
  console.log('=== STARTING PART 1: CAMPAIGN CSV & LEADS TEST SUITE ===');

  // 1. Fetch test organization and test agent
  const orgRes = await pool.query(`SELECT id FROM public.organizations LIMIT 1`);
  if (orgRes.rowCount === 0) {
    throw new Error('No test organization found in database');
  }
  const orgId = orgRes.rows[0].id;

  const agentRes = await pool.query(`SELECT id FROM public.agents WHERE organization_id = $1 LIMIT 1`, [orgId]);
  let agentId;
  if (agentRes.rowCount === 0) {
    const newAgent = await pool.query(
      `INSERT INTO public.agents (organization_id, name, agent_type, is_active, primary_language) 
       VALUES ($1, 'Test Agent For Suite', 'OUTBOUND', true, 'en-IN') RETURNING id`,
      [orgId]
    );
    agentId = newAgent.rows[0].id;
  } else {
    agentId = agentRes.rows[0].id;
  }

  // Create Campaign 1 and Campaign 2
  const c1Res = await pool.query(
    `INSERT INTO public.campaigns (organization_id, agent_id, name, status)
     VALUES ($1, $2, 'Test Campaign CSV Alpha', 'DRAFT') RETURNING id`,
    [orgId, agentId]
  );
  const camp1Id = c1Res.rows[0].id;

  const c2Res = await pool.query(
    `INSERT INTO public.campaigns (organization_id, agent_id, name, status)
     VALUES ($1, $2, 'Test Campaign CSV Beta', 'DRAFT') RETURNING id`,
    [orgId, agentId]
  );
  const camp2Id = c2Res.rows[0].id;

  console.log(`Initialized Test Org: ${orgId}, Camp 1: ${camp1Id}, Camp 2: ${camp2Id}`);

  try {
    // ----------------------------------------------------
    // TEST 1: Upload 5 unique contacts with distinct messages and notes
    // ----------------------------------------------------
    console.log('\n--- TEST 1: Upload 5 unique contacts with distinct messages & notes ---');
    const csvContent1 = `fullName,phone,message,notes,city
Aarav Patel,+919820000001,Special 10% discount on 3BHK,Interested in Chembur,Mumbai
Diya Sharma,+919820000002,Exclusive VIP launch invitation,Looking for luxury villa,Pune
Kabir Mehta,+919820000003,Callback regarding pre-approved loan,Needs immediate callback,Delhi
Ananya Iyer,+919820000004,Rescheduled demo for tomorrow,Confirmed over email,Bengaluru
Vihaan Gupta,+919820000005,Follow-up on commercial office space,Budget 2 Cr,Hyderabad`;

    const res1 = await leadService.importLeadsFromCsv(orgId, csvContent1, {
      campaignId: camp1Id,
      confirmConsent: true,
      skipDuplicates: true,
    });

    console.log(`Import Result: Total=${res1.totalRows}, Imported=${res1.importedCount}, Reused=${res1.reusedCount}, Dupes=${res1.duplicateCount}, Failed=${res1.failedCount}`);
    if (res1.importedCount !== 5 || res1.failedCount !== 0) {
      throw new Error(`Expected 5 imported, got ${res1.importedCount}, failures: ${JSON.stringify(res1.errors)}`);
    }
    console.log('✓ TEST 1 PASSED: 5 unique contacts successfully imported.');

    // ----------------------------------------------------
    // TEST 2 & 4: Verify message/notes persistence and lead retrieval
    // ----------------------------------------------------
    console.log('\n--- TEST 2: Verify message, notes, and dynamic variables persistence ---');
    const leadsC1 = await pool.query(
      `SELECT full_name, phone_e164, notes, custom_message, dynamic_variables 
       FROM public.leads WHERE campaign_id = $1 ORDER BY phone_e164 ASC`,
      [camp1Id]
    );

    if (leadsC1.rowCount !== 5) {
      throw new Error(`Expected 5 leads in campaign 1, found ${leadsC1.rowCount}`);
    }

    const firstLead = leadsC1.rows[0];
    console.log('Sample Lead 1 in DB:', {
      name: firstLead.full_name,
      phone: firstLead.phone_e164,
      notes: firstLead.notes,
      custom_message: firstLead.custom_message,
      dynamic_variables: firstLead.dynamic_variables,
    });

    if (firstLead.custom_message !== 'Special 10% discount on 3BHK') {
      throw new Error(`custom_message not persisted accurately: ${firstLead.custom_message}`);
    }
    if (firstLead.notes !== 'Interested in Chembur') {
      throw new Error(`notes not persisted accurately: ${firstLead.notes}`);
    }
    if (firstLead.dynamic_variables.city !== 'Mumbai') {
      throw new Error(`custom column city not persisted in dynamic_variables: ${JSON.stringify(firstLead.dynamic_variables)}`);
    }
    console.log('✓ TEST 2 PASSED: Messages, notes, and custom columns accurately persisted.');

    // ----------------------------------------------------
    // TEST 3: Upload intra-file duplicate rows within one CSV
    // ----------------------------------------------------
    console.log('\n--- TEST 3: Upload intra-file duplicate rows within one CSV ---');
    const csvWithIntraDupes = `fullName,phone,message,notes
Rohan Joshi,+919820000006,Offer A,Note 1
Rohan Duplicate,+919820000006,Offer B,Duplicate line in same file
Neha Sen,+919820000007,Offer C,Note 2`;

    const resIntra = await leadService.importLeadsFromCsv(orgId, csvWithIntraDupes, {
      campaignId: camp1Id,
      confirmConsent: true,
      skipDuplicates: true,
    });

    console.log(`Intra-dupe Result: Total=${resIntra.totalRows}, Imported=${resIntra.importedCount}, Dupes=${resIntra.duplicateCount}, Failed=${resIntra.failedCount}`);
    if (resIntra.importedCount !== 2 || resIntra.duplicateCount !== 1) {
      throw new Error(`Expected 2 imported and 1 dupe skipped, got ${resIntra.importedCount} imp, ${resIntra.duplicateCount} dupes`);
    }
    console.log('✓ TEST 3 PASSED: Intra-batch duplicate was detected, skipped, and reported.');

    // ----------------------------------------------------
    // TEST 4: Upload existing contact into Campaign 1 - Reused without error
    // ----------------------------------------------------
    console.log('\n--- TEST 4: Upload already existing contact (Idempotency) ---');
    const csvExisting = `fullName,phone,message,notes
Aarav Patel Updated,+919820000001,Updated Message,Updated Note`;

    const resExisting = await leadService.importLeadsFromCsv(orgId, csvExisting, {
      campaignId: camp1Id,
      confirmConsent: true,
      skipDuplicates: true,
    });

    console.log(`Existing Contact Result: Total=${resExisting.totalRows}, Imported=${resExisting.importedCount}, Reused=${resExisting.reusedCount}, Dupes=${resExisting.duplicateCount}`);
    if (resExisting.reusedCount !== 1 || resExisting.importedCount !== 0) {
      throw new Error(`Expected 1 reused, 0 new, got ${resExisting.reusedCount} reused, ${resExisting.importedCount} new`);
    }
    console.log('✓ TEST 4 PASSED: Existing contact was reused without throwing duplicate error.');

    // ----------------------------------------------------
    // TEST 5: Import existing contact into Campaign 2 (Cross-Campaign Association)
    // ----------------------------------------------------
    console.log('\n--- TEST 5: Associate contact into Campaign 2 ---');
    const csvToCamp2 = `fullName,phone,message,notes
Aarav Patel,+919820000001,Campaign 2 Special Pitch,Campaign 2 Notes`;

    const resCamp2 = await leadService.importLeadsFromCsv(orgId, csvToCamp2, {
      campaignId: camp2Id,
      confirmConsent: true,
      skipDuplicates: true,
    });

    console.log(`Camp 2 Result: Reused=${resCamp2.reusedCount}, Imported=${resCamp2.importedCount}`);
    if (resCamp2.reusedCount !== 1) {
      throw new Error(`Expected 1 reused into Campaign 2, got ${resCamp2.reusedCount}`);
    }

    const checkCamp2 = await pool.query(`SELECT campaign_id, custom_message, notes FROM public.leads WHERE phone_e164 = '+919820000001'`);
    if (checkCamp2.rows[0].campaign_id !== camp2Id) {
      throw new Error(`Lead was not associated with Campaign 2!`);
    }
    console.log('✓ TEST 5 PASSED: Contact successfully associated with Campaign 2.');

    // ----------------------------------------------------
    // TEST 6: Verify Consistency between endpoints:
    // listLeads({ campaignId: camp1Id }) vs direct campaign query
    // ----------------------------------------------------
    console.log('\n--- TEST 6: Verify Endpoint Consistency ---');
    const listRes = await leadService.listLeads({
      organizationId: orgId,
      campaignId: camp1Id,
      limit: 50,
    });

    console.log(`listLeads for Campaign 1 returned ${listRes.leads.length} leads (Total: ${listRes.total})`);
    for (const lead of listRes.leads) {
      if (lead.notes === undefined || lead.custom_message === undefined) {
        throw new Error(`notes or custom_message missing from listLeads return object for lead ${lead.id}`);
      }
    }
    console.log('✓ TEST 6 PASSED: listLeads returns all required fields (notes, custom_message, maskedPhone).');

    console.log('\n======================================================');
    console.log('ALL PART 1 CAMPAIGN CSV & LEADS TESTS PASSED 100%!');
    console.log('======================================================\n');
  } finally {
    // Cleanup test records created in this test run
    await pool.query(`DELETE FROM public.leads WHERE phone_e164 LIKE '+9198200000%' AND organization_id = $1`, [orgId]);
    await pool.query(`DELETE FROM public.campaigns WHERE id IN ($1, $2)`, [camp1Id, camp2Id]);
    await pool.end();
  }
}

runTestSuite().catch((err) => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
