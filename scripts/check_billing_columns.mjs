import pg from 'pg';
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function check() {
  const res = await pool.query(`
    SELECT column_name FROM information_schema.columns 
    WHERE table_name = 'billing_pricing_configs';
  `);
  console.log('Pricing config columns:', res.rows.map(r => r.column_name));

  const rows = await pool.query(`SELECT * FROM public.billing_pricing_configs LIMIT 5;`);
  console.log('Pricing rows:', rows.rows);

  await pool.end();
}

check().catch(console.error);
