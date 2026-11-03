import http from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const hostDir = join(root, 'tests/e2e/host');
const distFile = join(root, 'dist/household-list-intake-card.js');
const port = Number(process.env.PORT || 4173);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
  let filePath;
  if (url.pathname === '/' || url.pathname === '/index.html') {
    filePath = join(hostDir, 'index.html');
  } else if (url.pathname === '/household-list-intake-card.js') {
    filePath = distFile;
  } else {
    filePath = join(hostDir, url.pathname.slice(1));
  }

  if (!existsSync(filePath)) {
    res.writeHead(404).end('Not found');
    return;
  }

  res.writeHead(200, { 'Content-Type': types[extname(filePath)] || 'application/octet-stream' });
  createReadStream(filePath).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`e2e host on http://127.0.0.1:${port}`);
});
