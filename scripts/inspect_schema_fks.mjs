import pg from 'pg';
const { Client } = pg;
const client = new Client({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });
async function run() {
  await client.connect();
  const res = await client.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'call_records' AND table_schema = 'public'
    ORDER BY ordinal_position;
  `);
  console.log('Columns in call_records:');
  console.log(res.rows.map(r => `${r.column_name} (${r.data_type})`).join('\n'));

  const tables = await client.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND (table_name LIKE '%bill%' OR table_name LIKE '%trans%');
  `);
  console.log('\nBilling/Transaction tables:');
  console.log(tables.rows.map(r => r.table_name).join(', '));

  await client.end();
}
run();
