import { bolnaService } from '../src/lib/services/bolnaService.ts';

async function main() {
  console.log('Testing create with gpt-4.1-mini...');
  const res1 = await bolnaService.createAgentOnBolna({
    name: 'Test 4.1-mini',
    llmProvider: 'openai',
    llmModel: 'gpt-4.1-mini',
    voiceProvider: 'elevenlabs',
    voiceId: 'swara',
  }, { id: 'org_test' });
  console.log('Result 1:', JSON.stringify(res1, null, 2));

  console.log('\nTesting create with gpt-4o-mini...');
  const res2 = await bolnaService.createAgentOnBolna({
    name: 'Test 4o-mini',
    llmProvider: 'openai',
    llmModel: 'gpt-4o-mini',
    voiceProvider: 'elevenlabs',
    voiceId: 'swara',
  }, { id: 'org_test' });
  console.log('Result 2:', JSON.stringify(res2, null, 2));

  if (res2.bolnaAgentId) {
    console.log('\nCleaning up agent', res2.bolnaAgentId);
    await bolnaService.deleteAgentFromBolna(res2.bolnaAgentId);
  }
}

main().catch(console.error);
