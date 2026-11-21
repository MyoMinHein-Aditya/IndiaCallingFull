const { Pool } = require('pg');
const fs = require('fs');

const env = fs.readFileSync('.env.local', 'utf8');
const match = env.match(/DATABASE_URL=([^\r\n]+)/);
const dbUrl = match[1].trim().replace(/^['"]|['"]$/g, '');

const pool = new Pool({ connectionString: dbUrl });

async function check() {
  const res = await pool.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'agents' 
    ORDER BY ordinal_position;
  `);
  console.log('Columns in agents:');
  res.rows.forEach(r => console.log(' -', r.column_name, '(', r.data_type, ')'));
  await pool.end();
}
check().catch(console.error);
