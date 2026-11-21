const fs = require('fs');
const { Pool } = require('pg');

const localPool = new Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

const envContent = fs.readFileSync('.env.production.tmp', 'utf8');
const dbMatch = envContent.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
const prodPool = new Pool({
  connectionString: dbMatch[1],
  ssl: { rejectUnauthorized: false },
});

async function main() {
  const localColsRes = await localPool.query(`
    SELECT table_name, column_name, data_type 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    ORDER BY table_name, column_name;
  `);

  const prodColsRes = await prodPool.query(`
    SELECT table_name, column_name, data_type 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    ORDER BY table_name, column_name;
  `);

  const localMap = new Set(localColsRes.rows.map(r => `${r.table_name}.${r.column_name}`));
  const prodMap = new Set(prodColsRes.rows.map(r => `${r.table_name}.${r.column_name}`));

  const missingInProd = [];
  for (const item of localMap) {
    if (!prodMap.has(item)) {
      missingInProd.push(item);
    }
  }

  console.log(`Columns/Tables in Local but MISSING in Production (${missingInProd.length}):`);
  console.log(missingInProd);

  await localPool.end();
  await prodPool.end();
}

main().catch(console.error);
