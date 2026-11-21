import { platformOverviewService } from '../src/lib/super-admin/services/platformOverviewService.ts';

async function main() {
  const metrics = await platformOverviewService.getOverviewMetrics();
  console.log('Real Overview Metrics:', JSON.stringify(metrics, null, 2));
  process.exit(0);
}

main().catch(console.error);
