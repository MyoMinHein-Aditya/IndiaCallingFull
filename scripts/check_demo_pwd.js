const fs = require('fs');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function main() {
  const vercelEnv = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = vercelEnv.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const prodPool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });

  const prodUsers = await prodPool.query('SELECT email, password_hash FROM users;');
  const candidates = [
    'demo123', 'Demo123', 'Demo@123', 'Demo1234', 'demo@123', 'Demo@2026', 'demo2026',
    'password123', 'Password123', 'Password@123', '12345678', '123456', 'Admin@123',
    'kalpataru', 'Kalpataru@123', 'Kalpataru@2026', 'Kalpataru@2005', '05aug2005'
  ];

  for (const u of prodUsers.rows) {
    for (const c of candidates) {
      if (await bcrypt.compare(c, u.password_hash)) {
        console.log(`MATCH for ${u.email}: "${c}"`);
        break;
      }
    }
  }

  await prodPool.end();
}

main().catch(console.error);
