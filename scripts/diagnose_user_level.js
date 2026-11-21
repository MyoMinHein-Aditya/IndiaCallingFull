const jwt = require('jsonwebtoken');

const PROD_URL = 'https://indiacallingv2.vercel.app';
const SESSION_SECRET = 'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

async function testUserLevel() {
  console.log('Testing User Level on:', PROD_URL);

  // 1. Check user login with dummy/invalid
  console.log('\n--- 1. Testing login endpoint ---');
  const loginRes = await fetch(`${PROD_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test@example.com', password: 'wrong' }),
  });
  console.log('Login test status:', loginRes.status, await loginRes.text());

  // 2. Generate a regular user token (e.g. EduTech or generic user)
  // Let's test what /api/auth/me returns for EduTech Administrator
  console.log('\n--- 2. Testing user token for EduTech ---');
  const eduToken = jwt.sign(
    {
      userId: 'dd6c3f51-d3e2-4f72-8025-1994f349f505',
      organizationId: 'org_edutech_mwnim9e6',
      role: 'ORGANIZATION_OWNER',
    },
    SESSION_SECRET,
    { expiresIn: '7d' }
  );

  const meRes = await fetch(`${PROD_URL}/api/auth/me`, {
    headers: {
      'Authorization': `Bearer ${eduToken}`,
      'Cookie': `ic_session=${eduToken}`,
    },
  });
  console.log('EduTech /api/auth/me status:', meRes.status, await meRes.text());

  // 3. Test NexuxStudio user token
  console.log('\n--- 3. Testing NexuxStudio Kalpataru Dash as User vs SuperAdmin ---');
  const userToken = jwt.sign(
    {
      userId: '81e47d37-27a5-45d9-8dcb-9b49a132f471',
      organizationId: 'org_1794513153100_wni8a2',
      role: 'ORGANIZATION_OWNER',
    },
    SESSION_SECRET,
    { expiresIn: '7d' }
  );

  const meRes2 = await fetch(`${PROD_URL}/api/auth/me`, {
    headers: {
      'Authorization': `Bearer ${userToken}`,
      'Cookie': `ic_session=${userToken}`,
    },
  });
  console.log('Kalpataru as user /api/auth/me status:', meRes2.status, await meRes2.text());

  // 4. Test accessing /dashboard HTML page with userToken
  console.log('\n--- 4. Accessing /dashboard page with cookie ---');
  const dashRes = await fetch(`${PROD_URL}/dashboard`, {
    headers: {
      'Cookie': `ic_session=${userToken}`,
    },
    redirect: 'manual',
  });
  console.log('/dashboard status:', dashRes.status, 'Location:', dashRes.headers.get('location'));

  // 5. Accessing with super admin token
  const superToken = jwt.sign(
    {
      userId: '81e47d37-27a5-45d9-8dcb-9b49a132f471',
      role: 'SUPER_ADMIN',
      isSuperAdmin: true,
    },
    SESSION_SECRET,
    { expiresIn: '7d' }
  );

  console.log('\n--- 5. Accessing /dashboard page with superToken ---');
  const dashSuperRes = await fetch(`${PROD_URL}/dashboard`, {
    headers: {
      'Cookie': `ic_session=${superToken}`,
    },
    redirect: 'manual',
  });
  console.log('SuperToken /dashboard status:', dashSuperRes.status, 'Location:', dashSuperRes.headers.get('location'));

  // 6. Test registration
  console.log('\n--- 6. Testing registration endpoint ---');
  const regRes = await fetch(`${PROD_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Test User Level',
      email: `testuser_${Date.now()}@example.com`,
      password: 'Password123!',
      organizationName: 'Test Org Level',
    }),
  });
  console.log('Register status:', regRes.status, await regRes.text());
}

testUserLevel().catch(console.error);
