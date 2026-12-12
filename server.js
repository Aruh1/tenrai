import { extname, resolve, sep } from 'node:path';

const ROOT = import.meta.dir;
const PORT = Number(Bun.env.PORT) || 3000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

const server = Bun.serve({
  port: PORT,
  async fetch(request) {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url).pathname);
    } catch (_) {
      return new Response('Bad request', { status: 400 });
    }

    const target = resolve(ROOT, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (target !== ROOT && !target.startsWith(ROOT + sep)) {
      return new Response('Forbidden', { status: 403 });
    }

    const file = Bun.file(target);
    if (!await file.exists()) {
      return new Response('Not found', { status: 404 });
    }

    return new Response(file, {
      headers: {
        'Content-Type': TYPES[extname(target)] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      }
    });
  }
});

console.log(`Tenrai frontend siap di http://localhost:${server.port}`);
