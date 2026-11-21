const fs = require('fs');
['.env.local', '.env.vercel.tmp'].forEach(f => {
  if (!fs.existsSync(f)) return;
  console.log('--- ' + f + ' ---');
  const env = fs.readFileSync(f, 'utf8');
  env.split('\n').forEach(l => {
    const m = l.match(/^\s*([A-Za-z_0-9]+)\s*=\s*(.*)$/);
    if (m) {
      const k = m[1];
      const v = m[2].trim().replace(/^["']|["']$/g, '');
      const prefix = v.length > 8 ? v.substring(0, 4) + '...' + v.substring(v.length - 4) : v;
      console.log(k + ': len=' + v.length + ' (' + prefix + ')');
    }
  });
});
