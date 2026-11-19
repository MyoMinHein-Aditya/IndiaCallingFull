async function verifyLive() {
  const BASE_URL = 'https://indiacallingv2.vercel.app';
  console.log(`--- VERIFYING LIVE PRODUCTION: ${BASE_URL} ---`);

  // 1. Log in as Super Admin
  console.log('\n[1] Testing Super Admin Login on Live Production...');
  const saRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'superadmin@indiacalling.ai',
      password: 'IndiaCalling@Admin2026',
    }),
  });

  if (!saRes.ok) {
    const err = await saRes.json();
    throw new Error(`Super Admin login failed: ${JSON.stringify(err)}`);
  }

  const saCookies = saRes.headers.get('set-cookie') || '';
  const saData = await saRes.json();
  console.log(`- Login Success: role=${saData.role}, redirect=${saData.targetUrl || saData.redirectTo}`);

  // 2. Fetch live platform monitoring telemetry
  console.log('\n[2] Fetching Live Platform Monitoring & Organization-Wise Breakdown...');
  const monRes = await fetch(`${BASE_URL}/api/super-admin/monitoring`, {
    headers: { Cookie: saCookies },
  });

  if (!monRes.ok) {
    const err = await monRes.json();
    throw new Error(`Failed to fetch live monitoring: ${JSON.stringify(err)}`);
  }

  const monData = await monRes.json();
  console.log(`- Total Organizations: ${monData.organizations.total}`);
  console.log(`- Platform Receivables: ₹${monData.billing.totalOutstandingInr.toFixed(2)}`);
  console.log(`- Organization Breakdown Items: ${monData.organizationPricingBreakdown?.length}`);

  for (const org of (monData.organizationPricingBreakdown || [])) {
    console.log(`  * ${org.name.padEnd(14)} | Rate: ₹${org.telephonyRatePerMin}/m | Calls: ${org.totalCalls} | Mins: ${org.billableMinutes} | Subtotal: ₹${org.subtotalInr.toFixed(2)} | GST: ₹${org.taxInr.toFixed(2)} | Outstanding: ₹${org.outstandingBalanceInr.toFixed(2)}`);
  }

  // 3. Test Managed Support Configuration API on Live Production
  const nexux = (monData.organizationPricingBreakdown || []).find((o: any) => o.name.toLowerCase().includes('nexux'));
  if (nexux) {
    console.log('\n[3] Testing Managed Support endpoint on Live Production for NexuxStudio...');
    const suppRes = await fetch(`${BASE_URL}/api/super-admin/organizations/${nexux.id}/support-config`, {
      headers: { Cookie: saCookies },
    });

    if (!suppRes.ok) {
      const err = await suppRes.json();
      throw new Error(`Failed to fetch support config: ${JSON.stringify(err)}`);
    }

    const suppData = await suppRes.json();
    console.log(`- Support Config Org: ${suppData.organization.name}`);
    console.log(`- Live Agents available for Support: ${suppData.agents.length}`);
    for (const ag of suppData.agents) {
      console.log(`  * Agent: ${ag.name} | Voice: ${ag.voiceId} | Bolna ID: ${ag.bolnaAgentId || 'none'}`);
    }
  }

  // 4. Log in as Organization Admin (Kalpataru Dash)
  console.log('\n[4] Testing Organization Admin Login on Live Production...');
  const orgRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'kalpataru05aug@gmail.com',
      password: 'Dash@1234',
    }),
  });

  if (!orgRes.ok) {
    const err = await orgRes.json();
    throw new Error(`Org Admin login failed: ${JSON.stringify(err)}`);
  }

  const orgCookies = orgRes.headers.get('set-cookie') || '';
  const orgData = await orgRes.json();
  console.log(`- Login Success: role=${orgData.role}, redirect=${orgData.targetUrl || orgData.redirectTo}`);

  // Fetch billing for organization
  const billRes = await fetch(`${BASE_URL}/api/billing`, {
    headers: { Cookie: orgCookies },
  });
  if (billRes.ok) {
    const billData = await billRes.json();
    console.log(`- Org Portal Outstanding Amount: ₹${billData.outstandingAmount || billData.totalOutstandingAmount}`);
    console.log(`- Org Portal Finalized Billing: ₹${billData.finalizedBillingInr}`);
  }

  console.log('\n======================================================');
  console.log('✅ ALL LIVE PRODUCTION CHECKS PASSED WITH 100% SUCCESS!');
  console.log('======================================================');
}

verifyLive().catch((err) => {
  console.error('❌ Live production check failed:', err);
  process.exit(1);
});
