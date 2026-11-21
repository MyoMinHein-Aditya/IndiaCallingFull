const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=([^\r\n]+)/);
const rawUrl = dbMatch[1].trim().replace(/^["']|["']$/g, '');

async function test(name, connStr) {
  const p = new Pool({
    connectionString: connStr,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 25000,
  });
  const start = Date.now();
  try {
    const res = await p.query('SELECT 1 as ok;');
    console.log(`[OK] ${name}: connected in ${Date.now() - start}ms`);
  } catch (err) {
    console.log(`[FAIL] ${name} (${Date.now() - start}ms): ${err.message}`);
  } finally {
    await p.end().catch(() => {});
  }
}

async function run() {
  await test('Pooler Transaction (6543)', rawUrl);
}

run();
