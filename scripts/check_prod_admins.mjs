import fs from 'node:fs';
import pg from 'pg';
const { Pool } = pg;

async function check() {
  const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = env.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });
  const res = await pool.query('SELECT id, email, full_name, is_super_admin FROM public.users WHERE is_super_admin = true');
  console.log('Super Admins in Prod:', res.rows);
  await pool.end();
}
check();
