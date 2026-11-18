import fs from 'fs';

const envLocal = fs.readFileSync('.env.local', 'utf8');
const apiKey = envLocal.match(/BOLNA_API_KEY=(.+)/)[1].trim();
const baseUrl = 'https://api.bolna.ai';

async function fetchExecution() {
  const execId = '9a107299-c9d7-43ef-815e-ccd6e0325539';
  console.log('Fetching execution', execId);

  // 1. /executions/:id
  const r1 = await fetch(`${baseUrl}/executions/${execId}`, {
    headers: { 'Authorization': 'Bearer ' + apiKey }
  });
  console.log('/executions/:id status:', r1.status);
  if (r1.ok) {
    const data = await r1.json();
    fs.writeFileSync('scripts/actual_bolna_execution.json', JSON.stringify(data, null, 2));
    console.log('Saved scripts/actual_bolna_execution.json');
  }

  // 2. /execution/:id/logs or /executions/:id/logs
  const r2 = await fetch(`${baseUrl}/executions/${execId}/logs`, {
    headers: { 'Authorization': 'Bearer ' + apiKey }
  });
  console.log('/executions/:id/logs status:', r2.status);
  if (r2.ok) {
    const logs = await r2.json();
    fs.writeFileSync('scripts/actual_bolna_execution_logs.json', JSON.stringify(logs, null, 2));
    console.log('Saved scripts/actual_bolna_execution_logs.json');
  }

  // 3. /v2/executions/:id
  const r3 = await fetch(`${baseUrl}/v2/executions/${execId}`, {
    headers: { 'Authorization': 'Bearer ' + apiKey }
  });
  console.log('/v2/executions/:id status:', r3.status);

  // 4. /agent/8852b783-4c2d-4138-99b4-cffab3285ec4/execution/:id
  const r4 = await fetch(`${baseUrl}/agent/8852b783-4c2d-4138-99b4-cffab3285ec4/execution/${execId}`, {
    headers: { 'Authorization': 'Bearer ' + apiKey }
  });
  console.log('/agent/:agentId/execution/:id status:', r4.status);
  if (r4.ok) {
    const data = await r4.json();
    fs.writeFileSync('scripts/actual_agent_execution.json', JSON.stringify(data, null, 2));
  }
}

fetchExecution();
