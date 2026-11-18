import fs from 'fs';
import path from 'path';
import pg from 'pg';

let envLocal = '';
if (fs.existsSync('.env.local')) {
  envLocal = fs.readFileSync('.env.local', 'utf8');
} else if (fs.existsSync('.env')) {
  envLocal = fs.readFileSync('.env', 'utf8');
}

const keyMatch = envLocal.match(/BOLNA_API_KEY=(.+)/);
const apiKey = keyMatch ? keyMatch[1].trim() : process.env.BOLNA_API_KEY;
const baseUrl = 'https://api.bolna.ai';

console.log('API Key present:', Boolean(apiKey));

async function main() {
  if (!apiKey) {
    console.error('No Bolna API Key found');
    return;
  }

  // Check /user/me
  const userRes = await fetch(`${baseUrl}/user/me`, {
    headers: { 'Authorization': 'Bearer ' + apiKey }
  });
  console.log('User status:', userRes.status);
  if (userRes.ok) {
    const user = await userRes.json();
    console.log('User:', JSON.stringify(user));
  }

  // Check database for agents and executions
  const client = new pg.Client({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });
  await client.connect();

  const agentsRes = await client.query(`
    SELECT id, name, bolna_agent_id, updated_at 
    FROM public.agents 
    ORDER BY updated_at DESC
  `);
  console.log('\n--- Agents in DB ---');
  for (const a of agentsRes.rows) {
    console.log(`Agent: ${a.name} (id: ${a.id}), bolna_agent_id: ${a.bolna_agent_id}`);
    if (a.bolna_agent_id) {
      // Fetch agent from Bolna
      const remoteRes = await fetch(`${baseUrl}/v2/agent/${a.bolna_agent_id}`, {
        headers: { 'Authorization': 'Bearer ' + apiKey }
      });
      console.log(`  Remote fetch status for ${a.bolna_agent_id}:`, remoteRes.status);
      if (remoteRes.ok) {
        const remoteAgent = await remoteRes.json();
        console.log('  Remote agent webhook_url:', remoteAgent.webhook_url);
        const task1 = remoteAgent.tasks?.[0] || remoteAgent.agent_config?.tasks?.[0];
        if (task1) {
          console.log('  Task 1 llm_agent config:', JSON.stringify(task1.tools_config?.llm_agent?.llm_config, null, 2));
          console.log('  Task 1 llm_agent provider:', task1.tools_config?.llm_agent?.provider || task1.tools_config?.llm_agent?.llm_config?.provider);
          console.log('  Task 1 llm_agent model:', task1.tools_config?.llm_agent?.model || task1.tools_config?.llm_agent?.llm_config?.model);
        }
      }
    }
  }

  // Check recent call records
  const callsRes = await client.query(`
    SELECT id, bolna_execution_id, status, duration_seconds, recipient_phone, created_at, provider_metadata
    FROM public.call_records
    ORDER BY created_at DESC LIMIT 5
  `);
  console.log('\n--- Recent Calls in DB ---');
  for (const c of callsRes.rows) {
    console.log(`Call: id=${c.id}, execId=${c.bolna_execution_id}, status=${c.status}`);
    if (c.bolna_execution_id) {
      const execRes = await fetch(`${baseUrl}/executions/${c.bolna_execution_id}`, {
        headers: { 'Authorization': 'Bearer ' + apiKey }
      });
      console.log(`  Execution fetch for ${c.bolna_execution_id}: status=${execRes.status}`);
      if (execRes.ok) {
        const execData = await execRes.json();
        console.log('  Execution data status:', execData.status);
        console.log('  Execution telephony_data:', JSON.stringify(execData.telephony_data));
        console.log('  Execution error / termination:', execData.termination_reason, execData.error_message);
        if (execData.messages) {
          console.log('  Messages:', execData.messages.length);
        }
      }
    }
  }

  await client.end();
}

main();
