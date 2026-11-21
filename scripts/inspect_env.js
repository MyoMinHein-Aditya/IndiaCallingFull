const fs = require('fs');
if (!fs.existsSync('.env.vercel.tmp')) {
  console.log('No .env.vercel.tmp file found');
  process.exit(1);
}
const env = fs.readFileSync('.env.vercel.tmp', 'utf8');
const lines = env.split('\n');
lines.forEach(l => {
  const m = l.match(/^\s*([A-Za-z_0-9]+)\s*=\s*(.*)$/);
  if (m) {
    const k = m[1];
    const v = m[2].trim().replace(/^["']|["']$/g, '');
    if (k.includes('DATABASE') || k.includes('POSTGRES')) {
      try {
        const u = new URL(v);
        console.log(k, { host: u.hostname, port: u.port, db: u.pathname, user: u.username ? '***' : '', search: u.search });
      } catch (e) {
        console.log(k, 'invalid URL');
      }
    } else if (k.includes('URL') || k.includes('ENDPOINT')) {
      console.log(k, v.substring(0, 35) + '...');
    } else {
      console.log(k, 'set (len=' + v.length + ')');
    }
  }
});
