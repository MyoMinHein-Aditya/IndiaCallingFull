import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

async function searchEnglish() {
  for (let page = 1; page <= 30; page++) {
    const url = page === 1 ? 'https://json2video.com/ai-voices/languages/english/' : `https://json2video.com/ai-voices/languages/english/?page=${page}`;
    const res = await fetch(url);
    if (!res.ok) break;
    const html = await res.text();
    const jsonLdRegex = /"url":"https:\/\/json2video\.com\/ai-voices\/elevenlabs\/voices\/([a-zA-Z0-9]+)\/","name":"([^"]+)"/g;
    let m;
    while ((m = jsonLdRegex.exec(html)) !== null) {
      const voiceId = m[1];
      const name = m[2];
      if (/tia mirza/i.test(name)) {
        console.log(`TIA MATCH: "${name}" => ID: ${voiceId}`);
      }
    }
  }
}

searchEnglish().catch(console.error);
