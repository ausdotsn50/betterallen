// Foreground static server for dist/ used by Playwright's webServer.
// Serves 404.html with a 404 status for unknown paths (mirrors the
// Cloudflare `not_found_handling: "404-page"` behaviour in wrangler.jsonc).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'dist'
);
const port = Number(process.env.PORT ?? 4321);
const host = process.env.HOST ?? '127.0.0.1';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

async function serveFile(res, file, status) {
  const body = await readFile(file);
  res.writeHead(status, {
    'content-type': types[path.extname(file)] ?? 'application/octet-stream',
  });
  res.end(body);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    const candidate = path.join(root, pathname);
    if (!candidate.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    const info = await stat(candidate).catch(() => null);
    if (info?.isFile()) {
      await serveFile(res, candidate, 200);
      return;
    }
    if (info?.isDirectory()) {
      const index = path.join(candidate, 'index.html');
      if (await stat(index).catch(() => null)) {
        await serveFile(res, index, 200);
        return;
      }
    }
    await serveFile(res, path.join(root, '404.html'), 404);
  } catch {
    res.writeHead(500).end('Internal Server Error');
  }
});

server.listen(port, host, () => {
  console.log(`Serving dist at http://${host}:${port}`);
});
