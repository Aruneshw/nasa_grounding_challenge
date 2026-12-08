// Production static server for container/PaaS hosting (Altare, Render, Fly, etc).
// Serves the built bundle in dist/ on 0.0.0.0:$PORT. Unlike scripts/launch.mjs this
// is not a desktop launcher: it does not open a browser, does not require a
// loopback Host header, and does not pick its own port.
import http from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const host = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT) || 8080;

// The bundle is self-contained; build it here if the host skipped the build step.
if (!existsSync(path.join(dist, 'index.html'))) {
  console.log('dist/ missing, building bundle…');
  const build = spawnSync(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], {cwd: root, stdio: 'inherit'});
  if (build.error || build.status !== 0) {
    console.error('Build failed; cannot serve dist/.');
    process.exit(1);
  }
}

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'image/vnd.radiance',
  '.exr': 'image/x-exr',
  '.wasm': 'application/wasm',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.zip': 'application/zip',
};

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data:",
  "media-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': csp,
};

async function resolveTarget(pathname) {
  const rel = pathname === '/' || pathname === '' ? '/index.html' : pathname;
  const target = path.resolve(dist, '.' + rel);
  if (target !== dist && !target.startsWith(dist + path.sep)) return null;
  return target;
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, {...securityHeaders, Allow: 'GET, HEAD'});
    res.end();
    return;
  }
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/healthz' || url.pathname === '/__lunarlab/health') {
      res.writeHead(200, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
      res.end(JSON.stringify({status: 'ok', app: 'lunar-suit-charge-lab'}));
      return;
    }

    let target = await resolveTarget(decodeURIComponent(url.pathname));
    if (!target) {
      res.writeHead(403, securityHeaders);
      res.end('Forbidden');
      return;
    }

    // Directory request: try index.html inside it.
    let info = await stat(target).catch(() => null);
    if (info?.isDirectory()) {
      target = path.join(target, 'index.html');
      info = await stat(target).catch(() => null);
    }
    if (!info?.isFile()) {
      res.writeHead(404, {...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8'});
      res.end('Not found');
      return;
    }

    const ext = path.extname(target).toLowerCase();
    // Vite hashes file names under /assets, so those never change.
    const cacheControl = url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    const headers = {
      ...securityHeaders,
      'Content-Type': mime[ext] ?? 'application/octet-stream',
      'Cache-Control': cacheControl,
      'Content-Length': info.size,
      'Last-Modified': info.mtime.toUTCString(),
    };

    if (req.method === 'HEAD') {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    const body = await readFile(target);
    res.writeHead(200, headers);
    res.end(body);
  } catch (err) {
    if (!res.headersSent) res.writeHead(500, {...securityHeaders, 'Content-Type': 'text/plain; charset=utf-8'});
    res.end('Internal error');
    console.error(err);
  }
});

server.listen(port, host, () => {
  console.log(`Lunar Suit Charge Lab listening on http://${host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections?.();
  });
}
