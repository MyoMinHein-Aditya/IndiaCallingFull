import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

async function test() {
  const res = await fetch('https://json2video.com/ai-voices/elevenlabs/voices/alWugLlPyj1LlYQixkjj/');
  const html = await res.text();
  const matches = html.match(/https:\/\/api\.us\.elevenlabs\.io\/v1\/voices\/alWugLlPyj1LlYQixkjj\/previews\/audio\?[^"' >]+/gi) || [];
  console.log('Found matches count:', matches.length);
  for (const url of matches) {
    const check = await fetch(url);
    console.log(check.status, check.headers.get('content-type'), url.slice(0, 120));
    if (check.status === 200) {
      console.log('WORKING URL:', url);
      break;
    }
  }
}
test().catch(console.error);
