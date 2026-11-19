const fs = require('fs');
const path = require('path');

function getFiles(dir, files = []) {
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const full = path.join(dir, item);
    if (fs.statSync(full).isDirectory()) {
      getFiles(full, files);
    } else if (item === 'route.ts' || item === 'route.js') {
      files.push(full);
    }
  }
  return files;
}

const apiDir = path.join(process.cwd(), 'src', 'app', 'api');
const routes = getFiles(apiDir);

console.log('Total API Route files found:', routes.length);
const endpoints = routes.map(r => {
  const rel = path.relative(apiDir, r).replace(/\\/g, '/').replace(/\/route\.(ts|js)$/, '');
  return '/api/' + rel;
});

endpoints.sort().forEach(e => console.log(e));
