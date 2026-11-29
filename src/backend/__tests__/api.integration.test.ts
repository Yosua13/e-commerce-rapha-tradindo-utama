import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../app';
import { DatabaseRepository } from '../db/repository';
import { RedisCacheEngine } from '../cache/redisCache';
import { getUnifiedFastifyApp } from '../../../api/index';

test('Fastify Modular Monolith HTTP API End-to-End Integration Suite (/api/v1/*)', async () => {
  const repo = new DatabaseRepository();
  const cache = new RedisCacheEngine(500);
  const app = await buildApp({ repo, cache, logger: false });

  try {
    // 1. Health & Memory Telemetry Endpoint
    const healthRes = await app.inject({
      method: 'GET',
      url: '/api/v1/health',
    });
    assert.equal(healthRes.statusCode, 200);
    const healthJson = healthRes.json();
    assert.equal(healthJson.status, 'ok');
    assert.equal(healthJson.pgBouncerPool.maxPhysicalConnections, 15);

    // 2. GET /api/v1/categories (MISS then HIT)
    const catRes1 = await app.inject({ method: 'GET', url: '/api/v1/categories' });
    assert.equal(catRes1.statusCode, 200);
    assert.equal(catRes1.headers['x-cache'], 'MISS');

    const catRes2 = await app.inject({ method: 'GET', url: '/api/v1/categories' });
    assert.equal(catRes2.statusCode, 200);
    assert.equal(catRes2.headers['x-cache'], 'HIT');

    // 3. GET /api/v1/products & GET /api/v1/products/:slug
    const prodListRes = await app.inject({
      method: 'GET',
      url: '/api/v1/products?search=Valve&page=1&limit=5',
    });
    assert.equal(prodListRes.statusCode, 200);
    const prodList = prodListRes.json();
    assert.ok(prodList.items.length > 0);

    const sampleSlug = prodList.items[0].slug;
    const slugRes1 = await app.inject({
      method: 'GET',
      url: `/api/v1/products/${sampleSlug}`,
    });
    assert.equal(slugRes1.statusCode, 200);
    assert.equal(slugRes1.headers['x-cache'], 'MISS');

    const slugRes2 = await app.inject({
      method: 'GET',
      url: `/api/v1/products/${sampleSlug}`,
    });
    assert.equal(slugRes2.statusCode, 200);
    assert.equal(slugRes2.headers['x-cache'], 'HIT');

    // 4. Guest Cart in Redis -> Register -> Checkout Auth Gate -> Order & Invoice
    const guestSession = 'guest-e2e-99';
    const pricedProd = repo.getAllProducts().find((p) => p.is_price_visible && p.price < 1_000_000)!;

    const putCartRes = await app.inject({
      method: 'PUT',
      url: '/api/v1/cart',
      headers: { 'x-session-id': guestSession },
      payload: { productId: pricedProd.id, quantity: 2 },
    });
    assert.equal(putCartRes.statusCode, 200);
    assert.equal(putCartRes.json().storageLayer, 'REDIS_GUEST');

    // Unauthenticated Guest attempting checkout receives 401 Checkout Auth Gate
    const guestCheckoutRes = await app.inject({
      method: 'POST',
      url: '/api/v1/orders/checkout',
      payload: {
        courierId: 'baraka',
        paymentMethod: 'QRIS',
        shippingAddress: {
          recipientName: 'Guest',
          phone: '08111',
          province: 'DKI Jakarta',
          city: 'Jakarta Utara',
          district: 'Tanjung Priok',
          streetAddress: 'Jl. Test',
          postalCode: '14320',
        },
      },
    });
    assert.equal(guestCheckoutRes.statusCode, 401);

    // Register User & Migrate Redis Cart
    const registerRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        name: 'PT Nusantara Baja',
        email: 'procurement@nusantarabaja.co.id',
        phone: '081277778888',
        companyName: 'PT Nusantara Baja',
        guestSessionId: guestSession,
      },
    });
    assert.equal(registerRes.statusCode, 201);
    const registeredUser = registerRes.json().user;
    assert.equal(registerRes.json().guestCartMigrated, true);

    // Admin upgrades user to BUSINESS_CUSTOMER via PATCH /api/v1/admin/users/:id/role
    const upgradeRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/users/${registeredUser.id}/role`,
      headers: { 'x-actor-role': 'ADMIN' },
      payload: { role: 'BUSINESS_CUSTOMER' },
    });
    assert.equal(upgradeRes.statusCode, 200);
    assert.equal(upgradeRes.json().user.role, 'BUSINESS_CUSTOMER');

    // Checkout as authenticated BUSINESS_CUSTOMER
    const checkoutRes = await app.inject({
      method: 'POST',
      url: '/api/v1/orders/checkout',
      headers: { 'x-user-id': registeredUser.id },
      payload: {
        courierId: 'baraka',
        paymentMethod: 'QRIS',
        shippingAddress: {
          recipientName: 'PT Nusantara Baja',
          companyName: 'PT Nusantara Baja',
          phone: '081277778888',
          province: 'DKI Jakarta',
          city: 'Jakarta Utara',
          district: 'Tanjung Priok',
          streetAddress: 'Jl. Industri Raya No. 88',
          postalCode: '14320',
        },
      },
    });
    assert.equal(checkoutRes.statusCode, 201);
    const createdOrder = checkoutRes.json();
    assert.equal(createdOrder.isImmutableAddress, true);

    // Attempt to cancel order returns 403 Forbidden (No Cancellation Policy)
    const cancelRes = await app.inject({
      method: 'POST',
      url: `/api/v1/orders/${createdOrder.id}/cancel`,
    });
    assert.equal(cancelRes.statusCode, 403);

    // Digital Payment & Webhook
    const payRes = await app.inject({
      method: 'POST',
      url: '/api/v1/payments/create-digital',
      payload: { orderId: createdOrder.id, paymentMethod: 'QRIS' },
    });
    assert.equal(payRes.statusCode, 200);

    const webhookRes = await app.inject({
      method: 'POST',
      url: '/api/v1/payments/webhook',
      payload: { orderId: createdOrder.id, status: 'SUCCESS' },
    });
    assert.equal(webhookRes.statusCode, 200);
    assert.equal(webhookRes.json().order.paymentStatus, 'PAID');

    // Download Official Invoice
    const invoiceRes = await app.inject({
      method: 'GET',
      url: `/api/v1/orders/${createdOrder.id}/invoice`,
    });
    assert.equal(invoiceRes.statusCode, 200);
    assert.equal(invoiceRes.json().buyer.companyName, 'PT Nusantara Baja');

    // Shipping endpoints
    const shippingLocRes = await app.inject({
      method: 'GET',
      url: '/api/v1/shipping/locations',
    });
    assert.equal(shippingLocRes.statusCode, 200);

    const shippingCalcRes = await app.inject({
      method: 'POST',
      url: '/api/v1/shipping/calculate',
      payload: { province: 'DKI Jakarta', city: 'Jakarta Utara', weightKg: 45 },
    });
    assert.equal(shippingCalcRes.statusCode, 200);
    assert.ok(shippingCalcRes.json().quotes.length > 0);
  } finally {
    await app.close();
  }
});

test('Unified Single-Command & Vercel Serverless Handler (api/index.ts) serves /api/v1/* endpoints', async () => {
  const unifiedApp = await getUnifiedFastifyApp();
  const res = await unifiedApp.inject({
    method: 'GET',
    url: '/api/v1/health',
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().status, 'ok');
});


