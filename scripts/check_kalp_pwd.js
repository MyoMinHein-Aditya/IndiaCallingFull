const fs = require('fs');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

async function main() {
  const vercelEnv = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = vercelEnv.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const prodPool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });

  const prodUsers = await prodPool.query("SELECT email, password_hash FROM users WHERE email = 'kalpataru05aug@gmail.com';");
  const match = await bcrypt.compare('Dash@1234', prodUsers.rows[0].password_hash);
  console.log('Dash@1234 matches kalpataru in Supabase?', match);

  await prodPool.end();
}

main().catch(console.error);
