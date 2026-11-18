import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';

const envLocal = fs.readFileSync('.env.local', 'utf8');
const apiKeyMatch = envLocal.match(/BOLNA_API_KEY=([^\r\n]+)/);
const apiKey = apiKeyMatch ? apiKeyMatch[1].trim() : '';

const baseUrl = 'https://api.bolna.ai';

async function check() {
  const ids = ['f1af5cac-ce78-4146-a93c-5c556eaf395f', 'f74434c8-00ab-4072-8dde-d0b2513a68ca', '92102d78-8c78-4020-8593-e498c4dc06b8'];
  for (const id of ids) {
    console.log(`\n--- Fetching Execution ${id} ---`);
    const res = await fetch(`${baseUrl}/executions/${id}`, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    console.log(`Status:`, res.status);
    if (res.ok) {
      const data = await res.json();
      console.log('Execution keys:', Object.keys(data));
      console.log('Status:', data.status);
      console.log('Telephony:', JSON.stringify(data.telephony_data));
      console.log('Transcript:', data.transcript || data.messages);
      console.log('Summary:', data.summary);
      console.log('Extracted:', data.extracted_data);
      console.log('Cost / Time:', data.cost, data.conversation_time);
      console.log('Recording URL:', data.recording_url || data.telephony_data?.recording_url);
    } else {
      console.log('Error:', await res.text());
    }
  }
}

check().catch(console.error);
