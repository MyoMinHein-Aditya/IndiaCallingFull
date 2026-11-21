import pg from 'pg';

const pool = new pg.Pool({
  connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2',
});

async function main() {
  const users = await pool.query(`
    SELECT id, email, full_name, is_super_admin, created_at 
    FROM public.users
    WHERE email NOT IN ('kalpataru05aug@gmail.com', 'superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com')
    ORDER BY created_at ASC;
  `);

  console.log(`Other users in database (${users.rowCount}):`);
  for (const u of users.rows) {
    console.log(`- ${u.id}: ${u.email} (${u.full_name}) created: ${u.created_at.toISOString()}`);
  }

  await pool.end();
}

main().catch(console.error);
