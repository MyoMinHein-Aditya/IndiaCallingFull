import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Client } = pg;

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

async function migrate() {
  console.log('Connecting to PostgreSQL database:', connectionString.replace(/:[^:@]+@/, ':***@'));
  const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
  const client = new Client({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log('Connected to PostgreSQL successfully.');

    const sqlPath = path.join(process.cwd(), 'src', 'lib', 'db', 'schema.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    console.log('Applying multi-tenant schema from src/lib/db/schema.sql...');
    await client.query(sqlContent);
    console.log('Schema applied successfully.');

    // Query tables
    const res = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);

    console.log('\nVerified Public Tables in indiacalling_v2:');
    res.rows.forEach((r, idx) => {
      console.log(`  ${idx + 1}. ${r.table_name}`);
    });

    console.log('\nDatabase migration completed successfully.');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

migrate();
