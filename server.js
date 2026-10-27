import http from 'http';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'text/javascript; charset=UTF-8',
  '.mjs': 'text/javascript; charset=UTF-8',
  '.ts': 'text/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.sql': 'text/plain; charset=UTF-8',
  '.md': 'text/markdown; charset=UTF-8',
};

const server = http.createServer((req, res) => {
  // Add CORS headers so API / assets can be loaded anywhere
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let requestUrl = req.url || '/';
  const parsedUrl = new URL(requestUrl, `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  if (pathname === '/' || pathname === '') {
    pathname = '/index.html';
  }

  const distDir = path.join(__dirname, 'dist');
  const hasDist = fs.existsSync(distDir);

  const resolvedDist = path.resolve(distDir, '.' + pathname);
  const resolvedRoot = path.resolve(__dirname, '.' + pathname);

  let filePath;
  if (hasDist && fs.existsSync(resolvedDist) && fs.statSync(resolvedDist).isFile()) {
    filePath = resolvedDist;
  } else if (fs.existsSync(resolvedRoot) && fs.statSync(resolvedRoot).isFile()) {
    filePath = resolvedRoot;
  } else {
    // SPA fallback
    if (hasDist && fs.existsSync(path.join(distDir, 'index.html'))) {
      filePath = path.join(distDir, 'index.html');
    } else {
      filePath = path.join(__dirname, 'index.html');
    }
  }

  // Security check: prevent directory traversal
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (readErr, content) => {
    if (readErr) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(`500 Server Error: ${readErr.message}`);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  });
});

server.listen(PORT, HOST, () => {
  const networkInterfaces = os.networkInterfaces();
  const addresses = [];

  for (const name of Object.keys(networkInterfaces)) {
    for (const net of networkInterfaces[name] || []) {
      if (net.family === 'IPv4') {
        addresses.push({
          name,
          address: net.address,
        });
      }
    }
  }

  console.log('\n======================================================');
  console.log('🚀 FlowPilot AI Web Server is RUNNING & ACCESSIBLE');
  console.log('======================================================');
  console.log(`Port: ${PORT} | Host: ${HOST} (Bound to 0.0.0.0 for anywhere access)\n`);
  console.log('Access URLs:');
  console.log(`  ➜ Local:      http://localhost:${PORT}/`);
  addresses.forEach((item) => {
    if (item.address !== '127.0.0.1') {
      console.log(`  ➜ Network:    http://${item.address}:${PORT}/  (${item.name})`);
    }
  });
  console.log(`  ➜ Direct IP:  http://130.210.21.47:${PORT}/`);
  console.log('======================================================\n');
});
