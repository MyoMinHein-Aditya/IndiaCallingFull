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

console.log('Testing Groq tool-calling with model:', model);

const tools = [
  {
    type: 'function',
    function: {
      name: 'get_agents',
      description: 'List all voice agents in the organization.',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', description: 'Filter by agent status (ACTIVE, DRAFT, etc.)' }
        }
      }
    }
  }
];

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
        { role: 'system', content: 'You are the India Calling AI Manager. Help users manage their voice agents.' },
        { role: 'user', content: 'Show me all voice agents in my account.' }
      ],
      tools: tools,
      tool_choice: 'auto',
      temperature: 0.1,
      max_tokens: 250,
    }),
  });

  const status = res.status;
  const text = await res.text();
  console.log('HTTP Status:', status);
  console.log('Response body:', text);
} catch (err) {
  console.error('Fetch error:', err);
}
