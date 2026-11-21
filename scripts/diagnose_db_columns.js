const fs = require('fs');
const { Pool } = require('pg');

async function check() {
  const vercelEnv = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = vercelEnv.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({
    connectionString: dbMatch[1],
    ssl: { rejectUnauthorized: false },
  });

  console.log('Querying users columns on Vercel DATABASE_URL...');
  const res = await pool.query(`
    SELECT column_name, data_type, column_default, is_nullable
    FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'users';
  `);
  console.log('Users columns on Vercel DB:');
  console.table(res.rows);

  const users = await pool.query(`
    SELECT id, email, full_name, is_super_admin
    FROM public.users;
  `);
  console.log('Users:');
  console.table(users.rows);

  await pool.end();
}

check().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
