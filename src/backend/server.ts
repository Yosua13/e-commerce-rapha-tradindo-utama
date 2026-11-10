import { buildApp } from './app';

const PORT = Number(process.env.API_PORT || process.env.PORT || 4001);
const HOST = process.env.API_HOST || '0.0.0.0';

async function startServer() {
  const app = await buildApp({ logger: true });
  try {
    await app.listen({ port: PORT, host: HOST });
    const mem = process.memoryUsage();
    console.log(
      `[Fastify Modular Monolith] Worker listening on http://${HOST}:${PORT} (RAM RSS: ${(mem.rss / 1024 / 1024).toFixed(1)} MB)`
    );
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

startServer();

