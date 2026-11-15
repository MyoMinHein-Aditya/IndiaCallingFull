import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import crypto from 'crypto';
import { complianceService } from '../src/lib/services/complianceService.js';
import { pool as appPool } from '../src/lib/db/db.js';

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';
const pool = new Pool({ connectionString });

test('Phase 11 Verification: Client Legal & Compliance Controls', async (t) => {
  const client = await pool.connect();
  const testRunId = crypto.randomBytes(4).toString('hex');
  const org1Id = `org-comp-1-${testRunId}`;
  const org2Id = `org-comp-2-${testRunId}`;
  const user1Id = crypto.randomUUID();
  const user2Id = crypto.randomUUID();

  // Setup test organizations & users
  await client.query(`
    INSERT INTO public.organizations (id, name, slug, industry, telephony_rate_per_min)
    VALUES 
      ($1, 'Bharat Real Estate', 'bharat-re-${testRunId}', 'REAL_ESTATE', 3.50),
      ($2, 'Deccan Health', 'deccan-health-${testRunId}', 'HEALTHCARE', 3.50)
    ON CONFLICT (id) DO NOTHING
  `, [org1Id, org2Id]);

  await client.query(`
    INSERT INTO public.users (id, email, password_hash, full_name)
    VALUES 
      ($1, 'compliance1_${testRunId}@example.com', 'hash1', 'Compliance Officer 1'),
      ($2, 'compliance2_${testRunId}@example.com', 'hash2', 'Compliance Officer 2')
    ON CONFLICT (id) DO NOTHING
  `, [user1Id, user2Id]);

  t.after(async () => {
    try {
      await client.query('DELETE FROM public.compliance_deletion_requests WHERE organization_id IN ($1, $2)', [org1Id, org2Id]);
      await client.query('DELETE FROM public.compliance_consent_records WHERE organization_id IN ($1, $2)', [org1Id, org2Id]);
      await client.query('DELETE FROM public.compliance_suppression_list WHERE organization_id IN ($1, $2)', [org1Id, org2Id]);
      await client.query('DELETE FROM public.organization_compliance_settings WHERE organization_id IN ($1, $2)', [org1Id, org2Id]);
      await client.query('DELETE FROM public.leads WHERE organization_id IN ($1, $2)', [org1Id, org2Id]);
      await client.query('DELETE FROM public.audit_logs WHERE organization_id IN ($1, $2)', [org1Id, org2Id]);
      await client.query('DELETE FROM public.users WHERE id IN ($1, $2)', [user1Id, user2Id]);
      await client.query('DELETE FROM public.organizations WHERE id IN ($1, $2)', [org1Id, org2Id]);
    } catch (e) {
      console.error('Cleanup error:', e);
    } finally {
      client.release();
      await pool.end();
      await appPool.end();
    }
  });

  // -------------------------------------------------------------------------
  // TEST 1: Compliance Settings Auto-Provisioning & Immutable Safeguards
  // -------------------------------------------------------------------------
  await t.test('1. Compliance Settings & Mandatory Safeguards Anti-Bypass', async () => {
    // Auto-provision defaults
    const settings = await complianceService.getSettings(org1Id);
    assert.ok(settings);
    assert.equal(settings.organizationId, org1Id);
    assert.equal(settings.aiDisclosureEnabled, true, 'AI disclosure must be enabled by default');
    assert.equal(settings.enforceTraiHours, true, 'TRAI hours must be enforced by default');
    assert.equal(settings.nationalHolidaysRestricted, true);

    // Permitted update (e.g. DLT Entity ID and Header)
    const updated = await complianceService.updateSettings(org1Id, {
      dltEntityId: '17011999888877',
      dltHeaderId: 'BHARAT',
      dltRegistrationStatus: 'REGISTERED',
      dpdpDpoContact: 'dpo@bharatre.com',
    }, user1Id);

    assert.equal(updated.dltEntityId, '17011999888877');
    assert.equal(updated.dltHeaderId, 'BHARAT');
    assert.equal(updated.dltRegistrationStatus, 'REGISTERED');

    // Attempt to bypass mandatory AI disclosure safeguard
    await assert.rejects(
      async () => {
        await complianceService.updateSettings(org1Id, { aiDisclosureEnabled: false }, user1Id);
      },
      /Mandatory Legal Safeguard: AI assistant disclosure cannot be disabled/
    );

    // Attempt to bypass mandatory TRAI calling hours safeguard
    await assert.rejects(
      async () => {
        await complianceService.updateSettings(org1Id, { enforceTraiHours: false }, user1Id);
      },
      /Mandatory Legal Safeguard: TRAI \/ TCCCPR statutory calling hours cannot be bypassed/
    );
  });

  // -------------------------------------------------------------------------
  // TEST 2: Contact Suppression & DND List Synchronization
  // -------------------------------------------------------------------------
  await t.test('2. Suppression List & Lead DNC Synchronization', async () => {
    const rawPhone = '9876540001';
    const normPhone = '+919876540001';

    // Create a lead first
    const leadRes = await client.query(`
      INSERT INTO public.leads (organization_id, full_name, phone_e164, status, consent_status)
      VALUES ($1, 'Ramesh Sharma', $2, 'NEW', 'PENDING_CONSENT')
      RETURNING id, status, consent_status
    `, [org1Id, normPhone]);
    const leadId = leadRes.rows[0].id;

    // Add phone to suppression list
    const sup = await complianceService.addToSuppressionList({
      organizationId: org1Id,
      phone: rawPhone,
      reason: 'CUSTOMER_OPT_OUT',
      source: 'CALL_OPT_OUT',
      notes: 'Customer pressed 9 during outbound call',
      actorUserId: user1Id,
    });

    assert.equal(sup.phone, normPhone, 'Phone must be normalized to +91 E.164');
    assert.equal(sup.reason, 'CUSTOMER_OPT_OUT');

    // Verify lead status synchronized to DNC and consent REVOKED
    const syncLeadRes = await client.query('SELECT status, consent_status FROM public.leads WHERE id = $1', [leadId]);
    assert.equal(syncLeadRes.rows[0].status, 'DNC', 'Lead must be marked DNC');
    assert.equal(syncLeadRes.rows[0].consent_status, 'REVOKED', 'Consent must be revoked');

    // List suppression and verify masked phone
    const list = await complianceService.listSuppression({ organizationId: org1Id });
    assert.ok(list.items.length >= 1);
    const item = list.items.find((i) => i.phone === normPhone);
    assert.ok(item);
    assert.ok(item.maskedPhone.includes('XXXXXX'), 'Phone must be masked for privacy in list view');

    // Remove from suppression
    const removed = await complianceService.removeFromSuppressionList(org1Id, rawPhone, user1Id);
    assert.equal(removed, true);
  });

  // -------------------------------------------------------------------------
  // TEST 3: Auditable Consent Record Logging & Retrieval
  // -------------------------------------------------------------------------
  await t.test('3. Consent Artifact Storage & Scope Tracking', async () => {
    const phone = '9876540002';
    const normPhone = '+919876540002';

    const consent = await complianceService.recordConsent({
      organizationId: org1Id,
      phone,
      consentStatus: 'CONSENT_GRANTED',
      consentSource: 'WEB_FORM',
      consentScope: 'SERVICE_AND_PROMOTIONAL',
      proofReference: 'LEAD_SUBMISSION_IP_203.0.113.195',
      actorUserId: user1Id,
    });

    assert.ok(consent.id);
    assert.equal(consent.phone, normPhone);
    assert.equal(consent.consent_status, 'CONSENT_GRANTED');
    assert.equal(consent.consent_source, 'WEB_FORM');
    assert.equal(consent.proof_reference, 'LEAD_SUBMISSION_IP_203.0.113.195');

    // List consent records
    const res = await complianceService.listConsentRecords({ organizationId: org1Id, phone: normPhone });
    assert.equal(res.records.length, 1);
    assert.equal(res.records[0].consent_source, 'WEB_FORM');
  });

  // -------------------------------------------------------------------------
  // TEST 4: Pre-Call Regulatory Eligibility Engine (Category Windows & DND)
  // -------------------------------------------------------------------------
  await t.test('4. Calling Eligibility Engine & Category Time Windows', async () => {
    const suppressedPhone = '+919876540003';
    await complianceService.addToSuppressionList({
      organizationId: org1Id,
      phone: suppressedPhone,
      reason: 'TRAI_DND_REGISTRY',
    });

    // 4a. Suppressed number check -> BLOCKED_DND
    const dndCheck = await complianceService.checkCallingEligibility(org1Id, suppressedPhone, 'SERVICE_IMPLICIT');
    assert.equal(dndCheck.isEligible, false);
    assert.equal(dndCheck.status, 'BLOCKED_DND');

    // 4b. Promotional call without consent -> BLOCKED_NO_CONSENT
    const unconsentedPhone = '+919876540004';
    const noConsentCheck = await complianceService.checkCallingEligibility(org1Id, unconsentedPhone, 'PROMOTIONAL');
    assert.equal(noConsentCheck.isEligible, false);
    assert.equal(noConsentCheck.status, 'BLOCKED_NO_CONSENT');

    // 4c. Time Window Check: Promotional calling strictly 10:00 - 19:00 IST
    // Simulate 08:30 IST (03:00 UTC) -> should be blocked for PROMOTIONAL (window opens at 10:00)
    const earlyMorningUtc = new Date('2026-11-18T03:00:00Z'); // 08:30 IST Wednesday
    // First record consent so consent check passes
    await complianceService.recordConsent({
      organizationId: org1Id,
      phone: unconsentedPhone,
      consentStatus: 'CONSENT_GRANTED',
      consentSource: 'DIRECT_OPT_IN',
    });
    // Create lead record with CONSENT_GRANTED
    await client.query(`
      INSERT INTO public.leads (organization_id, full_name, phone_e164, status, consent_status)
      VALUES ($1, 'Consented User', $2, 'NEW', 'CONSENT_GRANTED')
      ON CONFLICT DO NOTHING
    `, [org1Id, unconsentedPhone]);

    const earlyPromoCheck = await complianceService.checkCallingEligibility(org1Id, unconsentedPhone, 'PROMOTIONAL', earlyMorningUtc);
    assert.equal(earlyPromoCheck.isEligible, false);
    assert.equal(earlyPromoCheck.status, 'BLOCKED_TIME_WINDOW');
    assert.equal(earlyPromoCheck.details.permittedTimeWindow, '10:00 - 19:00 IST');

    // But for SERVICE_IMPLICIT at 08:30 IST -> Permitted (08:00 - 21:00 IST)
    const serviceCheck = await complianceService.checkCallingEligibility(org1Id, unconsentedPhone, 'SERVICE_IMPLICIT', earlyMorningUtc);
    assert.equal(serviceCheck.isEligible, true);
    assert.equal(serviceCheck.status, 'ELIGIBLE');

    // 4d. National Holiday Check: Republic Day (2026-01-26)
    const republicDay = new Date('2026-01-26T06:30:00Z'); // 12:00 IST on Jan 26
    const holidayCheck = await complianceService.checkCallingEligibility(org1Id, unconsentedPhone, 'PROMOTIONAL', republicDay);
    assert.equal(holidayCheck.isEligible, false);
    assert.equal(holidayCheck.status, 'BLOCKED_HOLIDAY');
    assert.ok(holidayCheck.reason.includes('Republic Day'));
  });

  // -------------------------------------------------------------------------
  // TEST 5: DPDP Act 2023 Right to Erasure Workflows & Statutory Retention
  // -------------------------------------------------------------------------
  await t.test('5. DPDP Right to Erasure & Statutory CDR Retention', async () => {
    const customerPhone = '+919876540005';

    // Insert lead with PII
    const lead = await client.query(`
      INSERT INTO public.leads (organization_id, full_name, phone_e164, email, notes, status, consent_status)
      VALUES ($1, 'Sunil Gavaskar', $2, 'sunil@cricket.org', 'Interested in penthouse suite', 'NEW', 'CONSENT_GRANTED')
      RETURNING id
    `, [org1Id, customerPhone]);

    // Create deletion request
    const delReq = await complianceService.createDeletionRequest({
      organizationId: org1Id,
      customerPhone,
      customerEmail: 'sunil@cricket.org',
      reason: 'Customer requested data erasure under Section 12 of DPDP Act 2023',
      actorUserId: user1Id,
    });

    assert.ok(delReq.id);
    assert.equal(delReq.status, 'PENDING');

    // Process & Approve Purge
    const processed = await complianceService.processDeletionRequest({
      organizationId: org1Id,
      requestId: delReq.id,
      action: 'APPROVE_PURGE',
      actorUserId: user1Id,
    });

    assert.equal(processed.status, 'COMPLETED');
    assert.ok(processed.statutory_retention_notes?.includes('anonymized form for mandatory DoT/TRAI licensing compliance'));

    // Verify Lead PII was purged and marked DNC
    const purgedLeadRes = await client.query('SELECT full_name, email, notes, status, consent_status FROM public.leads WHERE id = $1', [lead.rows[0].id]);
    const purgedLead = purgedLeadRes.rows[0];
    assert.equal(purgedLead.full_name, 'ANONYMIZED_PROSPECT');
    assert.equal(purgedLead.email, null);
    assert.equal(purgedLead.status, 'DNC');
    assert.equal(purgedLead.consent_status, 'REVOKED');

    // Verify Phone was automatically added to suppression list
    const supCheck = await client.query('SELECT * FROM public.compliance_suppression_list WHERE organization_id = $1 AND phone = $2', [org1Id, customerPhone]);
    assert.equal(supCheck.rowCount, 1, 'Phone must be added to suppression list upon DPDP purge');
  });

  // -------------------------------------------------------------------------
  // TEST 6: Strict Multi-Tenant Boundary Isolation
  // -------------------------------------------------------------------------
  await t.test('6. Strict Multi-Tenant Boundary Isolation Across All Compliance Data', async () => {
    // Org 2 adds a phone to suppression
    const org2Phone = '+919876540099';
    await complianceService.addToSuppressionList({
      organizationId: org2Id,
      phone: org2Phone,
      reason: 'LEGAL_REQUEST',
    });

    // Org 1 lists suppression -> Org 2 phone MUST NOT appear
    const org1List = await complianceService.listSuppression({ organizationId: org1Id });
    const leak = org1List.items.find((i) => i.phone === org2Phone);
    assert.equal(leak, undefined, 'Org 2 suppression entry must never leak to Org 1');

    // Org 1 attempts to remove Org 2 suppression
    const hackRemove = await complianceService.removeFromSuppressionList(org1Id, org2Phone, user1Id);
    assert.equal(hackRemove, false, 'Cross-tenant removal attempt must fail');
  });

  // -------------------------------------------------------------------------
  // TEST 7: Audit History Logging
  // -------------------------------------------------------------------------
  await t.test('7. Compliance Actions Recorded in Audit History', async () => {
    const logsRes = await client.query(`
      SELECT action, resource_type 
      FROM public.audit_logs 
      WHERE organization_id = $1 
      ORDER BY created_at DESC
    `, [org1Id]);

    const actions = logsRes.rows.map((r) => r.action);
    assert.ok(actions.includes('UPDATE_COMPLIANCE_SETTINGS'), 'Must log compliance settings update');
    assert.ok(actions.includes('ADD_SUPPRESSION_CONTACT'), 'Must log suppression addition');
    assert.ok(actions.includes('RECORD_CONSENT_ARTIFACT'), 'Must log consent artifact');
    assert.ok(actions.includes('CREATE_DATA_DELETION_REQUEST'), 'Must log deletion request');
    assert.ok(actions.includes('APPROVE_DATA_DELETION_PURGE'), 'Must log DPDP purge');
  });
});
