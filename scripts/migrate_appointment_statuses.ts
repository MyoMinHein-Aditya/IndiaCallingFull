import { db } from '../src/lib/db/db';

async function migrate() {
  try {
    console.log('Updating appointments_status_check constraint...');
    await db.query(`
      ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_status_check;
      ALTER TABLE public.appointments ADD CONSTRAINT appointments_status_check 
      CHECK (status IN ('REQUESTED', 'TENTATIVE', 'PENDING_CONFIRMATION', 'CONFIRMED', 'RESCHEDULED', 'CANCELLED', 'COMPLETED', 'NO_SHOW', 'SCHEDULED'));
    `);
    console.log('Successfully updated appointments_status_check constraint to include TENTATIVE and PENDING_CONFIRMATION');
    process.exit(0);
  } catch (err) {
    console.error('Migration error:', err);
    process.exit(1);
  }
}

migrate();
