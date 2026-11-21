import { platformOrganizationsService } from '../src/lib/super-admin/services/platformOrganizationsService.ts';

async function main() {
  const list = await platformOrganizationsService.getOrganizationsList();
  console.log('Total real organizations in Super Admin:', list.organizations.length);
  console.log(JSON.stringify(list.organizations, null, 2));
  process.exit(0);
}

main().catch(console.error);
