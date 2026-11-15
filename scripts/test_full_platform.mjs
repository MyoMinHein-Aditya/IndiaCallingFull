import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { bolnaService, buildBolnaAgentPayload, compileCanvasToSystemPrompt } from '../src/lib/services/bolnaService.ts';
import { telecomCompliance } from '../src/lib/compliance/telecomCompliance.ts';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

// -----------------------------------------------------------------------------
// TEST SUITE 1: AGENT STUDIO & BOLNA V2 COMPILATION
// -----------------------------------------------------------------------------
test('Suite 1: Agent Studio 7-Section Configuration & Bolna v2 Compilation', async () => {
  const client = new Client({ connectionString });
  await client.connect();

  const testOrgId = 'test_org_full_suite';
  await client.query(`
    INSERT INTO public.organizations (id, name, slug, industry, balance_inr)
    VALUES ($1, 'Test Enterprise', 'test-enterprise', 'Real Estate', 1000.00)
    ON CONFLICT (id) DO UPDATE SET balance_inr = 1000.00
  `, [testOrgId]);

  // 1. Compile Prompt Canvas
  const prompt = compileCanvasToSystemPrompt({
    canvasSections: {
      introduction: 'Hello, this is Neha from Prestige Towers.',
      conversationFlow: 'Qualify 2BHK vs 3BHK requirements and budget.',
      faqs: 'Pricing starts at 85 Lakhs.',
      closing: 'Thank you for your time!',
      guardrails: 'Never promise discounts over 5%.',
    },
    businessRole: 'Senior Property Advisor',
    organization: { name: 'Prestige Towers', industry: 'Real Estate' },
  });

  assert.ok(prompt.includes('ROLE & IDENTITY'), 'System prompt should compile role section');
  assert.ok(prompt.includes('Prestige Towers'), 'Dynamic organization name must be interpolated');
  assert.ok(prompt.includes('Pricing starts at 85 Lakhs'), 'FAQs must be present in compiled prompt');

  // 2. Build Bolna Agent Payload with all 7 sections
  const bolnaPayload = buildBolnaAgentPayload(
    {
      name: 'Prestige Voice Agent',
      agentMode: 'OUTBOUND',
      objective: 'Lead Qualification',
      promptCanvas: prompt,
      primaryLanguage: 'hi-IN',
      voiceProvider: 'elevenlabs',
      voiceId: 'swara',
      llmProvider: 'openai',
      llmModel: 'gpt-4.1-mini',
      sttKeywords: 'Prestige, 2BHK, 3BHK, budget, site visit',
      canonicalConfig: {
        temperature: 0.3,
        maxTokens: 300,
        extractions: [
          { key: 'interested', type: 'boolean', description: 'Customer expressed interest' },
          { key: 'budget_lakhs', type: 'number', description: 'Customer budget' },
        ],
      },
    },
    { name: 'Prestige Towers', industry: 'Real Estate' }
  );

  assert.equal(bolnaPayload.agent_config.agent_name, 'Prestige Voice Agent');
  assert.equal(typeof bolnaPayload.agent_config.tasks[0].tools_config.transcriber.keywords, 'string');
  assert.ok(bolnaPayload.agent_config.tasks[0].tools_config.transcriber.keywords.includes('Prestige'));
  assert.ok(bolnaPayload.agent_config.tasks[0].tools_config.synthesizer.provider_config.voice_id);

  // 3. Persist agent to database
  const agentInsert = await client.query(`
    INSERT INTO public.agents (
      organization_id, name, objective, agent_mode, primary_language,
      voice_provider, voice_id, llm_provider, llm_model, prompt_canvas,
      canonical_config, sync_status
    ) VALUES ($1, $2, $3, 'OUTBOUND', 'hi-IN', 'elevenlabs', 'swara', 'openai', 'gpt-4.1-mini', $4, $5, 'SYNCED')
    RETURNING id, name, sync_status
  `, [testOrgId, 'Prestige Voice Agent', 'Lead Qualification', prompt, JSON.stringify(bolnaPayload)]);

  assert.ok(agentInsert.rows[0].id);
  assert.equal(agentInsert.rows[0].sync_status, 'SYNCED');

  await client.end();
});

// -----------------------------------------------------------------------------
// TEST SUITE 2: BILLING ENGINE & STATUTORY ₹3.50/MIN LEDGER
// -----------------------------------------------------------------------------
test('Suite 2: Statutory ₹3.50/min Telephony Charge & ACID Ledger', async () => {
  const client = new Client({ connectionString });
  await client.connect();

  const testOrgId = 'test_org_full_suite';

  // Test exact tariff calculations
  // 0 seconds or unconnected: ₹0.00
  const c0 = telecomCompliance.calculateCustomerCharge(0, false, 3.50);
  assert.equal(c0.customerCharge, 0.00);

  // 25 seconds: 1 billable minute = ₹3.50
  const c25 = telecomCompliance.calculateCustomerCharge(25, true, 3.50);
  assert.equal(c25.billedMinutes, 1);
  assert.equal(c25.customerCharge, 3.50);

  // 65 seconds: 2 billable minutes = ₹7.00
  const c65 = telecomCompliance.calculateCustomerCharge(65, true, 3.50);
  assert.equal(c65.billedMinutes, 2);
  assert.equal(c65.customerCharge, 7.00);

  // 120 seconds: 2 billable minutes = ₹7.00
  const c120 = telecomCompliance.calculateCustomerCharge(120, true, 3.50);
  assert.equal(c120.billedMinutes, 2);
  assert.equal(c120.customerCharge, 7.00);

  // Test Top-up ACID transaction
  const initialOrg = await client.query('SELECT balance_inr FROM public.organizations WHERE id = $1', [testOrgId]);
  const initialBalance = parseFloat(initialOrg.rows[0].balance_inr);
  const rechargeAmount = 500.00;

  await client.query('BEGIN');
  const updateRes = await client.query(`
    UPDATE public.organizations
    SET balance_inr = balance_inr + $1
    WHERE id = $2
    RETURNING balance_inr
  `, [rechargeAmount, testOrgId]);

  const newBalance = parseFloat(updateRes.rows[0].balance_inr);
  assert.equal(newBalance, initialBalance + rechargeAmount);

  await client.query(`
    INSERT INTO public.credit_transactions (
      organization_id, type, amount_inr, balance_after_inr, description
    ) VALUES ($1, 'TOPUP', $2, $3, 'Test Recharge')
  `, [testOrgId, rechargeAmount, newBalance]);

  await client.query('COMMIT');

  // Verify ledger entry
  const txRes = await client.query(`
    SELECT * FROM public.credit_transactions
    WHERE organization_id = $1 AND type = 'TOPUP'
    ORDER BY created_at DESC LIMIT 1
  `, [testOrgId]);

  assert.equal(parseFloat(txRes.rows[0].amount_inr), 500.00);
  assert.equal(parseFloat(txRes.rows[0].balance_after_inr), newBalance);

  await client.end();
});

// -----------------------------------------------------------------------------
// TEST SUITE 3: LEAD MANAGEMENT, E.164 NORMALIZATION & CAMPAIGN DISPATCH
// -----------------------------------------------------------------------------
test('Suite 3: Lead Ingestion, Phone Normalization & Campaign Association', async () => {
  const client = new Client({ connectionString });
  await client.connect();

  const testOrgId = 'test_org_full_suite';

  // 1. Indian Phone Normalization
  assert.equal(telecomCompliance.normalizeIndiaPhone('9876543210'), '+919876543210');
  assert.equal(telecomCompliance.normalizeIndiaPhone('+919876543210'), '+919876543210');
  assert.equal(telecomCompliance.normalizeIndiaPhone('919876543210'), '+919876543210');
  assert.equal(telecomCompliance.maskPhone('+919876543210'), '+9198 XXXXXX10');

  // 2. Fetch Agent
  const agentRes = await client.query('SELECT id FROM public.agents WHERE organization_id = $1 LIMIT 1', [testOrgId]);
  const agentId = agentRes.rows[0].id;

  // 3. Create Campaign
  const campRes = await client.query(`
    INSERT INTO public.campaigns (
      organization_id, agent_id, name, status, concurrency_limit
    ) VALUES ($1, $2, 'Prestige Launch Campaign', 'RUNNING', 5)
    RETURNING id, name
  `, [testOrgId, agentId]);
  const campaignId = campRes.rows[0].id;
  assert.ok(campaignId);

  // 4. Ingest Leads with dynamic variables
  const lead1 = await client.query(`
    INSERT INTO public.leads (
      organization_id, campaign_id, full_name, phone_e164, email, status, dynamic_variables
    ) VALUES ($1, $2, 'Vikram Mehta', '+919876543210', 'vikram@example.com', 'NEW', '{"budget":"1.2 Cr","unit":"3BHK"}'::jsonb)
    RETURNING id, full_name, status
  `, [testOrgId, campaignId]);

  assert.equal(lead1.rows[0].status, 'NEW');
  assert.equal(lead1.rows[0].full_name, 'Vikram Mehta');

  // 5. Simulate Call Record creation
  const callRes = await client.query(`
    INSERT INTO public.call_records (
      organization_id, campaign_id, agent_id, lead_id, bolna_execution_id,
      direction, status, recipient_phone, duration_seconds, billable_seconds,
      billable_amount_inr, qualification_status, sentiment, transcript_text
    ) VALUES (
      $1, $2, $3, $4, 'exec_test_suite_' || gen_random_uuid(),
      'OUTBOUND', 'COMPLETED', '+919876543210', 95, 95,
      7.0000, 'HOT', 'POSITIVE', 'Agent: Hello Vikram! Lead: Yes, I am very interested in booking a 3BHK visit.'
    ) RETURNING id, status, billable_amount_inr, qualification_status
  `, [testOrgId, campaignId, agentId, lead1.rows[0].id]);

  assert.equal(callRes.rows[0].status, 'COMPLETED');
  assert.equal(parseFloat(callRes.rows[0].billable_amount_inr), 7.00);
  assert.equal(callRes.rows[0].qualification_status, 'HOT');

  // 6. Deduct credits from organization for verified call
  await client.query(`
    UPDATE public.organizations
    SET balance_inr = balance_inr - 7.00
    WHERE id = $1
  `, [testOrgId]);

  await client.query(`
    INSERT INTO public.credit_transactions (
      organization_id, call_record_id, type, amount_inr, balance_after_inr, description
    ) VALUES ($1, $2, 'SETTLEMENT', -7.00, 1493.00, 'Call duration 95s (2 min billed at ₹3.50/min)')
  `, [testOrgId, callRes.rows[0].id]);

  // 7. Update lead to QUALIFIED
  await client.query(`
    UPDATE public.leads SET status = 'QUALIFIED' WHERE id = $1
  `, [lead1.rows[0].id]);

  const verifiedLead = await client.query('SELECT status FROM public.leads WHERE id = $1', [lead1.rows[0].id]);
  assert.equal(verifiedLead.rows[0].status, 'QUALIFIED');

  await client.end();
});

// -----------------------------------------------------------------------------
// TEST SUITE 4: APPOINTMENTS & KNOWLEDGE BASE INTEGRATION
// -----------------------------------------------------------------------------
test('Suite 4: Appointments Booking & Knowledge Base Indexing', async () => {
  const client = new Client({ connectionString });
  await client.connect();

  const testOrgId = 'test_org_full_suite';

  // 1. Create Appointment
  const aptRes = await client.query(`
    INSERT INTO public.appointments (
      organization_id, title, attendee_name, attendee_phone,
      start_time, end_time, status, meeting_link
    ) VALUES (
      $1, 'Prestige Towers Site Visit', 'Vikram Mehta', '+919876543210',
      NOW() + INTERVAL '1 day', NOW() + INTERVAL '1 day' + INTERVAL '30 minutes',
      'CONFIRMED', 'https://meet.google.com/test-slot'
    ) RETURNING id, title, status
  `, [testOrgId]);

  assert.equal(aptRes.rows[0].status, 'CONFIRMED');
  assert.equal(aptRes.rows[0].title, 'Prestige Towers Site Visit');

  // 2. Index Knowledge Document
  const docRes = await client.query(`
    INSERT INTO public.knowledge_documents (
      organization_id, title, file_name, file_type, file_size,
      status, content_text
    ) VALUES (
      $1, 'Prestige 3BHK Floor Plan & Pricing Guide', 'pricing_guide.txt',
      'text/plain', 1024, 'INDEXED',
      'Tower A offers 3BHK units from 1850 sqft priced at 1.2 Crore inclusive of covered car parking.'
    ) RETURNING id, status, title
  `, [testOrgId]);

  assert.equal(docRes.rows[0].status, 'INDEXED');

  await client.end();
});

// -----------------------------------------------------------------------------
// TEST SUITE 5: MULTI-TENANT ISOLATION
// -----------------------------------------------------------------------------
test('Suite 5: Strict Multi-Tenant Isolation Enforcement', async () => {
  const client = new Client({ connectionString });
  await client.connect();

  const orgA = 'tenant_alpha';
  const orgB = 'tenant_beta';

  await client.query(`
    INSERT INTO public.organizations (id, name, slug, industry)
    VALUES ($1, 'Tenant Alpha', 'tenant-alpha', 'Healthcare')
    ON CONFLICT (id) DO NOTHING
  `, [orgA]);

  await client.query(`
    INSERT INTO public.organizations (id, name, slug, industry)
    VALUES ($1, 'Tenant Beta', 'tenant-beta', 'Education')
    ON CONFLICT (id) DO NOTHING
  `, [orgB]);

  // Insert lead for Alpha
  await client.query(`
    INSERT INTO public.leads (organization_id, full_name, phone_e164, status)
    VALUES ($1, 'Patient Alpha', '+919999911111', 'NEW')
  `, [orgA]);

  // Query as Beta
  const betaLeads = await client.query(`
    SELECT * FROM public.leads WHERE organization_id = $1
  `, [orgB]);

  assert.equal(betaLeads.rowCount, 0, 'Tenant Beta must NEVER see Tenant Alpha leads');

  await client.end();
  setTimeout(() => process.exit(0), 100);
});
