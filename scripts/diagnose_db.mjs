import pg from 'pg';
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
env.split(/\r?\n/).forEach(line => {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) {
    process.env[match[1].trim()] = match[2].trim().replace(/^["']|["']$/g, '');
  }
});

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function checkIndexes() {
  const res = await pool.query(`
    SELECT tablename, indexname, indexdef 
    FROM pg_indexes 
    WHERE schemaname = 'public' AND tablename IN ('call_records', 'agents', 'campaigns', 'leads')
    ORDER BY tablename, indexname;
  `);
  console.log(`Found ${res.rows.length} indexes:`);
  for (const r of res.rows) {
    console.log(`  [${r.tablename}] ${r.indexname}: ${r.indexdef}`);
  }
  await pool.end();
}

checkIndexes().catch(console.error);
