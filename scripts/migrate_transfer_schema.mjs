import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

async function migrate() {
  await pool.query(`ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_enabled BOOLEAN DEFAULT FALSE;`);
  await pool.query(`ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_destination_type VARCHAR(20) DEFAULT 'PHONE';`);
  await pool.query(`ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_destination VARCHAR(255);`);
  await pool.query(`ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_pre_tool_message TEXT DEFAULT 'Sure, I''ll transfer the call for you. Please wait a moment.';`);
  await pool.query(`ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS transfer_sync_status VARCHAR(30) DEFAULT 'DRAFT';`);
  console.log('Migration completed successfully!');
  await pool.end();
}

migrate().catch(err => {
  console.error(err);
  process.exit(1);
});
