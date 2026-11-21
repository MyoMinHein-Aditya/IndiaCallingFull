const fs = require('fs');

const env = fs.readFileSync('.env.local', 'utf8');
const keyMatch = env.match(/GROQ_AI_MANAGER_API_KEY=([^\r\n]+)/) || env.match(/GROQ_API_KEY=([^\r\n]+)/);
const modelMatch = env.match(/GROQ_AI_MANAGER_MODEL=([^\r\n]+)/) || env.match(/GROQ_MODEL=([^\r\n]+)/);
const urlMatch = env.match(/GROQ_AI_MANAGER_BASE_URL=([^\r\n]+)/) || env.match(/GROQ_BASE_URL=([^\r\n]+)/);

const apiKey = keyMatch ? keyMatch[1].trim() : '';
const model = modelMatch ? modelMatch[1].trim() : 'openai/gpt-oss-20b';
const baseUrl = urlMatch ? urlMatch[1].trim() : 'https://api.groq.com/openai/v1';

async function main() {
  console.log('Testing Groq JSON mode with model:', model);
  const chatRes = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: 'You are a JSON assistant. Output valid JSON with key "message".' },
        { role: 'user', content: 'Hello' }
      ],
      response_format: { type: 'json_object' },
      max_tokens: 500,
    }),
  });
  const chatData = await chatRes.json();
  console.log('Chat completion response:', JSON.stringify(chatData, null, 2));
}

main().catch(console.error);
