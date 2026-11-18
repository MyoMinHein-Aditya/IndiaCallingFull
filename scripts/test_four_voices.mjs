import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
const keyMatch = env.match(/BOLNA_API_KEY=([^\r\n]+)/);
const apiKey = keyMatch ? keyMatch[1].trim() : '';

const voices = [
  { name: 'Zara', desc: 'Soft, Professional and Gentle', id: 'OtEfb2LVzIE45wdYe54M', gender: 'female' },
  { name: 'Tia Mirza', desc: 'Crisp and Commanding', id: 'OUBnvvuqEKdDWtapoJFn', gender: 'female' },
  { name: 'Hemang', desc: 'Real Conversational Tone', id: 'alWugLlPyj1LlYQixkjj', gender: 'male' },
  { name: 'Vivek', desc: 'Real and Natural', id: 'LyvXbKHwQHraFuT7Rz7K', gender: 'male' }
];

async function testVoiceOnBolna(v) {
  console.log(`Testing ${v.name} (${v.id})...`);
  const getRes = await fetch('https://api.bolna.ai/v2/agent/8852b783-4c2d-4138-99b4-cffab3285ec4', {
    headers: { 'Authorization': `Bearer ${apiKey}` }
  });
  const agent = await getRes.json();
  const payload = {
    agent_config: {
      agent_name: agent.agent_name,
      agent_welcome_message: agent.agent_welcome_message,
      webhook_url: null,
      tasks: agent.tasks
    },
    agent_prompts: agent.agent_prompts
  };

  payload.agent_config.tasks[0].tools_config.synthesizer = {
    provider: 'elevenlabs',
    stream: true,
    audio_format: 'wav',
    buffer_size: 100,
    provider_config: {
      voice: v.name,
      voice_id: v.id,
      model: 'eleven_multilingual_v2'
    }
  };

  const putRes = await fetch('https://api.bolna.ai/v2/agent/8852b783-4c2d-4138-99b4-cffab3285ec4', {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const resJson = await putRes.json();
  console.log(`Status for ${v.name}:`, putRes.status, resJson);

  if (putRes.status === 200) {
    // Read back to verify
    const verifyRes = await fetch('https://api.bolna.ai/v2/agent/8852b783-4c2d-4138-99b4-cffab3285ec4', {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    const updated = await verifyRes.json();
    const synth = updated.tasks[0]?.tools_config?.synthesizer?.provider_config;
    console.log(`Verified on Bolna Cloud: voice="${synth.voice}", voice_id="${synth.voice_id}", model="${synth.model}"\n`);
  }
}

async function run() {
  for (const v of voices) {
    await testVoiceOnBolna(v);
  }
}

run().catch(console.error);
