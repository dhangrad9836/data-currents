import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PATHS } from '../lib/config.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

console.log('[dev] Building the site first…');
execFileSync(process.execPath, ['scripts/build.mjs'], { stdio: 'inherit' });

const port = Number(process.env.PORT || 3000);
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const safe = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(PATHS.dist, safe);
    if (!filePath.startsWith(PATHS.dist)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    let stat;
    try {
      stat = await fs.stat(filePath);
    } catch {
      stat = null;
    }
    if (stat?.isDirectory()) filePath = path.join(filePath, 'index.html');
    if (!stat || stat.isDirectory()) {
      try {
        await fs.access(filePath);
      } catch {
        const notFound = path.join(PATHS.dist, '404.html');
        const body = await fs.readFile(notFound).catch(() => Buffer.from('Not found'));
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(body);
        return;
      }
    }
    const body = await fs.readFile(filePath);
    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(body);
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(`Server error: ${error.message}`);
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`[dev] Data Currents is running at http://localhost:${port}`);
});
