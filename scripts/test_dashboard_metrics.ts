import { getDashboardMetrics } from '../src/lib/services/dashboardService';

async function main() {
  try {
    const res = await getDashboardMetrics('org_1794513153100_wni8a2', '30d', true);
    console.log('NexuxStudio Dashboard Metrics:');
    console.log(JSON.stringify(res.metrics, null, 2));

    const resEdu = await getDashboardMetrics('org_edutech_mwnim9e6', '30d', true);
    console.log('\nEduTech Dashboard Metrics:');
    console.log(JSON.stringify(resEdu.metrics, null, 2));
  } catch (err) {
    console.error('Error:', err);
  } finally {
    process.exit(0);
  }
}

main();
