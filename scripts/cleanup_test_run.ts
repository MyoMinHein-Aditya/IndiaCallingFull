import { query } from '../src/lib/db/db';

async function main() {
  await query(`DELETE FROM public.users WHERE email LIKE 'test_org_admin_%@testing.com';`);
  await query(`DELETE FROM public.organizations WHERE name LIKE 'Verification Org %';`);
  console.log('Test artifacts cleaned up.');
  process.exit(0);
}

main().catch(console.error);
