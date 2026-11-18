import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import fs from 'fs';
import assert from 'node:assert';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) {
    process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
  }
});

const { aiManagerService } = await import('../src/lib/services/aiManagerService.ts');
const { query } = await import('../src/lib/db/db.ts');

async function testNaturalLanguageE2E() {
  console.log('--- Testing Natural Language Agent Creation & Analysis via AI Manager ---');
  const orgRes = await query('SELECT id FROM organizations LIMIT 1');
  const userRes = await query('SELECT id FROM users LIMIT 1');
  const orgId = orgRes.rows[0].id;
  const userId = userRes.rows[0].id;

  // 1. Ask AI Manager to create an agent
  const createPrompt = 'Create a Hindi female outbound calling agent named "Pooja Real Estate" for luxury apartments in Pune.';
  console.log('\nUser Prompt:', createPrompt);
  const res1 = await aiManagerService.processMessage({
    organizationId: orgId,
    userId: userId,
    message: createPrompt,
    userRole: 'ORGANIZATION_ADMIN',
  });

  console.log('Response Engine:', res1.engine);
  console.log('Response Model:', res1.model);
  console.log('Tool Executions:', res1.toolExecutions?.map(t => ({ name: t.name, result: t.result?.name })));
  console.log('AI Manager Reply:\n', res1.reply);

  assert.strictEqual(res1.success, true);
  assert.strictEqual(res1.engine, 'groq');
  assert.strictEqual(res1.model, 'openai/gpt-oss-20b');

  // 2. Ask AI Manager to list agents
  console.log('\nUser Prompt: "What voice agents do I have now?"');
  const res2 = await aiManagerService.processMessage({
    organizationId: orgId,
    userId: userId,
    conversationId: res1.conversationId,
    message: 'What voice agents do I have now?',
    userRole: 'ORGANIZATION_ADMIN',
  });

  console.log('Response Engine:', res2.engine);
  console.log('Response Model:', res2.model);
  console.log('Tool Executions:', res2.toolExecutions?.map(t => ({ name: t.name, count: t.result?.count })));
  console.log('AI Manager Reply:\n', res2.reply);

  assert.strictEqual(res2.success, true);
  assert.strictEqual(res2.engine, 'groq');
  assert.ok(res2.toolExecutions?.some(t => t.name === 'get_agents'));
  console.log('\n>>> All Natural Language End-to-End operations verified successfully! <<<');
}

testNaturalLanguageE2E().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
