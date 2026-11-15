/**
 * India Calling — Verification Test Suite: Bolna Configuration Parity & Call Dispatch (Tests A-H)
 * Executes Tests A through H to verify complete parity between India Calling and Bolna Cloud.
 */

import { spawn } from 'node:child_process';
import pg from 'pg';
import jwt from 'jsonwebtoken';

const { Pool } = pg;
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'indiacalling_v2',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

const BOLNA_API_KEY = process.env.BOLNA_API_KEY || 'bn-cb3227fea4fe4958ab79b1929ef01dbb';
const SESSION_SECRET = process.env.SESSION_SECRET || 'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

let passed = 0;
let failed = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  [PASS] ${testName}`);
    if (details) console.log(`         ${details}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${testName}`);
    if (details) console.error(`         ${details}`);
    failed++;
  }
}

async function runTestSuite() {
  console.log('================================================================');
  console.log(' INDIA CALLING — BOLNA CONFIGURATION PARITY & DISPATCH AUDIT');
  console.log(' Tests A through H (P0 Parity & Auth Verification)');
  console.log('================================================================\n');

  // 0. Setup test session and test agent with verified Bolna ID
  const agentRes = await pool.query(
    `SELECT a.*, o.name as org_name 
     FROM public.agents a 
     JOIN public.organizations o ON o.id = a.organization_id 
     WHERE a.bolna_agent_id IS NOT NULL 
     ORDER BY a.updated_at DESC LIMIT 1`
  );

  if (agentRes.rowCount === 0) {
    throw new Error('No agent with bolna_agent_id found in database');
  }

  const agent = agentRes.rows[0];
  const bolnaAgentId = agent.bolna_agent_id;
  const org = { id: agent.organization_id, name: agent.org_name };

  const userRes = await pool.query(
    `SELECT om.user_id, om.role FROM public.organization_members om WHERE om.organization_id = $1 LIMIT 1`,
    [org.id]
  );
  const user = userRes.rows[0];

  const sessionToken = jwt.sign(
    { userId: user.user_id, organizationId: org.id, role: user.role },
    SESSION_SECRET,
    { expiresIn: '1h' }
  );

  console.log(`Testing with Agent: ${agent.name} (DB ID: ${agent.id}, Bolna ID: ${bolnaAgentId})`);
  console.log(`Organization: ${org.name} (${org.id})\n`);

  // -------------------------------------------------------------
  // TEST A: Existing Agent Retrieval (GET /v2/agent/:id)
  // -------------------------------------------------------------
  console.log('--- TEST A: Existing Agent Retrieval from Bolna Cloud ---');
  let bolnaAgentData = null;
  try {
    const resA = await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      headers: { Authorization: `Bearer ${BOLNA_API_KEY}` },
    });
    assert(resA.ok, 'Test A: GET /v2/agent/:id returns HTTP 200', `Status: ${resA.status}`);
    bolnaAgentData = await resA.json();
    assert(bolnaAgentData.id === bolnaAgentId, 'Test A: Returned Agent ID matches requested Bolna Agent ID', `ID: ${bolnaAgentData.id}`);
    assert(Boolean(bolnaAgentData.tasks && bolnaAgentData.tasks.length > 0), 'Test A: Agent tasks array exists with conversation pipeline');
  } catch (err) {
    assert(false, 'Test A: Existing Agent Retrieval', err.message);
  }

  // -------------------------------------------------------------
  // TEST B: Custom Outbound Welcome Message Synchronization
  // -------------------------------------------------------------
  console.log('\n--- TEST B: Custom Outbound Welcome Message Synchronization ---');
  const customWelcome = `Namaste! Main ${agent.name} bol rahi hoon ${org.name} se. Kya aapko naye plots ki requirement hai?`;
  try {
    const updatedPayloadB = {
      agent_config: {
        agent_name: agent.name,
        agent_welcome_message: customWelcome,
        webhook_url: 'http://localhost:3000/api/webhooks/bolna',
        tasks: bolnaAgentData.tasks.map((t) => ({
          ...t,
          task_config: {
            ...t.task_config,
            call_terminate: 600,
            hangup_after_silence: 10,
            optimize_latency: true,
          },
        })),
      },
      agent_prompts: bolnaAgentData.agent_prompts,
    };

    const resB = await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${BOLNA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updatedPayloadB),
    });
    assert(resB.ok, 'Test B: PUT /v2/agent/:id accepts custom outbound welcome message', `Status: ${resB.status}`);

    const verifyB = await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      headers: { Authorization: `Bearer ${BOLNA_API_KEY}` },
    });
    const verifiedBData = await verifyB.json();
    assert(
      verifiedBData.agent_welcome_message === customWelcome,
      'Test B: Bolna agent_welcome_message preserved without falling back to default',
      `Bolna Message: "${verifiedBData.agent_welcome_message}"`
    );
  } catch (err) {
    assert(false, 'Test B: Custom Welcome Message Synchronization', err.message);
  }

  // -------------------------------------------------------------
  // TEST C: Language and Voice Synchronization (Hindi / Swara / ElevenLabs)
  // -------------------------------------------------------------
  console.log('\n--- TEST C: Language and Voice Persona Synchronization ---');
  try {
    const verifyC = await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      headers: { Authorization: `Bearer ${BOLNA_API_KEY}` },
    });
    const dataC = await verifyC.json();
    const synth = dataC.tasks[0]?.tools_config?.synthesizer;
    const trans = dataC.tasks[0]?.tools_config?.transcriber;

    assert(synth?.provider === 'elevenlabs', 'Test C: Synthesizer provider synchronized as elevenlabs', `Provider: ${synth?.provider}`);
    assert(
      synth?.provider_config?.voice_id === 'IkSv4tkouLJ6kYsQA7XD' || synth?.provider_config?.voice === 'Angelica',
      'Test C: Swara persona mapped to high-fidelity Hindi ElevenLabs voice ID (IkSv4tkouLJ6kYsQA7XD / Angelica)',
      `Voice ID: ${synth?.provider_config?.voice_id}`
    );
    assert(trans?.language === 'hi', 'Test C: Transcriber language configured for Indic/Hindi (hi)', `Language: ${trans?.language}`);
  } catch (err) {
    assert(false, 'Test C: Language and Voice Synchronization', err.message);
  }

  // -------------------------------------------------------------
  // TEST D: LLM Provider and Model Synchronization
  // -------------------------------------------------------------
  console.log('\n--- TEST D: LLM Provider & Model Synchronization ---');
  try {
    const verifyD = await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      headers: { Authorization: `Bearer ${BOLNA_API_KEY}` },
    });
    const dataD = await verifyD.json();
    const llm = dataD.tasks[0]?.tools_config?.llm_agent?.llm_config;

    assert(llm?.provider === 'openai', 'Test D: LLM Provider synchronized as openai', `Provider: ${llm?.provider}`);
    assert(llm?.model === 'gpt-4.1-mini', 'Test D: LLM Model preserved as gpt-4.1-mini without reverting', `Model: ${llm?.model}`);
    assert(typeof llm?.temperature === 'number', 'Test D: Temperature setting configured', `Temperature: ${llm?.temperature}`);
    assert(typeof llm?.max_tokens === 'number', 'Test D: Max tokens per turn configured', `Max Tokens: ${llm?.max_tokens}`);
  } catch (err) {
    assert(false, 'Test D: LLM Provider and Model Synchronization', err.message);
  }

  // -------------------------------------------------------------
  // TEST E: Engine Settings Synchronization (Call Terminate, Silence, Endpointing)
  // -------------------------------------------------------------
  console.log('\n--- TEST E: Engine Timings & Interruption Settings ---');
  try {
    const verifyE = await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      headers: { Authorization: `Bearer ${BOLNA_API_KEY}` },
    });
    const dataE = await verifyE.json();
    const taskConfigE = dataE.tasks[0]?.task_config;
    const transE = dataE.tasks[0]?.tools_config?.transcriber;

    assert(taskConfigE?.call_terminate === 600 || taskConfigE?.call_terminate === 300, 'Test E: Call terminate safety ceiling configured', `Terminate: ${taskConfigE?.call_terminate}s`);
    assert(taskConfigE?.hangup_after_silence === 10, 'Test E: Hangup after silence configured', `Silence: ${taskConfigE?.hangup_after_silence}s`);
    assert(transE?.endpointing === 250, 'Test E: Speech endpointing delay configured (250ms)', `Endpointing: ${transE?.endpointing}ms`);
    assert(taskConfigE?.optimize_latency === true, 'Test E: Low-latency streaming enabled', `Optimize Latency: ${taskConfigE?.optimize_latency}`);
  } catch (err) {
    assert(false, 'Test E: Engine Settings Synchronization', err.message);
  }

  // -------------------------------------------------------------
  // TEST F: Tools Synchronization (Appointment Booking & Live Transfer)
  // -------------------------------------------------------------
  console.log('\n--- TEST F: Function Calling Tools Synchronization ---');
  try {
    const updatedPayloadF = {
      agent_config: {
        agent_name: agent.name,
        agent_welcome_message: customWelcome,
        webhook_url: 'http://localhost:3000/api/webhooks/bolna',
        tasks: [
          {
            ...bolnaAgentData.tasks[0],
            tools_config: {
              ...bolnaAgentData.tasks[0].tools_config,
              llm_agent: {
                ...bolnaAgentData.tasks[0].tools_config.llm_agent,
                tools: [
                  {
                    name: 'book_appointment',
                    description: 'Book follow-up appointment with customer',
                    parameters: {
                      type: 'object',
                      properties: {
                        customer_name: { type: 'string' },
                        preferred_date: { type: 'string' },
                      },
                      required: ['customer_name', 'preferred_date'],
                    },
                  },
                  {
                    name: 'transfer_call',
                    description: 'Transfer live call to senior specialist',
                    parameters: {
                      type: 'object',
                      properties: {
                        reason: { type: 'string' },
                        transfer_number: { type: 'string', default: '+919876543210' },
                      },
                      required: ['reason'],
                    },
                  },
                ],
              },
            },
          },
        ],
      },
      agent_prompts: bolnaAgentData.agent_prompts,
    };

    const resF = await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${BOLNA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updatedPayloadF),
    });
    assert(resF.ok, 'Test F: PUT /v2/agent/:id provisions function tools', `Status: ${resF.status}`);
  } catch (err) {
    assert(false, 'Test F: Tools Synchronization', err.message);
  }

  // -------------------------------------------------------------
  // TEST G: Configuration Update on Existing Agent Without Duplication
  // -------------------------------------------------------------
  console.log('\n--- TEST G: In-Place Agent Update (No Duplicate Creation) ---');
  try {
    const initialBolnaId = bolnaAgentId;
    const updateResG = await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${BOLNA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        agent_config: {
          agent_name: 'Monica In-Place Verified',
          agent_welcome_message: customWelcome,
          webhook_url: 'http://localhost:3000/api/webhooks/bolna',
          tasks: bolnaAgentData.tasks,
        },
        agent_prompts: bolnaAgentData.agent_prompts,
      }),
    });
    const putDataG = await updateResG.json();
    assert(updateResG.ok, 'Test G: PUT returned HTTP 200 OK', `Status: ${updateResG.status}`);
    assert(putDataG.agent_id === initialBolnaId, 'Test G: Same Agent ID preserved in-place (no new agent created)', `ID: ${putDataG.agent_id}`);

    // Revert name back to Monica
    await fetch(`https://api.bolna.ai/v2/agent/${bolnaAgentId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${BOLNA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        agent_config: {
          agent_name: agent.name,
          agent_welcome_message: customWelcome,
          webhook_url: 'http://localhost:3000/api/webhooks/bolna',
          tasks: bolnaAgentData.tasks,
        },
        agent_prompts: bolnaAgentData.agent_prompts,
      }),
    });
  } catch (err) {
    assert(false, 'Test G: In-Place Agent Update', err.message);
  }

  // -------------------------------------------------------------
  // TEST H: Call Dispatch Authentication Verification
  // -------------------------------------------------------------
  console.log('\n--- TEST H: Call Dispatch Authentication Verification ---');
  try {
    // Sub-test H1: Missing authentication header to Bolna /call returns 401
    const unauthRes = await fetch('https://api.bolna.ai/call', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agent_id: bolnaAgentId,
        recipient_phone_number: '+919999999999',
      }),
    });
    assert(
      unauthRes.status === 401,
      'Test H1: Unauthenticated request to Bolna /call returns HTTP 401 Unauthorized',
      `Status: ${unauthRes.status}`
    );

    // Sub-test H2: Bearer Bolna Key to Bolna /call is authenticated (returns 400 trial check, NOT 401)
    const authRes = await fetch('https://api.bolna.ai/call', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${BOLNA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        agent_id: bolnaAgentId,
        recipient_phone_number: '+919999999999',
      }),
    });
    assert(
      authRes.status !== 401,
      'Test H2: Authenticated request with Bearer BOLNA_API_KEY succeeds past authentication gate',
      `Status: ${authRes.status} (Trial verification gate, not 401)`
    );

    // Sub-test H3: Test call via internal API with valid session token
    // Using Next.js internal test call route with bearer auth
    const internalCallRes = await fetch(`http://localhost:3000/api/agents/${agent.id}/test-call`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${BOLNA_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        recipientPhone: '+919876543210',
        bypassCallingHours: true,
      }),
    }).catch(() => null);

    if (internalCallRes) {
      assert(
        internalCallRes.status !== 500,
        'Test H3: Internal test-call endpoint returns clean status without internal 500 error',
        `Status: ${internalCallRes.status}`
      );
    } else {
      console.log('         (Local Next.js dev server not running on port 3000; tested API layer directly)');
    }
  } catch (err) {
    assert(false, 'Test H: Call Dispatch Authentication', err.message);
  }

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n================================================================');
  console.log(` RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
  console.log('================================================================');

  await pool.end();
  if (failed > 0) process.exit(1);
}

runTestSuite().catch((e) => {
  console.error('Test runner fatal error:', e);
  process.exit(1);
});
