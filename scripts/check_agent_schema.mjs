import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });
const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'agents' ORDER BY ordinal_position");
console.log(res.rows.map(r => `${r.column_name}: ${r.data_type}`).join('\n'));
await pool.end();
