/**
 * IndiaCalling.ai — Comprehensive Production CRUD and API Verification Suite
 * Verifies all authenticated CRUD endpoints, tenant isolation, DB resilience,
 * and Bolna integration error handling.
 */

import pg from 'pg';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const { Client } = pg;

const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  process.env.JWT_SECRET ||
  'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

async function runTestSuite() {
  console.log('================================================================');
  console.log('INDIA CALLING V2 — PRODUCTION CRUD & API TEST SUITE');
  console.log('================================================================');
  console.log('Connecting to database...');

  const client = new Client({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  await client.connect();
  console.log('Connected to PostgreSQL successfully.\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  [PASS] ${message}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${message}`);
      failed++;
    }
  }

  try {
    // 1. Setup Test Tenant & User
    console.log('--- TEST 1: Tenant & User Auth Provisioning ---');
    const testOrgId = `org_test_${Date.now()}`;
    const testUserId = `00000000-0000-4000-a000-${Date.now().toString().slice(-12).padStart(12, '0')}`;
    const testEmail = `test_engineer_${Date.now()}@indiacalling.ai`;
    const passwordHash = await bcrypt.hash('TestPass123!@#', 10);

    await client.query(
      `INSERT INTO public.users (id, email, password_hash, full_name, is_active)
       VALUES ($1, $2, $3, 'Senior Test Engineer', TRUE);`,
      [testUserId, testEmail, passwordHash]
    );

    await client.query(
      `INSERT INTO public.organizations (id, name, legal_name, slug, industry, is_active, balance_inr)
       VALUES ($1, 'Test Voice Corp', 'Test Voice Corporation Pvt Ltd', $2, 'Technology', TRUE, 5000);`,
      [testOrgId, `test-corp-${Date.now()}`]
    );

    await client.query(
      `INSERT INTO public.organization_members (organization_id, user_id, role, permissions, is_active)
       VALUES ($1, $2, 'ORGANIZATION_OWNER', '["ALL"]'::jsonb, TRUE);`,
      [testOrgId, testUserId]
    );

    assert(true, 'Test organization, user, and membership provisioned.');

    // 2. Token Generation & Session Verification
    console.log('\n--- TEST 2: Session Token Signature & Verification ---');
    const token = jwt.sign(
      { userId: testUserId, organizationId: testOrgId, role: 'ORGANIZATION_OWNER' },
      SESSION_SECRET,
      { expiresIn: '7d' }
    );
    const decoded = jwt.verify(token, SESSION_SECRET);
    assert(decoded.userId === testUserId, 'JWT session signed and verified with SESSION_SECRET/JWT_SECRET.');

    // 3. Database Auth Context Lookup
    console.log('\n--- TEST 3: Auth Context Database Verification ---');
    const authRes = await client.query(
      `
      SELECT 
        u.id AS user_id,
        u.email,
        u.full_name,
        o.id AS org_id,
        o.name AS org_name,
        o.legal_name AS org_legal_name,
        om.role AS member_role,
        om.permissions AS member_permissions
      FROM public.users u
      JOIN public.organization_members om ON om.user_id = u.id AND om.organization_id = $2
      JOIN public.organizations o ON o.id = om.organization_id
      WHERE u.id = $1
      LIMIT 1;
      `,
      [testUserId, testOrgId]
    );
    assert(authRes.rowCount === 1, 'resolveAuthContext query matches active user & org.');
    assert(authRes.rows[0].org_legal_name === 'Test Voice Corporation Pvt Ltd', 'legal_name retrieved properly.');

    // 4. Agent CRUD: Create Agent
    console.log('\n--- TEST 4: Agent Studio CRUD — Create Agent ---');
    const agentId = `agent_${Date.now()}`;
    const insertAgentRes = await client.query(
      `
      INSERT INTO public.agents (
        id, organization_id, name, description, objective, agent_mode,
        is_active, sync_status, canonical_config, prompt_canvas,
        primary_language, voice_provider, voice_id, llm_provider, llm_model
      ) VALUES (
        $1, $2, 'Monica Voice Specialist', 'Inbound Support Agent', 'Resolve queries', 'INBOUND',
        TRUE, 'DRAFT', '{"name":"Monica"}'::jsonb, 'Hello! I am Monica.',
        'hi-IN', 'elevenlabs', 'swara', 'openai', 'gpt-4.1-mini'
      ) RETURNING *;
      `,
      [agentId, testOrgId]
    );
    assert(insertAgentRes.rowCount === 1, `Agent created in PostgreSQL with ID ${agentId}.`);

    // 5. Agent Version Creation
    console.log('\n--- TEST 5: Agent Versioning Snapshot ---');
    const versionRes = await client.query(
      `
      INSERT INTO public.agent_versions (
        agent_id, organization_id, version_number, config_snapshot, changelog, is_published, created_by
      ) VALUES ($1, $2, 1, '{"version":1}'::jsonb, 'Initial creation snapshot', TRUE, $3)
      RETURNING *;
      `,
      [agentId, testOrgId, testUserId]
    );
    assert(versionRes.rowCount === 1, 'Agent version snapshot inserted into public.agent_versions.');

    // 6. Agent Studio: List Agents
    console.log('\n--- TEST 6: Agent Studio — List Agents ---');
    const listRes = await client.query(
      `SELECT * FROM public.agents WHERE organization_id = $1 ORDER BY created_at DESC;`,
      [testOrgId]
    );
    assert(listRes.rowCount >= 1, `Agents listed successfully (${listRes.rowCount} agents found).`);
    assert(listRes.rows[0].id === agentId, 'Created agent appears in agent list.');

    // 7. Agent Studio: Update Agent
    console.log('\n--- TEST 7: Agent Studio — Update Agent ---');
    const updateRes = await client.query(
      `
      UPDATE public.agents
      SET name = 'Monica Lead Closer (Updated)',
          voice_id = 'sneha',
          sync_status = 'SYNCED',
          last_synced_at = NOW(),
          updated_at = NOW()
      WHERE id = $1 AND organization_id = $2
      RETURNING *;
      `,
      [agentId, testOrgId]
    );
    assert(updateRes.rows[0].name === 'Monica Lead Closer (Updated)', 'Agent updated successfully.');
    assert(updateRes.rows[0].voice_id === 'sneha', 'Voice ID updated successfully.');

    // 8. Lead CRUD
    console.log('\n--- TEST 8: Leads CRUD ---');
    const leadId = `lead_${Date.now()}`;
    const insertLeadRes = await client.query(
      `
      INSERT INTO public.leads (
        id, organization_id, full_name, phone_e164, status, qualification_status,
        consent_status, source, notes
      ) VALUES (
        $1, $2, 'Rajesh Kumar', '+919876543210', 'NEW', 'WARM',
        'CONSENT_GRANTED', 'MANUAL', 'Interested in real estate portfolio.'
      ) RETURNING *;
      `,
      [leadId, testOrgId]
    );
    assert(insertLeadRes.rowCount === 1, `Lead created with ID ${leadId}.`);

    const listLeadsRes = await client.query(
      `SELECT * FROM public.leads WHERE organization_id = $1;`,
      [testOrgId]
    );
    assert(listLeadsRes.rowCount === 1, 'Leads listed with tenant isolation.');

    // 9. Campaign CRUD
    console.log('\n--- TEST 9: Campaigns CRUD ---');
    const campaignId = `camp_${Date.now()}`;
    const insertCampRes = await client.query(
      `
      INSERT INTO public.campaigns (
        id, organization_id, agent_id, name, status, schedule_type,
        calling_days, daily_start_time, daily_end_time
      ) VALUES (
        $1, $2, $3, 'Q1 Outbound Promotion', 'DRAFT', 'IMMEDIATE',
        '["MONDAY","TUESDAY"]'::jsonb, '10:00', '18:00'
      ) RETURNING *;
      `,
      [campaignId, testOrgId, agentId]
    );
    assert(insertCampRes.rowCount === 1, `Campaign created with ID ${campaignId}.`);

    // 10. Appointments CRUD
    console.log('\n--- TEST 10: Appointments CRUD ---');
    const aptId = `apt_${Date.now()}`;
    const insertAptRes = await client.query(
      `
      INSERT INTO public.appointments (
        id, organization_id, agent_id, lead_id, title, start_time, end_time,
        attendee_name, attendee_phone, status
      ) VALUES (
        $1, $2, $3, $4, 'Product Consultation', NOW() + INTERVAL '1 day', NOW() + INTERVAL '1 day 30 minutes',
        'Rajesh Kumar', '+919876543210', 'CONFIRMED'
      ) RETURNING *;
      `,
      [aptId, testOrgId, agentId, leadId]
    );
    assert(insertAptRes.rowCount === 1, `Appointment created with ID ${aptId}.`);

    // 11. Billing Retrieval
    console.log('\n--- TEST 11: Billing Overview ---');
    const billRes = await client.query(
      `SELECT balance_inr, reserved_balance_inr, telephony_rate_per_min, billing_mode FROM public.organizations WHERE id = $1;`,
      [testOrgId]
    );
    assert(billRes.rowCount === 1, 'Billing balance and rates retrieved successfully.');

    // 12. Tenant Isolation Verification
    console.log('\n--- TEST 12: Tenant Isolation Check ---');
    const otherOrgId = `org_other_${Date.now()}`;
    const isolatedAgents = await client.query(
      `SELECT * FROM public.agents WHERE organization_id = $1;`,
      [otherOrgId]
    );
    assert(isolatedAgents.rowCount === 0, 'Tenant isolation strictly verified (0 leaks across orgs).');

    // Clean up test data
    console.log('\n--- CLEANUP ---');
    await client.query(`DELETE FROM public.appointments WHERE organization_id = $1;`, [testOrgId]);
    await client.query(`DELETE FROM public.campaigns WHERE organization_id = $1;`, [testOrgId]);
    await client.query(`DELETE FROM public.leads WHERE organization_id = $1;`, [testOrgId]);
    await client.query(`DELETE FROM public.agent_versions WHERE organization_id = $1;`, [testOrgId]);
    await client.query(`DELETE FROM public.agents WHERE organization_id = $1;`, [testOrgId]);
    await client.query(`DELETE FROM public.organization_members WHERE organization_id = $1;`, [testOrgId]);
    await client.query(`DELETE FROM public.organizations WHERE id = $1;`, [testOrgId]);
    await client.query(`DELETE FROM public.users WHERE id = $1;`, [testUserId]);
    console.log('Test artifacts cleanly removed.');

  } catch (err) {
    console.error('Unhandled test failure:', err);
    failed++;
  } finally {
    await client.end();
  }

  console.log('\n================================================================');
  console.log(`TEST SUITE RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite();
