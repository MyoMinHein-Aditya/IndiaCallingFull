import pg from 'pg';

const pool = new pg.Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function main() {
  const inv = await pool.query("SELECT * FROM public.invoices WHERE organization_id = 'org_1794513153100_wni8a2'");
  console.log('Invoices for NexuxStudio:', inv.rows);
  await pool.end();
}

main();
