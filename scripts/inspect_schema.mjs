import { PGlite } from '@electric-sql/pglite';
import path from 'path';

async function main() {
  const dbDir = path.join(process.cwd(), 'data', 'db');
  const db = new PGlite(dbDir);

  const org = await db.query("SELECT id, name, display_name, slug FROM public.organizations WHERE id = 'org_1795860088334_40ocat'");
  console.log('Alaska Org:', org.rows);

  const users = await db.query("SELECT id, email, full_name FROM public.users");
  console.log('All users in DB:', users.rows);

  await db.close();
}

main().catch(console.error);
