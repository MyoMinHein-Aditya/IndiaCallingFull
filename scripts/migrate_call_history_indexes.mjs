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

async function migrate() {
  console.log('Applying call history indexes...');
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_call_records_org_agent 
    ON public.call_records (organization_id, agent_id);

    CREATE INDEX IF NOT EXISTS idx_call_records_org_status
    ON public.call_records (organization_id, status);

    CREATE INDEX IF NOT EXISTS idx_call_records_org_recipient
    ON public.call_records (organization_id, recipient_phone);
  `);
  console.log('✅ Indexes applied successfully.');
  await pool.end();
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
