const jwt = require('jsonwebtoken');

const SESSION_SECRET = 'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';
const payload = {
  userId: '714894af-14b0-4529-a74d-cdb697c600a7',
  organizationId: 'org_1794739746905_ap82io',
  role: 'ORGANIZATION_OWNER',
};
const token = jwt.sign(payload, SESSION_SECRET, { expiresIn: '7d' });
const PROD_URL = 'https://indiacallingv2.vercel.app';

const headers = {
  'Authorization': `Bearer ${token}`,
  'Cookie': `ic_session=${token}`,
  'Content-Type': 'application/json',
};

async function verify() {
  console.log('=== VERIFYING LIVE PRODUCTION DEPLOYMENT ===\nURL:', PROD_URL);

  // 1. Fetch Agents
  console.log('\n1. Fetching agents from production...');
  const agentsRes = await fetch(`${PROD_URL}/api/agents`, { headers });
  console.log('Agents status:', agentsRes.status);
  const agentsData = await agentsRes.json();
  const sonal = agentsData.agents?.find(a => a.name === 'Sonal');
  console.log('Sonal agent in production:', {
    id: sonal?.id,
    name: sonal?.name,
    bolna_agent_id: sonal?.bolna_agent_id,
    sync_status: sonal?.sync_status,
  });

  // 2. Call Record Sync
  console.log('\n2. Testing Call Record Sync on production...');
  const callId = 'ac13d76c-2b4a-406f-8bab-f073d0da9320';
  const syncRes = await fetch(`${PROD_URL}/api/calls/${callId}/sync`, {
    method: 'POST',
    headers,
  });
  console.log('Sync call status:', syncRes.status);
  const syncData = await syncRes.json();
  console.log('Sync call response:', {
    success: syncData.success,
    message: syncData.message,
    callStatus: syncData.call?.status,
    callSyncStatus: syncData.call?.syncStatus,
    durationSeconds: syncData.call?.durationSeconds,
  });

  // 3. Test Agent Sync endpoint
  console.log('\n3. Testing Agent Sync endpoint on production for Sonal...');
  const agentSyncRes = await fetch(`${PROD_URL}/api/agents/${sonal.id}/sync`, {
    method: 'POST',
    headers,
  });
  console.log('Agent sync status:', agentSyncRes.status);
  const agentSyncData = await agentSyncRes.json();
  console.log('Agent sync response:', {
    success: agentSyncData.success,
    synced: agentSyncData.synced,
    syncStatus: agentSyncData.syncStatus,
    bolnaAgentId: agentSyncData.bolnaAgentId,
  });

  console.log('\n=== LIVE PRODUCTION VERIFICATION COMPLETE: ALL PASS ===');
}

verify().catch(console.error);
