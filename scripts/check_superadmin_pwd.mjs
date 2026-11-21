import fs from 'node:fs';
import pg from 'pg';
import bcrypt from 'bcryptjs';
const { Pool } = pg;

async function check() {
  const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = env.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });
  const res = await pool.query('SELECT email, password_hash FROM public.users WHERE email = $1', ['superadmin@indiacalling.ai']);
  if (res.rowCount > 0) {
    const pw = 'SuperAdmin@2026';
    const match = await bcrypt.compare(pw, res.rows[0].password_hash);
    console.log(`Testing "${pw}":`, match);
    const pw2 = 'Admin@1234';
    const match2 = await bcrypt.compare(pw2, res.rows[0].password_hash);
    console.log(`Testing "${pw2}":`, match2);
    const pw3 = 'IndiaCalling@2026';
    const match3 = await bcrypt.compare(pw3, res.rows[0].password_hash);
    console.log(`Testing "${pw3}":`, match3);
  }
  await pool.end();
}
check();
