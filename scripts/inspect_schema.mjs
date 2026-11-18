import fs from 'fs';
import path from 'path';
import pg from 'pg';

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function inspect() {
  const tables = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'");
  console.log('Tables:', tables.rows.map(r => r.table_name).join(', '));
  
  const leadCols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name='leads'");
  console.log('Leads columns:', leadCols.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));

  const campCols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name='campaigns'");
  console.log('Campaign columns:', campCols.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));

  const callCols = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name='call_records'");
  console.log('Call records columns:', callCols.rows.map(r => `${r.column_name} (${r.data_type})`).join(', '));

  await pool.end();
}

inspect().catch(err => {
  console.error(err);
  process.exit(1);
});
