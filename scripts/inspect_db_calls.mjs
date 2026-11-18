import pg from 'pg';
const pool = new pg.Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

async function main() {
  const tables = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE '%call%';");
  console.log('Call tables:', tables.rows.map(r => r.table_name));
  for (const t of tables.rows) {
    const cols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position;", [t.table_name]);
    console.log(`\nTable ${t.table_name}:`);
    console.log(cols.rows.map(c => `  ${c.column_name} (${c.data_type})`).join('\n'));
  }

  // Also check if there's a transcripts table or similar
  const transcriptTables = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND (table_name LIKE '%transcript%' OR table_name LIKE '%recording%' OR table_name LIKE '%lead%');");
  console.log('\nOther relevant tables:', transcriptTables.rows.map(r => r.table_name));
  for (const t of transcriptTables.rows) {
    const cols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position;", [t.table_name]);
    console.log(`\nTable ${t.table_name}:`);
    console.log(cols.rows.map(c => `  ${c.column_name} (${c.data_type})`).join('\n'));
  }

  // Let's see some actual rows from call_records
  const sampleCalls = await pool.query("SELECT * FROM public.call_records ORDER BY created_at DESC LIMIT 3;");
  console.log('\nSample call_records:');
  console.log(JSON.stringify(sampleCalls.rows, null, 2));

  await pool.end();
}

main().catch(console.error);
