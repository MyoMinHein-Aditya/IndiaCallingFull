const jwt = require('jsonwebtoken');

const SESSION_SECRET = 'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

const payload = {
  userId: '714894af-14b0-4529-a74d-cdb697c600a7',
  organizationId: 'org_1794739746905_ap82io',
  role: 'ORGANIZATION_OWNER',
};

const token = jwt.sign(payload, SESSION_SECRET, { expiresIn: '7d' });

const PROD_URL = 'https://indiacallingv2.vercel.app';

const endpoints = [
  '/api/health',
  '/api/auth/me',
  '/api/dashboard',
  '/api/agents',
  '/api/campaigns',
  '/api/calls',
  '/api/billing',
  '/api/knowledge',
  '/api/leads',
  '/api/ai-manager',
  '/api/settings',
];

async function testEndpoint(path) {
  const start = Date.now();
  try {
    const res = await fetch(`${PROD_URL}${path}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Cookie': `ic_session=${token}`,
      },
    });
    const duration = Date.now() - start;
    const status = res.status;
    const rawText = await res.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
    console.log(`[${status}] ${path} (${duration}ms)`);
    if (status >= 400 || (typeof data === 'object' && data.success === false)) {
      console.log('   Error response:', typeof data === 'string' ? data.substring(0, 300) : JSON.stringify(data).substring(0, 300));
    } else {
      console.log('   Keys:', typeof data === 'object' ? Object.keys(data) : 'text');
      if (path === '/api/dashboard') {
        console.log('   Dashboard data:', JSON.stringify(data).substring(0, 300));
      }
    }
  } catch (err) {
    console.log(`[ERR] ${path}:`, err.message);
  }
}

async function run() {
  for (const ep of endpoints) {
    await testEndpoint(ep);
  }
}

run();
