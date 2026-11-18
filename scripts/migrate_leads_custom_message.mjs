import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function migrate() {
  console.log('Running migration: Add custom_message to public.leads...');
  await pool.query(`
    ALTER TABLE public.leads 
    ADD COLUMN IF NOT EXISTS custom_message TEXT;
  `);
  console.log('Migration successful: custom_message column verified on public.leads');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
