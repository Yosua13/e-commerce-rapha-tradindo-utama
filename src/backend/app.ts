import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import { redisCache, RedisCacheEngine } from './cache/redisCache';
import { dbRepo, DatabaseRepository } from './db/repository';
import { PGBOUNCER_POOL_CONFIG } from './db/schema';
import { CatalogService } from './modules/catalog/catalog.service';
import { AuthService } from './modules/auth/auth.service';
import { OrdersService } from './modules/orders/orders.service';
import { PaymentsService } from './modules/payments/payments.service';
import { ShippingService } from './modules/shipping/shipping.service';
import { AdminService } from './modules/admin/admin.service';
import { PaymentMethod, Product, UserRole } from '../types';

export interface BuildAppOptions {
  repo?: DatabaseRepository;
  cache?: RedisCacheEngine;
  logger?: boolean;
}

/**
 * Builds the Fastify Modular Monolith application (~70 MB RAM per worker).
 * Integrates all 6 E-Commerce Modules + Redis Cache-Aside + Rate Limiter + Idempotency Lock.
 */
export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const repo = options.repo || dbRepo;
  const cache = options.cache || redisCache;

  const catalog = new CatalogService(repo, cache);
  const auth = new AuthService(repo, cache);
  const orders = new OrdersService(repo, cache);
  const payments = new PaymentsService(repo, cache, orders);
  const shipping = new ShippingService(repo, cache);
  const admin = new AdminService(repo, cache, orders);

  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 1024 * 1024, // 1 MB max payload to keep memory footprint tiny
  });

  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  await app.register(cookie, {
    secret: process.env.COOKIE_SECRET || 'rapha-tradindo-utama-secret-key-2026',
  });

  // Global Redis Rate Limiter Hook (Anti-Scraping & Bot Protection)
  app.addHook('onRequest', async (request, reply) => {
    const ip = request.ip || '127.0.0.1';
    const check = cache.checkRateLimit(ip, 300);
    reply.header('X-RateLimit-Remaining', String(check.remaining));
    if (!check.allowed) {
      return reply.code(429).send({
        error: 'Too Many Requests',
        message: `Rate limit terlampaui. Silakan coba kembali dalam ${check.retryAfterSeconds} detik.`,
      });
    }
  });

  // Health & Memory Telemetry Endpoint
  app.get('/api/v1/health', async () => {
    const mem = process.memoryUsage();
    return {
      status: 'ok',
      architecture: 'Fastify Modular Monolith + Redis 7 Cache-Aside + PgBouncer + PostgreSQL 16',
      nodeVersion: process.version,
      memoryMB: {
        rss: Number((mem.rss / 1024 / 1024).toFixed(2)),
        heapUsed: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
        heapTotal: Number((mem.heapTotal / 1024 / 1024).toFixed(2)),
      },
      redisStats: cache.getStats(),
      pgBouncerPool: PGBOUNCER_POOL_CONFIG,
      dbPhysicalQueriesExecuted: repo.getDbQueryCount(),
    };
  });

  /* ============================================================================
   * MODULE 1: CATALOG & PRODUCT DETAIL (Redis Cache-Aside)
   * ========================================================================== */
  app.get('/api/v1/categories', async (_request, reply) => {
    const res = await catalog.getCategoriesTree();
    reply.header('X-Cache', res.cacheHit ? 'HIT' : 'MISS');
    reply.header('X-Cache-Latency-Ms', String(res.latencyMs));
    return {
      data: res.data,
      meta: { cacheHit: res.cacheHit, latencyMs: res.latencyMs },
    };
  });

  app.get('/api/v1/products', async (request, reply) => {
    const q = (request.query || {}) as Record<string, string>;
    const res = await catalog.listProducts({
      searchQuery: q.search || q.q || '',
      selectedCategoryId: q.category || 'cat-all',
      inStockOnly: q.inStockOnly === 'true',
      priceFilter: (q.priceFilter as 'ALL' | 'PRICE_ONLY' | 'CALL_FOR_PRICE') || 'ALL',
      minRatingFilter: q.minRating ? Number(q.minRating) : 0,
      sortBy: (q.sortBy as 'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING') || 'POPULAR',
      page: q.page ? Number(q.page) : 1,
      limit: q.limit ? Number(q.limit) : 24,
    });
    reply.header('X-Cache', res.cacheHit ? 'HIT' : 'MISS');
    reply.header('X-Cache-Latency-Ms', String(res.latencyMs));
    return {
      ...res.data,
      meta: { cacheHit: res.cacheHit, latencyMs: res.latencyMs },
    };
  });

  app.get('/api/v1/products/:slug', async (request, reply) => {
    const { slug } = request.params as { slug: string };
    const res = await catalog.getProductBySlug(slug);
    reply.header('X-Cache', res.cacheHit ? 'HIT' : 'MISS');
    if (!res.data) {
      return reply.code(404).send({ error: 'Produk tidak ditemukan' });
    }
    return {
      ...res.data,
      meta: { cacheHit: res.cacheHit, latencyMs: res.latencyMs },
    };
  });

  /* ============================================================================
   * MODULE 2: AUTHENTICATION & B2B ROLE UPGRADE (Auth & RBAC)
   * ========================================================================== */
  app.post('/api/v1/auth/register', async (request, reply) => {
    try {
      const body = request.body as {
        name: string;
        email: string;
        phone: string;
        companyName?: string;
        password?: string;
        guestSessionId?: string;
      };
      const session = auth.register(body, request.ip);
      reply.setCookie('rtu_token', session.token, {
        httpOnly: true,
        path: '/',
        sameSite: 'lax',
      });
      return reply.code(201).send(session);
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/v1/auth/login', async (request, reply) => {
    try {
      const body = request.body as {
        email: string;
        password?: string;
        guestSessionId?: string;
      };
      const session = auth.login(body, request.ip);
      reply.setCookie('rtu_token', session.token, {
        httpOnly: true,
        path: '/',
        sameSite: 'lax',
      });
      return session;
    } catch (err: any) {
      return reply.code(401).send({ error: err.message });
    }
  });

  app.get('/api/v1/auth/me', async (request, reply) => {
    const userId = (request.headers['x-user-id'] as string) || '';
    const res = auth.getSession(userId);
    if (!res.user) {
      return reply.code(401).send({ error: 'Sesi pengguna tidak ditemukan atau belum login' });
    }
    reply.header('X-Cache', res.fromCache ? 'HIT' : 'MISS');
    return res;
  });

  app.patch('/api/v1/admin/users/:id/role', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const actorRole = ((request.headers['x-actor-role'] as string) || 'ADMIN') as UserRole;
      const body = request.body as { role: UserRole };
      const res = auth.upgradeUserRole(actorRole, id, body.role);
      return res;
    } catch (err: any) {
      const status = err.message.includes('Akses ditolak') ? 403 : 400;
      return reply.code(status).send({ error: err.message });
    }
  });

  /* ============================================================================
   * MODULE 3: REDIS GUEST CART, CHECKOUT AUTH GATE & AUTO INVOICE
   * ========================================================================== */
  app.get('/api/v1/cart', async (request) => {
    const userId = request.headers['x-user-id'] as string | undefined;
    const guestSessionId = (request.headers['x-session-id'] as string) || 'guest-default';
    return orders.getCart({ userId, guestSessionId });
  });

  app.put('/api/v1/cart', async (request, reply) => {
    try {
      const userId = request.headers['x-user-id'] as string | undefined;
      const guestSessionId = (request.headers['x-session-id'] as string) || 'guest-default';
      const body = request.body as {
        productId: string;
        quantity: number;
        bundleId?: string;
      };
      return orders.upsertCartItem(
        { userId, guestSessionId },
        body.productId,
        body.quantity,
        body.bundleId
      );
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.delete('/api/v1/cart', async (request) => {
    const userId = request.headers['x-user-id'] as string | undefined;
    const guestSessionId = (request.headers['x-session-id'] as string) || 'guest-default';
    const q = (request.query || {}) as { productId?: string; bundleId?: string };
    return orders.removeCartItem({ userId, guestSessionId }, q.productId, q.bundleId);
  });

  app.post('/api/v1/orders/checkout', async (request, reply) => {
    try {
      const userId =
        (request.headers['x-user-id'] as string | undefined) ||
        (request.body as any)?.userId;
      const body = request.body as any;
      const order = orders.checkout({
        userId,
        shippingAddress: body.shippingAddress,
        courierId: body.courierId,
        paymentMethod: body.paymentMethod,
        items: body.items,
      });
      return reply.code(201).send(order);
    } catch (err: any) {
      const isAuthGate = err.message.includes('Checkout Auth Gate');
      return reply.code(isAuthGate ? 401 : 400).send({ error: err.message });
    }
  });

  app.post('/api/v1/orders/:id/cancel', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      return orders.cancelOrder(id);
    } catch (err: any) {
      return reply.code(403).send({ error: err.message });
    }
  });

  app.get('/api/v1/orders/:id/invoice', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      return orders.generateInvoice(id);
    } catch (err: any) {
      return reply.code(404).send({ error: err.message });
    }
  });

  /* ============================================================================
   * MODULE 4: PAYMENTS (Rule Rp 10 Juta & Redis Idempotency Lock)
   * ========================================================================== */
  app.post('/api/v1/payments/create-digital', async (request, reply) => {
    try {
      const body = request.body as { orderId: string; paymentMethod?: PaymentMethod };
      return payments.createDigitalPayment(body.orderId, body.paymentMethod || 'QRIS');
    } catch (err: any) {
      const status = err.message.includes('Idempotency Lock') ? 409 : 400;
      return reply.code(status).send({ error: err.message });
    }
  });

  app.post('/api/v1/payments/webhook', async (request, reply) => {
    try {
      const body = request.body as {
        orderId: string;
        paymentReference?: string;
        status: 'SUCCESS' | 'FAILED';
      };
      return payments.processWebhook(body);
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  app.post('/api/v1/payments/:orderId/upload-proof', async (request, reply) => {
    try {
      const { orderId } = request.params as { orderId: string };
      const body = request.body as { proofUrl: string };
      return payments.uploadTransferProof(orderId, body.proofUrl);
    } catch (err: any) {
      return reply.code(400).send({ error: err.message });
    }
  });

  /* ============================================================================
   * MODULE 5: SHIPPING & HEAVY CARGO LOGISTICS (Redis Region & Rate Cache)
   * ========================================================================== */
  app.get('/api/v1/shipping/locations', async (_request, reply) => {
    const res = await shipping.getLocations();
    reply.header('X-Cache', res.cacheHit ? 'HIT' : 'MISS');
    return {
      data: res.data,
      meta: { cacheHit: res.cacheHit, latencyMs: res.latencyMs },
    };
  });

  app.post('/api/v1/shipping/calculate', async (request, reply) => {
    const body = request.body as {
      province: string;
      city: string;
      district?: string;
      weightKg: number;
    };
    const res = await shipping.calculateRates(body);
    reply.header('X-Cache', res.cacheHit ? 'HIT' : 'MISS');
    return {
      ...res.data,
      meta: { cacheHit: res.cacheHit, latencyMs: res.latencyMs },
    };
  });

  /* ============================================================================
   * MODULE 6: ADMIN DASHBOARD & AUTO CACHE INVALIDATION
   * ========================================================================== */
  app.post('/api/v1/admin/products', async (request, reply) => {
    try {
      const actorRole = ((request.headers['x-actor-role'] as string) || 'ADMIN') as UserRole;
      const product = request.body as Product;
      const res = admin.upsertProduct(actorRole, product);
      return reply.code(201).send(res);
    } catch (err: any) {
      return reply.code(403).send({ error: err.message });
    }
  });

  app.put('/api/v1/admin/products/:id', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const actorRole = ((request.headers['x-actor-role'] as string) || 'ADMIN') as UserRole;
      const product = { ...(request.body as Product), id };
      return admin.upsertProduct(actorRole, product);
    } catch (err: any) {
      return reply.code(403).send({ error: err.message });
    }
  });

  app.delete('/api/v1/admin/products/:id', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const actorRole = ((request.headers['x-actor-role'] as string) || 'ADMIN') as UserRole;
      return admin.deleteProduct(actorRole, id);
    } catch (err: any) {
      const code = err.message.includes('Akses ditolak') ? 403 : 404;
      return reply.code(code).send({ error: err.message });
    }
  });

  app.post('/api/v1/admin/products/bulk-import', async (request, reply) => {
    try {
      const actorRole = ((request.headers['x-actor-role'] as string) || 'ADMIN') as UserRole;
      const body = request.body as { rows: any[] };
      return admin.bulkImportProducts(actorRole, body.rows || []);
    } catch (err: any) {
      return reply.code(403).send({ error: err.message });
    }
  });

  app.post('/api/v1/admin/orders/:id/verify-payment', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const actorRole = ((request.headers['x-actor-role'] as string) || 'ADMIN') as UserRole;
      const body = (request.body || {}) as { verifiedBy?: string };
      return admin.verifyBankTransfer(actorRole, id, body.verifiedBy);
    } catch (err: any) {
      const code = err.message.includes('Akses ditolak') ? 403 : 400;
      return reply.code(code).send({ error: err.message });
    }
  });

  app.patch('/api/v1/admin/orders/:id/tracking', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const actorRole = ((request.headers['x-actor-role'] as string) || 'ADMIN') as UserRole;
      const body = request.body as { trackingNumber: string };
      return admin.updateCargoTracking(actorRole, id, body.trackingNumber);
    } catch (err: any) {
      const code = err.message.includes('Akses ditolak') ? 403 : 400;
      return reply.code(code).send({ error: err.message });
    }
  });

  return app;
}

