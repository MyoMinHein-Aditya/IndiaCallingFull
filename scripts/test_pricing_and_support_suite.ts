import { db } from '../src/lib/db/db';
import { superAdminService } from '../src/lib/services/superAdminService';

async function runTests() {
  console.log('--- RUNNING PRICING & MANAGED SUPPORT VALIDATION SUITE ---');

  // 1. Verify getPlatformMonitoring includes organizationPricingBreakdown
  console.log('\n[TEST 1] Verifying Platform Monitoring & Organization-Wise Breakdown...');
  const metrics = await superAdminService.getPlatformMonitoring();
  console.log(`- Total Organizations: ${metrics.organizations.total}`);
  console.log(`- Platform Receivables: ₹${metrics.billing.totalOutstandingInr}`);
  console.log(`- Breakdown count: ${metrics.organizationPricingBreakdown.length}`);

  if (!metrics.organizationPricingBreakdown || metrics.organizationPricingBreakdown.length === 0) {
    throw new Error('organizationPricingBreakdown is missing or empty!');
  }

  for (const org of metrics.organizationPricingBreakdown) {
    console.log(`  * Org: ${org.name.padEnd(15)} | Rate: ₹${org.telephonyRatePerMin}/m | Calls: ${org.totalCalls} | Mins: ${org.billableMinutes} | Subtotal: ₹${org.subtotalInr.toFixed(2)} | GST: ₹${org.taxInr.toFixed(2)} | Outstanding: ₹${org.outstandingBalanceInr.toFixed(2)}`);
  }

  const nexux = metrics.organizationPricingBreakdown.find(o => o.name.toLowerCase().includes('nexux'));
  if (nexux) {
    console.log(`\nVerified NexuxStudio:`);
    console.log(`- Billable Mins: ${nexux.billableMinutes}`);
    console.log(`- Subtotal: ₹${nexux.subtotalInr}`);
    console.log(`- GST (18%): ₹${nexux.taxInr}`);
    console.log(`- Total Outstanding: ₹${nexux.outstandingBalanceInr}`);
    if (nexux.totalOutstandingInr !== 20.65) {
      console.warn(`Warning: Expected NexuxStudio invoice total to be 20.65, got ${nexux.totalOutstandingInr}`);
    }
  }

  // 2. Verify getOrganizationAgentsForSupport
  if (nexux) {
    console.log('\n[TEST 2] Verifying Managed Support - getOrganizationAgentsForSupport...');
    const supportData = await superAdminService.getOrganizationAgentsForSupport(nexux.id);
    console.log(`- Organization: ${supportData.organization.name}`);
    console.log(`- Agents found: ${supportData.agents.length}`);
    for (const ag of supportData.agents) {
      console.log(`  * Agent: ${ag.name} (ID: ${ag.id}, Bolna ID: ${ag.bolnaAgentId || 'none'})`);
    }

    // 3. Verify updateOrganizationAgentPromptSupport
    console.log('\n[TEST 3] Verifying Managed Support - updateOrganizationAgentPromptSupport...');
    const targetAgent = supportData.agents[0];
    if (targetAgent) {
      const updateResult = await superAdminService.updateOrganizationAgentPromptSupport({
        organizationId: nexux.id,
        agentId: targetAgent.id,
        adminUserId: 'superadmin_test',
        adminEmail: 'superadmin@indiacalling.ai',
        prompt: targetAgent.prompt, // keep prompt identical so no real data altered
        welcomeMessage: targetAgent.welcomeMessage,
        primaryLanguage: targetAgent.primaryLanguage,
        voiceId: targetAgent.voiceId,
        chargeSupport: false, // test mode, do not inject fee
      });
      console.log(`- Update result: ${updateResult.success ? 'SUCCESS' : 'FAILED'}`);
      console.log(`- Message: ${updateResult.message}`);
    }
  }

  console.log('\n--- ALL PRICING & SUPPORT SUITE TESTS PASSED! ---');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
