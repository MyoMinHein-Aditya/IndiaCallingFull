import { db } from '../src/lib/db/db.ts';

async function checkIndexes() {
  const res = await db.query(`
    SELECT indexname, indexdef 
    FROM pg_indexes 
    WHERE tablename = 'agents'
  `);
  console.log('Indexes on agents:');
  console.table(res.rows);
}

checkIndexes().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
