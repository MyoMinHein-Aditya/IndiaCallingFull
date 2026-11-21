const fs = require('fs');

const env = fs.readFileSync('.env.local', 'utf8');
const keyMatch = env.match(/BOLNA_API_KEY=([^\r\n]+)/);
const apiKey = keyMatch ? keyMatch[1].trim() : '';

const baseUrl = 'https://api.bolna.ai';
console.log('Testing Bolna on:', baseUrl, 'with key prefix:', apiKey.substring(0, 7));

async function main() {
  try {
    // 1. Check user/me
    const meRes = await fetch(`${baseUrl}/user/me`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });
    console.log('Bolna /user/me status:', meRes.status);
    const meData = await meRes.text();
    console.log('Bolna /user/me:', meData);

    // 2. Check the agent in our database: f57b0530-1e9d-41df-ad96-835a86d971f7
    const agentRes = await fetch(`${baseUrl}/v2/agent/f57b0530-1e9d-41df-ad96-835a86d971f7`, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
    });
    console.log('Bolna agent f57b... status:', agentRes.status);
    const agentData = await agentRes.text();
    console.log('Bolna agent data prefix:', agentData.substring(0, 200));

  } catch (err) {
    console.error('Bolna test error:', err.message);
  }
}

main();
