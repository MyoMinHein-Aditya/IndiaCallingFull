const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const keyMatch = env.match(/BOLNA_API_KEY=([^\r\n]+)/);
const key = keyMatch[1].trim().replace(/^['"]|['"]$/g, '');

async function testBoth() {
  const sonalId = 'f57bf9d9-84d9-40e9-804c-6319f150b1cc';
  const getRes = await fetch(`https://api.bolna.ai/v2/agent/${sonalId}`, {
    headers: { Authorization: 'Bearer ' + key }
  });
  const sonal = await getRes.json();
  const tasks = JSON.parse(JSON.stringify(sonal.tasks));

  tasks[0].tools_config.api_tools = {
    tools: [
      {
        key: 'transfer_call',
        name: 'transfer_call',
        parameters: {
          type: 'object',
          required: ['call_sid'],
          properties: {
            call_sid: { type: 'string', description: 'unique call id' },
            reason: { type: 'string', description: 'Reason for transfer' }
          }
        },
        description: 'Transfer call when requested.',
        pre_call_message: { hi: 'Transferring call...' }
      }
    ],
    tools_params: {
      transfer_call: {
        url: null,
        nodes: null,
        param: {
          call_sid: '%(call_sid)s',
          call_transfer_number: '+919146922610'
        },
        scope: null,
        method: 'POST',
        headers: {},
        api_token: null,
        pre_call_message: null,
        pre_call_webhook_url: null,
        pre_call_webhook_param: null
      }
    }
  };

  const payload = {
    agent_config: {
      agent_name: sonal.agent_name,
      agent_welcome_message: sonal.agent_welcome_message,
      webhook_url: sonal.webhook_url,
      tasks: tasks
    },
    agent_prompts: sonal.agent_prompts
  };

  const putRes = await fetch(`https://api.bolna.ai/v2/agent/${sonalId}`, {
    method: 'PUT',
    headers: {
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  console.log('PUT status:', putRes.status);
  const putData = await putRes.json();
  console.log('PUT response:', putData);
}
testBoth().catch(console.error);
