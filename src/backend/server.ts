import fs from 'node:fs';
import path from 'node:path';
import { buildApp } from './app';

const PORT = Number(process.env.PORT || process.env.API_PORT || 3000);
const HOST = process.env.API_HOST || '0.0.0.0';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
};

async function startUnifiedServer() {
  const app = await buildApp({ logger: true });
  const distDir = path.resolve(process.cwd(), 'dist');

  // If `dist/` exists, serve static Frontend UI + SPA fallback from the same Fastify process
  if (fs.existsSync(distDir)) {
    app.setNotFoundHandler(async (request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'API endpoint tidak ditemukan' });
      }
      const cleanPath = request.url.split('?')[0].replace(/^\/+/, '');
      const candidate = path.resolve(distDir, cleanPath);

      if (
        cleanPath &&
        candidate.startsWith(distDir) &&
        fs.existsSync(candidate) &&
        fs.statSync(candidate).isFile()
      ) {
        const ext = path.extname(candidate).toLowerCase();
        reply.header('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
        return reply.send(fs.createReadStream(candidate));
      }

      const indexHtml = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        reply.header('Content-Type', 'text/html; charset=utf-8');
        return reply.send(fs.createReadStream(indexHtml));
      }

      return reply.code(404).send({ error: 'Not Found' });
    });
  }

  try {
    await app.listen({ port: PORT, host: HOST });
    const mem = process.memoryUsage();
    console.log(
      `[Unified Full-Stack Server] Frontend + Fastify API listening on http://${HOST}:${PORT} (RAM RSS: ${(mem.rss / 1024 / 1024).toFixed(1)} MB)`
    );
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

startUnifiedServer();
