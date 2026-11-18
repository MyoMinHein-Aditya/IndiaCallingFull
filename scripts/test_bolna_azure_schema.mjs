import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';

const envLocal = fs.readFileSync('.env.local', 'utf8');
const apiKey = envLocal.match(/BOLNA_API_KEY=([^\r\n]+)/)[1].trim();
const agentId = '8852b783-4c2d-4138-99b4-cffab3285ec4';

async function testAzurePayload(label, llmConfig) {
  console.log(`\n=== Testing: ${label} ===`);
  console.log('llmConfig:', JSON.stringify(llmConfig, null, 2));

  // Get current agent
  const getRes = await fetch(`https://api.bolna.ai/v2/agent/${agentId}`, {
    headers: { 'Authorization': `Bearer ${apiKey}` }
  });
  if (!getRes.ok) {
    console.log('Failed to fetch agent:', getRes.status, await getRes.text());
    return;
  }
  const currentAgent = await getRes.json();

  const payload = {
    agent_config: {
      agent_name: currentAgent.agent_name,
      agent_welcome_message: currentAgent.agent_welcome_message,
      webhook_url: null,
      tasks: [
        {
          task_type: 'conversation',
          toolchain: currentAgent.tasks[0].toolchain,
          task_config: currentAgent.tasks[0].task_config,
          tools_config: {
            ...currentAgent.tasks[0].tools_config,
            llm_agent: {
              agent_type: 'simple_llm_agent',
              agent_flow_type: 'streaming',
              llm_config: llmConfig,
            }
          }
        }
      ]
    },
    agent_prompts: currentAgent.agent_prompts
  };

  const putRes = await fetch(`https://api.bolna.ai/v2/agent/${agentId}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  console.log('PUT Status:', putRes.status);
  const text = await putRes.text();
  console.log('Response:', text.slice(0, 500));
}

async function run() {
  // Test Variant 1: provider = 'azure', model = 'gpt-4.1-mini', family = 'openai'
  await testAzurePayload('Variant 1: provider = azure, model = gpt-4.1-mini', {
    provider: 'azure',
    model: 'gpt-4.1-mini',
    family: 'openai',
    temperature: 0.2,
    max_tokens: 150
  });

  // Test Variant 2: provider = 'azure-openai', model = 'gpt-4.1-mini'
  await testAzurePayload('Variant 2: provider = azure-openai, model = gpt-4.1-mini', {
    provider: 'azure-openai',
    model: 'gpt-4.1-mini',
    family: 'openai',
    temperature: 0.2,
    max_tokens: 150
  });

  // Test Variant 3: LiteLLM format azure/<deployment>
  await testAzurePayload('Variant 3: provider = azure, model = azure/gpt-4.1-mini', {
    provider: 'azure',
    model: 'azure/gpt-4.1-mini',
    family: 'openai',
    temperature: 0.2,
    max_tokens: 150
  });

  // Test Variant 4: provider = 'azure', model with endpoint/deployment
  await testAzurePayload('Variant 4: provider = azure with endpoint and api_key', {
    provider: 'azure',
    model: 'gpt-4.1-mini',
    family: 'openai',
    api_base: 'https://indiacalling-azure.openai.azure.com',
    api_version: '2024-08-01-preview',
    deployment_name: 'gpt-4.1-mini',
    temperature: 0.2,
    max_tokens: 150
  });
}

run().catch(console.error);
