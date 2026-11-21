import { query } from '../src/lib/db/db';

async function main() {
  const tablesRes = await query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);
  console.log('--- ALL PUBLIC TABLES ---');
  console.log(tablesRes.rows.map(r => r.table_name).join(', '));

  // Check appointments columns
  const apptCols = await query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'appointments'
    ORDER BY ordinal_position;
  `);
  console.log('\n--- APPOINTMENTS COLUMNS ---');
  console.log(apptCols.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));

  // Check leads columns
  const leadCols = await query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'leads'
    ORDER BY ordinal_position;
  `);
  console.log('\n--- LEADS COLUMNS ---');
  console.log(leadCols.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));

  // Check if salespeople or similar table exists
  const spRes = await query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name LIKE '%sales%';
  `);
  console.log('\n--- SALES TABLES ---');
  console.log(spRes.rows.map(r => r.table_name).join(', '));

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
