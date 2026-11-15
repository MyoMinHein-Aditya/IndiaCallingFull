import pg from 'pg';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

async function main() {
  const client = new Client({ connectionString });
  await client.connect();

  try {
    console.log('Adding columns to call_records...');
    await client.query(`
      ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS call_type VARCHAR(50) DEFAULT 'OUTBOUND';
      ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS summary TEXT;
      ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS provider_metadata JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS sync_status VARCHAR(50) DEFAULT 'PENDING';
    `);

    console.log('Updating qualification_status check constraint...');
    try {
      await client.query(`
        ALTER TABLE public.call_records DROP CONSTRAINT IF EXISTS call_records_qualification_status_check;
        ALTER TABLE public.call_records ADD CONSTRAINT call_records_qualification_status_check
          CHECK (qualification_status IN (
            'HOT', 'WARM', 'COLD', 'NOT_INTERESTED',
            'CALLBACK_REQUESTED', 'CALLBACK_REQUIRED',
            'APPOINTMENT_REQUESTED', 'UNQUALIFIED',
            'INVALID_LEAD', 'QUALIFICATION_INCOMPLETE',
            'NEEDS_REVIEW', 'UNKNOWN'
          ));
      `);
      console.log('Constraint updated successfully.');
    } catch (e) {
      console.warn('Constraint note:', e.message);
    }

    const res = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'call_records' AND column_name IN ('call_type', 'summary', 'provider_metadata', 'sync_status')
    `);
    console.log('Verified columns:', res.rows);
  } finally {
    await client.end();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
