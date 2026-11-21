async function main() {
  const url = 'https://indiacallingv2.vercel.app/api/auth/login';
  
  console.log('Testing login on live production for kalpataru05aug@gmail.com with Dash@1234...');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'kalpataru05aug@gmail.com', password: 'Dash@1234' }),
  });

  const data = await res.json();
  console.log('Status:', res.status);
  console.log('Response:', data);
  console.log('Set-Cookie:', res.headers.get('set-cookie'));
}

main().catch(console.error);
