const { Pool } = require('pg');

async function main() {
  const localPool = new Pool({ connectionString: 'postgresql://postgres:postgres@localhost:5432/indiacalling_v2' });
  const users = await localPool.query("SELECT * FROM users WHERE email IN ('superadmin@indiacalling.ai', 'indiacalling.ai@gmail.com', 'admin@edutech.io');");
  console.log('Local users to sync:', users.rows);

  const orgs = await localPool.query("SELECT * FROM organizations WHERE id = 'org_edutech_mwnim9e6';");
  console.log('EduTech org:', orgs.rows);

  const mems = await localPool.query("SELECT * FROM organization_members WHERE organization_id = 'org_edutech_mwnim9e6';");
  console.log('EduTech members:', mems.rows);

  await localPool.end();
}

main().catch(console.error);
