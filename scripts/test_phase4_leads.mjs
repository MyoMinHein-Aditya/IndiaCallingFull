import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

test('Phase 4 Verification: Client Leads Management', async (t) => {
  const client = new Client({ connectionString });
  await client.connect();

  const { leadService } = await import('../src/lib/services/leadService.ts');

  // Fetch two existing organizations from the database
  const orgsRes = await client.query(`SELECT id, name FROM public.organizations ORDER BY created_at ASC LIMIT 2;`);
  assert.ok(orgsRes.rows.length >= 1, 'Must have at least one organization in DB');
  const org1Id = orgsRes.rows[0].id;
  const org2Id = orgsRes.rows[1]?.id || 'org_test_secondary_isolation';

  if (!orgsRes.rows[1]) {
    await client.query(`
      INSERT INTO public.organizations (id, name, slug, industry, display_name)
      VALUES ($1, 'Secondary Org', 'secondary-org', 'REAL_ESTATE', 'Secondary Org')
      ON CONFLICT (id) DO NOTHING;
    `, [org2Id]);
  }

  // Fetch user for org1
  const userRes = await client.query(`
    SELECT u.id 
    FROM public.users u 
    JOIN public.organization_members om ON u.id = om.user_id 
    WHERE om.organization_id = $1 
    LIMIT 1;
  `, [org1Id]);
  const user1Id = userRes.rows[0]?.id || null;

  // Clean previous test leads for clean slate
  await client.query(`DELETE FROM public.leads WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);

  await t.test('1. Indian Phone Normalization & Validation', async () => {
    assert.equal(leadService.normalizePhone('9876543210'), '+919876543210');
    assert.equal(leadService.normalizePhone('+919876543210'), '+919876543210');
    assert.equal(leadService.normalizePhone('919876543210'), '+919876543210');
    assert.equal(leadService.normalizePhone('+91 98765 43210'), '+919876543210');

    assert.throws(() => leadService.normalizePhone('12345'), /Invalid Indian phone number/);
    assert.throws(() => leadService.normalizePhone('invalid_phone'), /Invalid Indian phone number/);
  });

  await t.test('2. Lead Creation, Phone Masking & Duplicate Detection', async () => {
    // Create first lead
    const lead1 = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'Ramesh Patel',
      phone: '9876543210',
      email: 'ramesh@example.com',
      qualificationStatus: 'WARM',
      consentStatus: 'CONSENT_GRANTED',
      source: 'MANUAL',
      notes: 'Interested in 3BHK Whitefield',
      actorUserId: user1Id,
    });

    assert.ok(lead1.id);
    assert.equal(lead1.full_name, 'Ramesh Patel');
    assert.equal(lead1.phone_e164, '+919876543210');
    assert.equal(lead1.qualification_status, 'WARM');
    assert.equal(lead1.consent_status, 'CONSENT_GRANTED');
    assert.ok(lead1.maskedPhone.includes('XXXXXX'));

    // Attempting to create duplicate lead in same org should fail
    await assert.rejects(
      async () => {
        await leadService.createLead({
          organizationId: org1Id,
          fullName: 'Duplicate Ramesh',
          phone: '+919876543210',
        });
      },
      /Duplicate contact/
    );

    // Same phone number in another org (tenant isolation) is permitted
    const org2Lead = await leadService.createLead({
      organizationId: org2Id,
      fullName: 'Org2 Contact',
      phone: '9876543210',
    });
    assert.ok(org2Lead.id);
    assert.equal(org2Lead.organization_id, org2Id);
  });

  await t.test('3. Qualification Status Lifecycle & Activities Tracking', async () => {
    const listRes = await leadService.listLeads({ organizationId: org1Id });
    const lead = listRes.leads[0];

    // Update qualification to HOT
    const updated = await leadService.updateLead(lead.id, org1Id, {
      qualificationStatus: 'HOT',
      actorUserId: user1Id,
    });
    assert.equal(updated.qualification_status, 'HOT');

    // Retrieve profile and verify lead_activities record
    const profile = await leadService.getLeadById(lead.id, org1Id);
    assert.equal(profile.qualification_status, 'HOT');
    assert.ok(profile.activities.length > 0);
    const qualActivity = profile.activities.find((a) => a.activity_type === 'QUALIFICATION_CHANGED');
    assert.ok(qualActivity, 'Activity log must contain QUALIFICATION_CHANGED entry');
    assert.ok(qualActivity.description.includes('HOT'));
  });

  await t.test('4. Notes and Follow-ups Tracking', async () => {
    const listRes = await leadService.listLeads({ organizationId: org1Id });
    const lead = listRes.leads[0];

    // Add note
    const note = await leadService.addLeadNote(
      lead.id,
      org1Id,
      'Follow-up call completed. Customer requested site visit on Saturday 11am.',
      user1Id
    );
    assert.ok(note.id);
    assert.equal(note.content, 'Follow-up call completed. Customer requested site visit on Saturday 11am.');

    // Fetch lead details and verify notes list
    const profile = await leadService.getLeadById(lead.id, org1Id);
    assert.ok(profile.notesList.length >= 1);
    assert.equal(profile.notesList[0].content, note.content);
  });

  await t.test('5. CSV Bulk Import with Row Error Reporting & Consent Governance', async () => {
    const csvContent = `
fullName,phone,email,qualification,budget,city
Ananya Sharma,9822334455,ananya@example.com,HOT,1.5 Cr,Bengaluru
Sunil Joshi,9833445566,sunil@example.com,CALLBACK_REQUESTED,80 Lakhs,Pune
Invalid Number Contact,12345,bad@example.com,COLD,40 Lakhs,Delhi
Duplicate Row Contact,9822334455,dup@example.com,WARM,90 Lakhs,Bengaluru
Existing Contact,9876543210,existing@example.com,HOT,70 Lakhs,Mumbai
    `.trim();

    // Import with skipDuplicates: true and confirmConsent: false
    // Policy test: "Never assume consent from an uploaded phone number"
    const result = await leadService.importLeadsFromCsv(
      org1Id,
      csvContent,
      {
        confirmConsent: false,
        skipDuplicates: true,
      },
      user1Id
    );

    assert.equal(result.importedCount, 2, 'Should import exactly 2 valid non-duplicate leads');
    assert.ok(result.duplicateCount >= 2, 'Should detect duplicate row and existing contact in DB');
    assert.ok(result.failedCount >= 3, 'Should report row-level errors for invalid phone and duplicates');

    // Verify error for row 4 (invalid phone number 12345)
    const phoneError = result.errors.find((e) => e.name === 'Invalid Number Contact');
    assert.ok(phoneError, 'Row error must report invalid phone row');

    // Verify imported leads have consent_status = PENDING_CONSENT (not assumed)
    const importedLead = result.leads.find((l) => l.full_name === 'Ananya Sharma');
    assert.ok(importedLead);
    assert.equal(importedLead.consent_status, 'PENDING_CONSENT');
    assert.equal(importedLead.qualification_status, 'HOT');
    assert.equal(importedLead.dynamic_variables.city, 'Bengaluru');
    assert.equal(importedLead.dynamic_variables.budget, '1.5 Cr');
  });

  await t.test('6. Search & Qualification Filter Evaluation', async () => {
    // Filter by qualification HOT
    const hotLeads = await leadService.listLeads({
      organizationId: org1Id,
      qualificationStatus: 'HOT',
    });
    assert.ok(hotLeads.leads.length >= 1);
    assert.ok(hotLeads.leads.every((l) => l.qualification_status === 'HOT'));

    // Search by name
    const searchRes = await leadService.listLeads({
      organizationId: org1Id,
      search: 'Ananya',
    });
    assert.equal(searchRes.leads.length, 1);
    assert.equal(searchRes.leads[0].full_name, 'Ananya Sharma');
  });

  await t.test('7. Call Dispatch Governance (Consent & DNC Enforcement)', async () => {
    // Create DNC lead
    const dncLead = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'Do Not Call Customer',
      phone: '9988776655',
      status: 'DNC',
    });

    // Attempting to dispatch call to DNC lead must fail
    await assert.rejects(
      async () => {
        await leadService.dispatchCallToLead({
          leadId: dncLead.id,
          organizationId: org1Id,
        });
      },
      /Do Not Call/
    );

    // Create lead with REVOKED consent
    const revokedLead = await leadService.createLead({
      organizationId: org1Id,
      fullName: 'Revoked Consent Customer',
      phone: '9988776644',
      consentStatus: 'REVOKED',
    });

    await assert.rejects(
      async () => {
        await leadService.dispatchCallToLead({
          leadId: revokedLead.id,
          organizationId: org1Id,
        });
      },
      /revoked consent/
    );
  });

  await t.test('8. Multi-Tenant Isolation Enforcement', async () => {
    const org1Leads = await leadService.listLeads({ organizationId: org1Id });
    const targetLeadId = org1Leads.leads[0].id;

    // Org 2 trying to read Org 1 lead profile must fail
    await assert.rejects(
      async () => {
        await leadService.getLeadById(targetLeadId, org2Id);
      },
      /Lead not found or unauthorized/
    );

    // Org 2 trying to update Org 1 lead must fail
    await assert.rejects(
      async () => {
        await leadService.updateLead(targetLeadId, org2Id, { fullName: 'Hacked' });
      },
      /Lead not found or unauthorized/
    );

    // Org 2 trying to delete Org 1 lead must fail
    await assert.rejects(
      async () => {
        await leadService.deleteLead(targetLeadId, org2Id);
      },
      /Lead not found or unauthorized/
    );
  });

  // Cleanup test data
  await client.query(`DELETE FROM public.leads WHERE organization_id IN ($1, $2);`, [org1Id, org2Id]);
  await client.end();
});
