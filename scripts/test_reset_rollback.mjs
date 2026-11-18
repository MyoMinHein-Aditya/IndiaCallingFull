import { Pool } from 'pg';
import { db } from '../src/lib/db/db';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function runRollbackTest() {
  console.log('=== TESTING TRANSACTION ROLLBACK ON FAILURE ===');
  const timestamp = Date.now();
  const testOrgId = `rollback_test_org_${timestamp}`;

  await pool.query(
    `INSERT INTO public.organizations (id, name, slug, industry, is_active)
     VALUES ($1, 'Rollback Test Org', $1, 'TECH', true)`,
    [testOrgId]
  );

  // Insert test campaign and test lead
  const campRes = await pool.query(
    `INSERT INTO public.campaigns (organization_id, name, status)
     VALUES ($1, 'Campaign Before Rollback', 'DRAFT') RETURNING id`,
    [testOrgId]
  );
  const campId = campRes.rows[0].id;

  await pool.query(
    `INSERT INTO public.leads (organization_id, campaign_id, full_name, phone_e164)
     VALUES ($1, $2, 'Lead Before Rollback', '+919988776655')`,
    [testOrgId, campId]
  );

  console.log('Seeded test data for rollback test.');

  let errorCaught = false;
  try {
    await db.withTransaction(async (client) => {
      // 1. Delete lead
      await client.query(`DELETE FROM public.leads WHERE organization_id = $1`, [testOrgId]);
      // 2. Deliberately throw an error before commit
      throw new Error('SIMULATED_FAILURE_MID_TRANSACTION');
    });
  } catch (err) {
    if (err.message === 'SIMULATED_FAILURE_MID_TRANSACTION') {
      errorCaught = true;
      console.log('Captured simulated transaction error:', err.message);
    } else {
      throw err;
    }
  }

  if (!errorCaught) throw new Error('Simulated error was not caught!');

  // Verify rollback: lead should still exist in database!
  const leadCheck = await pool.query(
    `SELECT COUNT(*)::int as c FROM public.leads WHERE organization_id = $1`,
    [testOrgId]
  );

  if (leadCheck.rows[0].c !== 1) {
    throw new Error(`Rollback failed! Lead count is ${leadCheck.rows[0].c}, expected 1.`);
  }

  console.log('✓ Verified: Transaction rolled back successfully; lead was restored and preserved.');
  console.log('=== ROLLBACK TEST PASSED 100% ===');

  // Cleanup
  await pool.query(`DELETE FROM public.leads WHERE organization_id = $1`, [testOrgId]);
  await pool.query(`DELETE FROM public.campaigns WHERE organization_id = $1`, [testOrgId]);
  await pool.query(`DELETE FROM public.organizations WHERE id = $1`, [testOrgId]);
  await pool.end();
}

runRollbackTest().catch((err) => {
  console.error('Rollback Test Failed:', err);
  process.exit(1);
});
