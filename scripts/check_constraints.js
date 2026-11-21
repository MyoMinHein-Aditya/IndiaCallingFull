const fs = require('fs');
const { Pool } = require('pg');

async function main() {
  const vercelEnv = fs.readFileSync('.env.vercel.tmp', 'utf8');
  const dbMatch = vercelEnv.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
  const pool = new Pool({ connectionString: dbMatch[1], ssl: { rejectUnauthorized: false } });

  const c = await pool.query(`
    SELECT conname, pg_get_constraintdef(oid) 
    FROM pg_constraint 
    WHERE conrelid = 'public.audit_logs'::regclass;
  `);
  console.log('audit_logs constraints:', c.rows);

  await pool.end();
}

main().catch(console.error);
