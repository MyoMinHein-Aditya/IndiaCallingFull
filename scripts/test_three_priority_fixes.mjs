import assert from 'assert';
import pg from 'pg';
import {
  FIXED_LLM_PROVIDER,
  FIXED_LLM_MODEL_FAMILY_NAME,
  DEFAULT_AZURE_DEPLOYMENT,
  DEFAULT_LLM_MAX_TOKENS,
  DEFAULT_LLM_TEMPERATURE,
  getFixedLlmDeployment,
  isApprovedLlmProvider,
  isApprovedLlmModel,
  validateLlmParameters,
} from '../src/lib/services/llmRegistry';
import {
  buildBolnaAgentPayload,
  compareConfiguration,
} from '../src/lib/services/bolnaService';
import { demoBillingService } from '../src/lib/billing/demoBillingService';

const { Pool } = pg;
const pool = new Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

async function runTests() {
  console.log('=================================================================');
  console.log('RUNNING INDIA CALLING — THREE PRIORITY FIXES ACCEPTANCE SUITE');
  console.log('=================================================================\n');

  let passed = 0;
  let total = 0;

  function test(name, fn) {
    total++;
    try {
      fn();
      console.log(`  [PASS] Test ${total}: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] Test ${total}: ${name}`);
      console.error(`         ${err.message}`);
    }
  }

  async function testAsync(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  [PASS] Test ${total}: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] Test ${total}: ${name}`);
      console.error(`         ${err.message}`);
    }
  }

  console.log('--- TASK 1: FIXED BOLNA INTELLIGENCE CONFIGURATION ---');

  test('LLM Registry locks provider to Azure and model to gpt-4.1-mini cluster', () => {
    assert.strictEqual(FIXED_LLM_PROVIDER, 'azure');
    assert.strictEqual(DEFAULT_AZURE_DEPLOYMENT, 'gpt-4.1-mini cluster');
    assert.strictEqual(FIXED_LLM_MODEL_FAMILY_NAME, 'gpt-4.1-mini cluster');
    assert.strictEqual(DEFAULT_LLM_MAX_TOKENS, 300);
    assert.strictEqual(DEFAULT_LLM_TEMPERATURE, 0.15);
  });

  test('Provider and Model approval checks', () => {
    assert.strictEqual(isApprovedLlmProvider('azure'), true);
    assert.strictEqual(isApprovedLlmProvider('azure-openai'), true);
    assert.strictEqual(isApprovedLlmProvider('groq'), false);
    assert.strictEqual(isApprovedLlmProvider('anthropic'), false);

    assert.strictEqual(isApprovedLlmModel('gpt-4.1-mini cluster'), true);
    assert.strictEqual(isApprovedLlmModel('gpt-4.1-mini'), true);
    assert.strictEqual(isApprovedLlmModel('llama-3.3-70b-versatile'), false);
  });

  test('validateLlmParameters enforces application defaults (tokens: 300, temp: 0.15)', () => {
    const params = validateLlmParameters({});
    assert.strictEqual(params.temperature, 0.15);
    assert.strictEqual(params.maxTokens, 300);
  });

  test('buildBolnaAgentPayload constructs azure + gpt-4.1-mini cluster + 300 tokens + 0.15 temp', () => {
    const payload = buildBolnaAgentPayload({
      name: 'Test Voice Agent',
      temperature: 0.15,
      maxTokens: 300,
    });
    const llm = payload.agent_config.tasks[0].tools_config.llm_agent.llm_config;
    assert.strictEqual(llm.provider, 'azure');
    assert.strictEqual(llm.model, 'gpt-4.1-mini cluster');
    assert.strictEqual(llm.temperature, 0.15);
    assert.strictEqual(llm.max_tokens, 300);
  });

  test('compareConfiguration verifies remote Azure Intelligence parity', () => {
    const canonical = {
      name: 'Test Agent',
      temperature: 0.15,
      maxTokens: 300,
    };
    const matchingRemote = {
      agent_name: 'Test Agent',
      tasks: [
        {
          tools_config: {
            llm_agent: {
              llm_config: {
                provider: 'azure',
                model: 'gpt-4.1-mini cluster',
                temperature: 0.15,
                max_tokens: 300,
              },
            },
          },
        },
      ],
    };
    const parity = compareConfiguration(canonical, matchingRemote);
    const providerField = parity.fields.find(f => f.name === 'llm_provider');
    const modelField = parity.fields.find(f => f.name === 'llm_model');
    const tempField = parity.fields.find(f => f.name === 'temperature');
    const tokensField = parity.fields.find(f => f.name === 'max_tokens');

    assert.strictEqual(providerField.status, 'SYNCED');
    assert.strictEqual(modelField.status, 'SYNCED');
    assert.strictEqual(tempField.status, 'SYNCED');
    assert.strictEqual(tokensField.status, 'SYNCED');
  });

  test('compareConfiguration flags MISMATCH when remote provider or model is different', () => {
    const canonical = {
      name: 'Test Agent',
      temperature: 0.15,
      maxTokens: 300,
    };
    const mismatchedRemote = {
      agent_name: 'Test Agent',
      tasks: [
        {
          tools_config: {
            llm_agent: {
              llm_config: {
                provider: 'groq',
                model: 'llama-3.3-70b-versatile',
                temperature: 0.3,
                max_tokens: 250,
              },
            },
          },
        },
      ],
    };
    const parity = compareConfiguration(canonical, mismatchedRemote);
    const providerField = parity.fields.find(f => f.name === 'llm_provider');
    const modelField = parity.fields.find(f => f.name === 'llm_model');

    assert.strictEqual(providerField.status, 'MISMATCH');
    assert.strictEqual(modelField.status, 'MISMATCH');
  });

  console.log('\n--- TASK 2: BOLNA HUMAN CALL TRANSFER FUNCTION TOOL ---');

  test('buildBolnaAgentPayload creates transfer_call tool for Phone destination (E.164)', () => {
    const payload = buildBolnaAgentPayload({
      name: 'Test Agent',
      transfer_enabled: true,
      transfer_destination_type: 'PHONE',
      transfer_destination: '+919876543210',
      transfer_prompt: 'Transfer when customer asks for a live agent',
      transfer_pre_tool_message: "Sure, I'll connect you right now.",
    });

    const tools = payload.agent_config.tasks[0].tools_config.llm_agent.tools;
    const transferTool = tools.find(t => t.name === 'transfer_call');
    assert(transferTool, 'transfer_call tool must be present in tools array');
    assert.strictEqual(transferTool.description, 'Transfer when customer asks for a live agent');
    assert.strictEqual(transferTool.pre_call_message, "Sure, I'll connect you right now.");
    assert.strictEqual(transferTool.parameters.properties.transfer_destination.default, '+919876543210');
    assert.strictEqual(transferTool.parameters.properties.destination_type.default, 'phone');
  });

  test('buildBolnaAgentPayload creates transfer_call tool for SIP URI destination', () => {
    const payload = buildBolnaAgentPayload({
      name: 'Test Agent',
      transfer_enabled: true,
      transfer_destination_type: 'SIP',
      transfer_destination: 'sip:sales@sip.telephony.com',
      transfer_prompt: 'Transfer to sales SIP trunk on request',
      transfer_pre_tool_message: 'Transferring to senior desk.',
    });

    const tools = payload.agent_config.tasks[0].tools_config.llm_agent.tools;
    const transferTool = tools.find(t => t.name === 'transfer_call');
    assert(transferTool, 'transfer_call tool must be present for SIP destination');
    assert.strictEqual(transferTool.parameters.properties.destination_type.default, 'sip');
    assert.strictEqual(transferTool.parameters.properties.transfer_destination.default, 'sip:sales@sip.telephony.com');
  });

  test('compareConfiguration verifies remote transfer_call tool synchronization', () => {
    const canonical = {
      transfer_enabled: true,
      transfer_destination_type: 'PHONE',
      transfer_destination: '+919876543210',
      transfer_prompt: 'Transfer when caller requests assistance',
      transfer_pre_tool_message: "Sure, I'll connect you.",
    };

    const matchingRemote = {
      tasks: [
        {
          tools_config: {
            llm_agent: {
              tools: [
                {
                  name: 'transfer_call',
                  description: 'Transfer when caller requests assistance',
                  pre_call_message: "Sure, I'll connect you.",
                  parameters: {
                    properties: {
                      transfer_destination: { default: '+919876543210' },
                    },
                  },
                },
              ],
            },
          },
        },
      ],
    };

    const parity = compareConfiguration(canonical, matchingRemote);
    const transferField = parity.fields.find(f => f.name === 'transfer_call_tool');
    assert.strictEqual(transferField.status, 'SYNCED');
  });

  await testAsync('Database schema stores transfer configuration columns on agents table', async () => {
    const res = await pool.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'agents'
        AND column_name IN (
          'transfer_enabled',
          'transfer_destination_type',
          'transfer_destination',
          'transfer_pre_tool_message',
          'transfer_sync_status',
          'transfer_prompt',
          'transfer_number'
        );
    `);
    const cols = res.rows.map(r => r.column_name);
    assert(cols.includes('transfer_enabled'), 'transfer_enabled column missing');
    assert(cols.includes('transfer_destination_type'), 'transfer_destination_type column missing');
    assert(cols.includes('transfer_destination'), 'transfer_destination column missing');
    assert(cols.includes('transfer_pre_tool_message'), 'transfer_pre_tool_message column missing');
    assert(cols.includes('transfer_sync_status'), 'transfer_sync_status column missing');
  });

  console.log('\n--- TASK 3: DEMO PAYMENT, GST AND INVOICE MODULE ---');

  test('Customer billing rule ₹3.50/min ceiling rounding formula', () => {
    const testCases = [
      { sec: 8, expMin: 1, expAmt: 3.50 },
      { sec: 35, expMin: 1, expAmt: 3.50 },
      { sec: 60, expMin: 1, expAmt: 3.50 },
      { sec: 61, expMin: 2, expAmt: 7.00 },
      { sec: 120, expMin: 2, expAmt: 7.00 },
      { sec: 180, expMin: 3, expAmt: 10.50 },
      { sec: 240, expMin: 4, expAmt: 14.00 },
      { sec: 300, expMin: 5, expAmt: 17.50 },
    ];

    for (const tc of testCases) {
      const { billableMinutes, amountInr } = demoBillingService.calculateCallCharge(tc.sec);
      assert.strictEqual(billableMinutes, tc.expMin, `Expected ${tc.expMin} min for ${tc.sec}s`);
      assert.strictEqual(amountInr, tc.expAmt, `Expected ₹${tc.expAmt} for ${tc.sec}s`);
    }
  });

  await testAsync('demoBillingService.getDemoOverview returns correct demo structure and isolation', async () => {
    const overview = await demoBillingService.getDemoOverview('org_test_demo_999', 18.0);
    assert.strictEqual(overview.paymentGatewayStatus, 'Not Integrated');
    assert.strictEqual(overview.demoMode, true);
    assert.strictEqual(overview.demoGst.registrationStatus, 'Not Registered');
    assert.strictEqual(overview.demoGst.gstin, 'DEMO-NOT-REGISTERED');
    assert.strictEqual(overview.demoGst.taxMode, 'Demonstration Only');
    assert.strictEqual(overview.demoGst.taxRatePercent, 18.0);
    assert(overview.demoGst.cgstInr > 0, 'CGST must be computed');
    assert(overview.demoGst.sgstInr > 0, 'SGST must be computed');
    assert(overview.demoPayments.length > 0, 'Demo payment sample records must be seeded');
  });

  await testAsync('demoBillingService.generateDemoInvoice creates isolated demo invoice', async () => {
    const inv = await demoBillingService.generateDemoInvoice('org_test_demo_999', {
      taxRatePercent: 18.0,
    });
    assert(inv.id.startsWith('demo_inv_'), 'ID must start with demo_inv_');
    assert(inv.invoiceNumber.startsWith('DEMO-INV-'), 'Invoice number must have DEMO-INV- prefix');
    assert.strictEqual(inv.status, 'DEMO_ISSUED');
    assert(inv.totalAmountInr > 0, 'Total amount must be calculated');

    // Verify it is in public.demo_invoices and NOT in public.invoices
    const demoCheck = await pool.query('SELECT id FROM public.demo_invoices WHERE id = $1', [inv.id]);
    assert.strictEqual(demoCheck.rowCount, 1, 'Must exist in demo_invoices');

    const realCheck = await pool.query('SELECT id FROM public.invoices WHERE id = $1', [inv.id]);
    assert.strictEqual(realCheck.rowCount, 0, 'Must NEVER exist in production invoices table');
  });

  await testAsync('demoBillingService.recordDemoPayment simulates payment without ledger impact', async () => {
    // Generate an invoice
    const inv = await demoBillingService.generateDemoInvoice('org_test_demo_999');
    const payment = await demoBillingService.recordDemoPayment('org_test_demo_999', inv.id, inv.totalAmountInr);

    assert(payment.id.startsWith('demo_pay_'), 'Payment ID must start with demo_pay_');
    assert(payment.payment_reference.startsWith('DEMO-REF-'), 'Reference must be demo');
    assert.strictEqual(payment.status, 'DEMO_SETTLED');

    // Verify invoice marked DEMO_PAID
    const invCheck = await pool.query('SELECT status, amount_paid_inr FROM public.demo_invoices WHERE id = $1', [inv.id]);
    assert.strictEqual(invCheck.rows[0].status, 'DEMO_PAID');

    // Verify ZERO real ledger and real payment records
    const payCheck = await pool.query('SELECT id FROM public.invoice_payments WHERE payment_reference = $1', [payment.payment_reference]);
    assert.strictEqual(payCheck.rowCount, 0, 'Must NEVER write to production invoice_payments');

    const ledgerCheck = await pool.query('SELECT id FROM public.billing_ledger WHERE id = $1', [payment.id]);
    assert.strictEqual(ledgerCheck.rowCount, 0, 'Must NEVER write to production billing_ledger');
  });

  console.log('\n=================================================================');
  console.log(`TOTAL TESTS: ${total} | PASSED: ${passed} | FAILED: ${total - passed}`);
  console.log('=================================================================');

  await pool.end();
  if (passed !== total) process.exit(1);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
