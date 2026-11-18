import fs from 'fs';

const envLocal = fs.readFileSync('.env.local', 'utf8');
const apiKey = envLocal.match(/BOLNA_API_KEY=(.+)/)[1].trim();
const baseUrl = 'https://api.bolna.ai';

async function check(endpoint) {
  try {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      headers: { 'Authorization': 'Bearer ' + apiKey }
    });
    console.log(endpoint, res.status);
    if (res.ok) {
      const data = await res.json();
      console.log(' ->', JSON.stringify(data).slice(0, 300));
      return data;
    } else {
      const txt = await res.text();
      console.log(' -> Error:', txt.slice(0, 200));
    }
  } catch (e) {
    console.log(endpoint, 'ERROR:', e.message);
  }
}

async function run() {
  await check('/models');
  await check('/v2/models');
  await check('/v2/agent/models');
  await check('/provider-config');
  await check('/v2/providers');
  
  // Also let's check executions for agent 8852b783-4c2d-4138-99b4-cffab3285ec4
  await check('/v2/agent/8852b783-4c2d-4138-99b4-cffab3285ec4/executions');
  await check('/agent/8852b783-4c2d-4138-99b4-cffab3285ec4/executions');
  await check('/executions?agent_id=8852b783-4c2d-4138-99b4-cffab3285ec4');
}

run();
