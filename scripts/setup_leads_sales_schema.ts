import { db } from '../src/lib/db/db';

async function main() {
  console.log('--- Setting up database schema for Leads, Salespeople, Handoff & Appointments ---');

  // 1. Create public.salespeople table if not exists
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.salespeople (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id VARCHAR(255) NOT NULL,
      name VARCHAR(255) NOT NULL,
      phone_e164 VARCHAR(50) NOT NULL,
      email VARCHAR(255),
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log('✓ public.salespeople table verified');

  // 2. Create public.salesperson_assignments table for persistent handoff history
  await db.query(`
    CREATE TABLE IF NOT EXISTS public.salesperson_assignments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      organization_id VARCHAR(255) NOT NULL,
      lead_id VARCHAR(255) NOT NULL,
      salesperson_id UUID,
      salesperson_name VARCHAR(255),
      salesperson_phone VARCHAR(50),
      assigned_by VARCHAR(255) NOT NULL,
      status VARCHAR(50) DEFAULT 'ASSIGNED',
      notes TEXT,
      appointment_id VARCHAR(255),
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  console.log('✓ public.salesperson_assignments table verified');

  // 3. Ensure columns exist on public.leads
  const leadCols = [
    { name: 'assigned_salesperson_id', type: 'UUID' },
    { name: 'salesperson_phone', type: 'VARCHAR(50)' },
    { name: 'handoff_status', type: 'VARCHAR(50) DEFAULT \'UNASSIGNED\'' },
    { name: 'handoff_date', type: 'TIMESTAMPTZ' },
    { name: 'handoff_notes', type: 'TEXT' },
    { name: 'score', type: 'INTEGER DEFAULT 0' },
  ];

  for (const col of leadCols) {
    try {
      await db.query(`ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS ${col.name} ${col.type};`);
    } catch (e: any) {
      console.log(`Column ${col.name} note:`, e.message);
    }
  }
  console.log('✓ public.leads columns verified');

  // 4. Ensure columns on public.appointments
  const apptCols = [
    { name: 'appointment_type', type: 'VARCHAR(50) DEFAULT \'GENERAL\'' },
    { name: 'location', type: 'TEXT' },
    { name: 'salesperson_id', type: 'VARCHAR(255)' },
    { name: 'salesperson_name', type: 'VARCHAR(255)' },
    { name: 'salesperson_phone', type: 'VARCHAR(50)' },
    { name: 'campaign_id', type: 'VARCHAR(255)' },
  ];

  for (const col of apptCols) {
    try {
      await db.query(`ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS ${col.name} ${col.type};`);
    } catch (e: any) {
      console.log(`Column ${col.name} note:`, e.message);
    }
  }
  console.log('✓ public.appointments columns verified');

  // 5. Ensure indexes
  await db.query(`
    CREATE INDEX IF NOT EXISTS idx_salespeople_org ON public.salespeople(organization_id);
    CREATE INDEX IF NOT EXISTS idx_salesperson_assignments_lead ON public.salesperson_assignments(lead_id);
    CREATE INDEX IF NOT EXISTS idx_salesperson_assignments_org ON public.salesperson_assignments(organization_id);
    CREATE INDEX IF NOT EXISTS idx_appointments_salesperson ON public.appointments(salesperson_id);
  `);
  console.log('✓ Indexes verified');

  process.exit(0);
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
