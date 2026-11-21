const fs = require('fs');
const { Pool } = require('pg');

const envContent = fs.readFileSync('.env.production.tmp', 'utf8');
const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
if (!dbMatch) {
  console.error('DATABASE_URL not found');
  process.exit(1);
}

const pool = new Pool({
  connectionString: dbMatch[1],
  ssl: { rejectUnauthorized: false },
});

const migrations = [
  // 1. Users table
  `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;`,

  // 2. Organizations table
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS suspended_by VARCHAR(100);`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS resumed_at TIMESTAMPTZ;`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS resumed_by VARCHAR(100);`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivated_by VARCHAR(100);`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deactivation_reason TEXT;`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);`,
  `ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deletion_reason TEXT;`,

  // 3. Demo Invoices table
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS amount_paid_inr NUMERIC(12, 2) DEFAULT 0.00;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS billing_period_start TIMESTAMPTZ;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS billing_period_end TIMESTAMPTZ;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS period_start TIMESTAMPTZ;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS period_end TIMESTAMPTZ;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS total_calls INT DEFAULT 0;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS call_count INT DEFAULT 0;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS subtotal_inr NUMERIC(12, 2) DEFAULT 0.00;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS taxable_amount_inr NUMERIC(12, 2) DEFAULT 0.00;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS tax_inr NUMERIC(12, 2) DEFAULT 0.00;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS tax_amount_inr NUMERIC(12, 2) DEFAULT 0.00;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS cgst_inr NUMERIC(12, 2) DEFAULT 0.00;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS sgst_inr NUMERIC(12, 2) DEFAULT 0.00;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS igst_inr NUMERIC(12, 2) DEFAULT 0.00;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS itemized_charges JSONB DEFAULT '[]'::jsonb;`,
  `ALTER TABLE public.demo_invoices ADD COLUMN IF NOT EXISTS itemized_breakdown JSONB DEFAULT '[]'::jsonb;`,

  // 4. Demo Payments table
  `ALTER TABLE public.demo_payments ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT timezone('utc', now());`,
  `ALTER TABLE public.demo_payments ADD COLUMN IF NOT EXISTS demo_invoice_number VARCHAR(100);`,
  `ALTER TABLE public.demo_payments ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'COMPLETED';`,

  // 5. Call Records table
  `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS processing_duration_seconds INT DEFAULT 0;`,
  `ALTER TABLE public.call_records ADD COLUMN IF NOT EXISTS provider_response_received_at TIMESTAMPTZ;`,

  // 6. Appointments table
  `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS appointment_type VARCHAR(100);`,
  `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS booking_source VARCHAR(100);`,
  `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS notes TEXT;`,
  `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS sales_rep_id VARCHAR(100);`,
  `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS sales_rep_name VARCHAR(255);`,

  // 7. Agent Versions table
  `ALTER TABLE public.agent_versions ADD COLUMN IF NOT EXISTS created_by VARCHAR(100);`,

  // 8. Projects table
  `ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS main_agent_id VARCHAR(100);`,
  `ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;`,
  `ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'ACTIVE';`,

  // 9. Platform admins table
  `CREATE TABLE IF NOT EXISTS public.platform_admins (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_id VARCHAR(100) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role VARCHAR(50) DEFAULT 'SUPER_ADMIN',
    created_at TIMESTAMPTZ DEFAULT NOW()
  );`,

  // 10. Platform settings table
  `CREATE TABLE IF NOT EXISTS public.platform_settings (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_by VARCHAR(100)
  );`,

  // 11. Super Admin audit logs
  `CREATE TABLE IF NOT EXISTS public.super_admin_audit_logs (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    actor_user_id VARCHAR(100) NOT NULL,
    action VARCHAR(100) NOT NULL,
    target_organization_id VARCHAR(100),
    reason TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
  );`,
  `CREATE INDEX IF NOT EXISTS idx_super_admin_audit_created ON public.super_admin_audit_logs(created_at DESC);`,

  // 12. Organization invitations table
  `CREATE TABLE IF NOT EXISTS public.organization_invitations (
    id VARCHAR(100) PRIMARY KEY DEFAULT gen_random_uuid()::text,
    organization_id VARCHAR(100) NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    role VARCHAR(50) NOT NULL DEFAULT 'MEMBER',
    token VARCHAR(100) NOT NULL UNIQUE,
    created_by VARCHAR(100) REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ
  );`
];

async function main() {
  console.log('Running migrations on Production Supabase DB...');
  let successCount = 0;
  for (const sql of migrations) {
    try {
      await pool.query(sql);
      successCount++;
    } catch (err) {
      console.error('Error executing:\n', sql, '\nError:', err.message);
    }
  }
  console.log(`Finished: ${successCount}/${migrations.length} migration statements executed successfully.`);
  await pool.end();
}

main().catch(console.error);
