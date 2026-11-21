const fs = require('fs');
const { Pool } = require('pg');

async function main() {
  const localPool = new Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });
  const vercelEnv = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = vercelEnv.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const prodPool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });

  console.log('--- LOCAL USERS ---');
  try {
    const localUsers = await localPool.query('SELECT id, email, password_hash, full_name, is_super_admin FROM users;');
    console.table(localUsers.rows.map(u => ({ email: u.email, hash: u.password_hash.substring(0, 15) + '...' })));
  } catch (e) {
    console.log('Local DB error:', e.message);
  }

  console.log('--- PROD USERS ---');
  const prodUsers = await prodPool.query('SELECT id, email, password_hash, full_name, is_super_admin FROM users;');
  console.table(prodUsers.rows.map(u => ({ email: u.email, hash: u.password_hash.substring(0, 15) + '...' })));

  await localPool.end();
  await prodPool.end();
}

main().catch(console.error);
