import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });

async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.demo_invoices (
      id VARCHAR(100) PRIMARY KEY,
      organization_id VARCHAR(100) NOT NULL,
      invoice_number VARCHAR(100) NOT NULL,
      billing_period_start TIMESTAMPTZ NOT NULL,
      billing_period_end TIMESTAMPTZ NOT NULL,
      total_calls INTEGER DEFAULT 0,
      billable_minutes INTEGER DEFAULT 0,
      subtotal_inr NUMERIC(12, 2) DEFAULT 0.00,
      tax_rate_percent NUMERIC(5, 2) DEFAULT 18.00,
      cgst_inr NUMERIC(12, 2) DEFAULT 0.00,
      sgst_inr NUMERIC(12, 2) DEFAULT 0.00,
      igst_inr NUMERIC(12, 2) DEFAULT 0.00,
      tax_inr NUMERIC(12, 2) DEFAULT 0.00,
      total_amount_inr NUMERIC(12, 2) DEFAULT 0.00,
      amount_paid_inr NUMERIC(12, 2) DEFAULT 0.00,
      status VARCHAR(50) DEFAULT 'DEMO_ISSUED',
      itemized_charges JSONB DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.demo_payments (
      id VARCHAR(100) PRIMARY KEY,
      organization_id VARCHAR(100) NOT NULL,
      demo_invoice_id VARCHAR(100),
      demo_invoice_number VARCHAR(100),
      amount_inr NUMERIC(12, 2) NOT NULL,
      payment_method VARCHAR(50) DEFAULT 'DEMO_UPI_QR',
      payment_reference VARCHAR(100) NOT NULL,
      status VARCHAR(50) DEFAULT 'DEMO_SIMULATED',
      notes TEXT DEFAULT 'Simulated demo payment transaction',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  console.log('Demo billing tables created successfully!');
  await pool.end();
}

migrate().catch(err => {
  console.error(err);
  process.exit(1);
});
