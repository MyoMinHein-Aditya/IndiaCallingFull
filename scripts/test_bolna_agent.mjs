import { bolnaService } from '../src/lib/services/bolnaService.ts';

async function testBolna() {
  const agentId = '86a14025-32dd-45e7-9aa5-7f4fd55d362f';
  console.log(`Checking GET https://api.bolna.ai/v2/agent/${agentId}`);
  const res = await fetch(`https://api.bolna.ai/v2/agent/${agentId}`, {
    headers: { Authorization: `Bearer ${bolnaService.apiKey}` }
  });
  console.log('Status:', res.status, res.statusText);
  const text = await res.text();
  console.log('Body:', text.slice(0, 300));
}

testBolna().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
