import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
const keyMatch = env.match(/BOLNA_API_KEY=([^\r\n]+)/);
const key = keyMatch[1].trim().replace(/^['"]|['"]$/g, '');

async function run() {
  console.log('Testing GET https://api.bolna.ai/agent ...');
  const res = await fetch('https://api.bolna.ai/agent', {
    headers: { Authorization: `Bearer ${key}` }
  });
  console.log('GET /agent status:', res.status);
  if (res.ok) {
    const data = await res.json();
    console.log('Response is array?', Array.isArray(data));
    if (Array.isArray(data)) {
      console.log('Count:', data.length);
      data.forEach((a: any) => console.log(' - Agent:', a.id, '|', a.agent_name, '|', a.agent_type));
    } else {
      console.log('Data:', data);
    }
  } else {
    console.log('Failed:', await res.text());
  }

  // Also check Sonal agent on Bolna: 8308a589-4a19-461b-a1e6-e8ba08821b6a
  console.log('\nInspecting Sonal on Bolna: 8308a589-4a19-461b-a1e6-e8ba08821b6a');
  const sonalRes = await fetch('https://api.bolna.ai/v2/agent/8308a589-4a19-461b-a1e6-e8ba08821b6a', {
    headers: { Authorization: `Bearer ${key}` }
  });
  console.log('Sonal GET status:', sonalRes.status);
  if (sonalRes.ok) {
    const sonal = await sonalRes.json();
    console.log('Sonal agent keys:', Object.keys(sonal));
    console.log('Sonal tasks:', JSON.stringify(sonal.tasks, null, 2));
    console.log('Sonal prompts:', JSON.stringify(sonal.agent_prompts, null, 2));
  }
}

run().catch(console.error);
