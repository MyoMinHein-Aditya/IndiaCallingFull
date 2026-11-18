import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) {
    process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
  }
});

const apiKey = process.env.GROQ_AI_MANAGER_API_KEY || process.env.GROQ_API_KEY;
const baseUrl = process.env.GROQ_AI_MANAGER_BASE_URL || process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
const model = 'openai/gpt-oss-20b';

console.log('Testing Groq direct connection with model:', model);
console.log('Base URL:', baseUrl);
console.log('API Key present:', Boolean(apiKey));

try {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: 'You are an internal application assistant.' },
        { role: 'user', content: 'Respond with: "AI Manager is online and operational."' }
      ],
      temperature: 0.2,
      max_tokens: 50,
    }),
  });

  const status = res.status;
  const text = await res.text();
  console.log('HTTP Status:', status);
  console.log('Response body:', text);
} catch (err) {
  console.error('Fetch error:', err);
}
