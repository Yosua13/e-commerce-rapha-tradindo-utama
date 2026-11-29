import type { IncomingMessage, ServerResponse } from 'node:http';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/backend/app';

let cachedAppPromise: Promise<FastifyInstance> | null = null;

/**
 * Reuses singleton Fastify Modular Monolith instance across warm Vercel serverless invocations
 * and unified Vite single-command dev/preview requests.
 */
export async function getUnifiedFastifyApp(): Promise<FastifyInstance> {
  if (!cachedAppPromise) {
    cachedAppPromise = buildApp({ logger: false }).then(async (instance) => {
      await instance.ready();
      return instance;
    });
  }
  return cachedAppPromise;
}

/**
 * Unified HTTP request handler for Vercel Serverless Function (`/api/*`)
 * and single-command Vite dev/preview middleware.
 */
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const app = await getUnifiedFastifyApp();
  app.server.emit('request', req, res);
}
