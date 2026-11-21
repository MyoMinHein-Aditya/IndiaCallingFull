const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
const dbMatch = env.match(/DATABASE_URL=([^\r\n]+)/);
const dbUrl = dbMatch[1].trim().replace(/^["']|["']$/g, '');

const pool = new Pool({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 15000,
});

async function main() {
  try {
    const res = await pool.query(`
      SELECT table_name, column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
      ORDER BY table_name, ordinal_position;
    `);

    const tableCols = {};
    for (const r of res.rows) {
      if (!tableCols[r.table_name]) tableCols[r.table_name] = [];
      tableCols[r.table_name].push(r.column_name);
    }

    console.log('=== Supabase Existing Tables & Columns ===');
    for (const [t, cols] of Object.entries(tableCols)) {
      console.log(`${t} (${cols.length}): ${cols.join(', ')}`);
    }

    // Check specific columns that failed:
    console.log('\n=== Checking Missing Columns ===');
    console.log('agents has raw_prompt?', tableCols['agents']?.includes('raw_prompt'));
    console.log('call_records has project_id?', tableCols['call_records']?.includes('project_id'));
    console.log('leads has custom_message?', tableCols['leads']?.includes('custom_message'));
    console.log('campaigns has project_id?', tableCols['campaigns']?.includes('project_id'));
    console.log('agents has project_id?', tableCols['agents']?.includes('project_id'));

  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}

main();
