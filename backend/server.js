import http from 'node:http';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from './db.js';
import { handleApiRequest } from './routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST_DIR = path.resolve(__dirname, '../frontend/dist');
const PUBLIC_DIR = path.resolve(__dirname, '../public');

function resolveStaticDir() {
  return fsSync.existsSync(FRONTEND_DIST_DIR) ? FRONTEND_DIST_DIR : PUBLIC_DIR;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
};

/**
 * Creates the full-stack HTTP server serving both /api/* endpoints
 * and static frontend assets from frontend/dist (or public/ fallback).
 */
export function createAppServer({ dbPath } = {}) {
  const db = initDatabase(dbPath);

  const server = http.createServer(async (req, res) => {
    try {
      const handled = await handleApiRequest(req, res, db);
      if (handled) return;

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method Not Allowed');
        return;
      }

      const staticDir = resolveStaticDir();
      const url = new URL(req.url, 'http://localhost');
      const rawPath = url.pathname === '/' ? '/index.html' : url.pathname;
      const safePath = path.normalize(rawPath).replace(/^(\.\.[/\\])+/, '');
      const filePath = path.join(staticDir, safePath);

      // Guard against directory traversal outside staticDir
      if (!filePath.startsWith(staticDir)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      const content = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(content);
      }
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      console.error('Server error:', err);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    }
  });

  server.db = db;
  return server;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  const port = Number(process.env.PORT) || 8091;
  const server = createAppServer();
  server.listen(port, () => {
    console.log(`Miaw full-stack server listening on http://localhost:${port}`);
  });
}
