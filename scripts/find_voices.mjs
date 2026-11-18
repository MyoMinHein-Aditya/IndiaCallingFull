import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

async function searchPages() {
  console.log('Searching JSON2Video for Hindi ElevenLabs voices...');
  for (let page = 1; page <= 30; page++) {
    const url = page === 1 ? 'https://json2video.com/ai-voices/languages/hindi/' : `https://json2video.com/ai-voices/languages/hindi/?page=${page}`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.log(`Page ${page} status: ${res.status}`);
        break;
      }
      const html = await res.text();
      // Look for all voice links
      const regex = /\/ai-voices\/elevenlabs\/voices\/([a-zA-Z0-9]+)\/["'][^>]*>([^<]+)<\/a>/g;
      let m;
      let count = 0;
      while ((m = regex.exec(html)) !== null) {
        count++;
        const voiceId = m[1];
        const text = m[2].trim();
        if (/hemang|vivek|zara|tia/i.test(text)) {
          console.log(`MATCH [page ${page}]: "${text}" => ID: ${voiceId}`);
        }
      }

      // Also look for ListItem JSON-LD
      const jsonLdRegex = /"url":"https:\/\/json2video\.com\/ai-voices\/elevenlabs\/voices\/([a-zA-Z0-9]+)\/","name":"([^"]+)"/g;
      while ((m = jsonLdRegex.exec(html)) !== null) {
        const voiceId = m[1];
        const name = m[2];
        if (/hemang|vivek|zara|tia/i.test(name)) {
          console.log(`JSON-LD MATCH [page ${page}]: "${name}" => ID: ${voiceId}`);
        }
      }
    } catch (e) {
      console.log(`Error on page ${page}:`, e.message);
    }
  }
}

searchPages().catch(console.error);
