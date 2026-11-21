async function main() {
  const url = 'https://indiacallingv2.vercel.app';
  
  // 1. Login
  const loginRes = await fetch(`${url}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'kalpataru05aug@gmail.com', password: 'Dash@1234' }),
  });
  const cookie = loginRes.headers.get('set-cookie')?.split(';')[0];
  console.log('Login cookie:', cookie);

  // 2. /api/auth/me
  const meRes = await fetch(`${url}/api/auth/me`, {
    headers: { Cookie: cookie },
  });
  console.log('/api/auth/me status:', meRes.status, await meRes.text());

  // 3. /dashboard
  const dashRes = await fetch(`${url}/dashboard`, {
    headers: { Cookie: cookie },
    redirect: 'manual',
  });
  console.log('/dashboard status:', dashRes.status, 'location:', dashRes.headers.get('location'));

  // 4. /super-admin
  const saRes = await fetch(`${url}/super-admin`, {
    headers: { Cookie: cookie },
    redirect: 'manual',
  });
  console.log('/super-admin status:', saRes.status, 'location:', saRes.headers.get('location'));
}

main().catch(console.error);
