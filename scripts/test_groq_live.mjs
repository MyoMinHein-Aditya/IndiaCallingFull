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

const { groqService } = await import('../src/lib/services/groqService.ts');
const { aiManagerService } = await import('../src/lib/services/aiManagerService.ts');
const { query } = await import('../src/lib/db/db.ts');
const { getAiManagerConfig, validateAiManagerConfig } = await import('../src/lib/config/aiManagerConfig.ts');

async function test() {
  console.log('=== AI MANAGER CONFIGURATION ===');
  const cfg = getAiManagerConfig();
  console.log('Model:', cfg.model);
  console.log('Base URL:', cfg.baseUrl);
  console.log('Masked Key:', cfg.maskedKey);
  console.log('Is Live:', cfg.isLive);

  const val = validateAiManagerConfig();
  console.log('Config Valid:', val.valid);
  if (val.errors.length > 0) {
    console.error('Validation errors:', val.errors);
  }

  const orgRes = await query('SELECT id FROM organizations LIMIT 1');
  const userRes = await query('SELECT id FROM users LIMIT 1');
  const orgId = orgRes.rows[0].id;
  const userId = userRes.rows[0].id;

  console.log('\n=== TEST 1: Natural Language Agent Query (Tool Calling get_agents) ===');
  const result1 = await aiManagerService.processMessage({
    organizationId: orgId,
    userId: userId,
    message: 'What voice agents do I have in my organization? List them for me.',
    userRole: 'ORGANIZATION_ADMIN'
  });

  console.log('Success:', result1.success);
  console.log('Engine:', result1.engine);
  console.log('Model:', result1.model);
  console.log('Fallback Used:', result1.fallbackUsed);
  console.log('Tool Executions:', result1.toolExecutions?.map(t => ({ name: t.name, count: t.result?.count })));
  console.log('AI Manager Reply:\n', result1.reply);

  console.log('\n=== TEST 2: Organization Settings Query ===');
  const result2 = await aiManagerService.processMessage({
    organizationId: orgId,
    userId: userId,
    message: 'What is our wallet balance and telephony calling window?',
    userRole: 'ORGANIZATION_ADMIN'
  });

  console.log('Success:', result2.success);
  console.log('Engine:', result2.engine);
  console.log('Model:', result2.model);
  console.log('Fallback Used:', result2.fallbackUsed);
  console.log('Tool Executions:', result2.toolExecutions?.map(t => t.name));
  console.log('AI Manager Reply:\n', result2.reply);
}

test().then(() => process.exit(0)).catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
