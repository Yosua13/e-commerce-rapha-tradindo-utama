import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REDIS_KEYS,
  REDIS_TTL,
  RedisCacheEngine,
} from '../cache/redisCache';

test('REDIS_KEYS and REDIS_TTL match Desain_End_to_End Section 3 matrix', () => {
  assert.equal(REDIS_KEYS.categoriesTree(), 'catalog:categories:tree');
  assert.equal(REDIS_KEYS.productDetail('ball-valve-304'), 'catalog:product:ball-valve-304');
  assert.ok(REDIS_KEYS.productList({ page: 1, search: 'pump' }).startsWith('catalog:list:'));
  assert.equal(REDIS_KEYS.guestCart('sess-123'), 'cart:guest:sess-123');
  assert.equal(REDIS_KEYS.shippingLocations(), 'shipping:loc:all');
  assert.equal(REDIS_KEYS.shippingRate('Surabaya', 14.2), 'shipping:rate:surabaya:15');
  assert.equal(REDIS_KEYS.rateLimit('192.168.1.10'), 'ratelimit:192.168.1.10');
  assert.equal(REDIS_KEYS.paymentLock('ord-9001'), 'lock:payment:ord-9001');

  assert.equal(REDIS_TTL.CATEGORIES_TREE, 86_400); // 24 Jam
  assert.equal(REDIS_TTL.CATALOG_SKU, 21_600); // 6 Jam
  assert.equal(REDIS_TTL.GUEST_CART, 604_800); // 7 Hari
  assert.equal(REDIS_TTL.SHIPPING_CACHE, 604_800); // 7 Hari
  assert.equal(REDIS_TTL.RATE_LIMIT, 60); // 1 Menit
  assert.equal(REDIS_TTL.PAYMENT_IDEMPOTENCY_LOCK, 10); // 10 Detik
});

test('RedisCacheEngine.getOrSet implements Cache-Aside pattern with 0 DB calls on cache hit', async () => {
  const cache = new RedisCacheEngine(100);
  let dbCalls = 0;

  const first = await cache.getOrSet('catalog:product:valve-1', 3600, () => {
    dbCalls++;
    return { sku: 'RTU-VALV-01', price: 1_250_000 };
  });
  assert.equal(first.cacheHit, false);
  assert.equal(dbCalls, 1);

  const second = await cache.getOrSet('catalog:product:valve-1', 3600, () => {
    dbCalls++;
    return { sku: 'RTU-VALV-01', price: 1_250_000 };
  });
  assert.equal(second.cacheHit, true);
  assert.equal(dbCalls, 1); // 0 additional DB queries!
  assert.deepEqual(second.data, { sku: 'RTU-VALV-01', price: 1_250_000 });
});

test('RedisCacheEngine enforces maxEntries LRU memory bound', () => {
  const cache = new RedisCacheEngine(3);
  cache.set('k1', 'v1', 60);
  cache.set('k2', 'v2', 60);
  cache.set('k3', 'v3', 60);

  // Touch k1 so k2 becomes oldest
  assert.equal(cache.get('k1'), 'v1');

  // Insert k4 -> k2 evicted
  cache.set('k4', 'v4', 60);
  assert.equal(cache.getStats().keysCount, 3);
  assert.equal(cache.get('k2'), null);
  assert.equal(cache.get('k1'), 'v1');
  assert.equal(cache.get('k4'), 'v4');
});

test('RedisCacheEngine.invalidateCatalogCache clears product, list, and categories tree keys', () => {
  const cache = new RedisCacheEngine(100);
  cache.set(REDIS_KEYS.categoriesTree(), ['cat1'], 3600);
  cache.set(REDIS_KEYS.productDetail('valve-a'), { name: 'Valve A' }, 3600);
  cache.set(REDIS_KEYS.productList({ page: 1 }), ['item1'], 3600);
  cache.set(REDIS_KEYS.guestCart('sess-99'), ['cart-item'], 3600);

  const invalidated = cache.invalidateCatalogCache('valve-a');
  assert.equal(invalidated, 3);
  assert.equal(cache.get(REDIS_KEYS.categoriesTree()), null);
  assert.equal(cache.get(REDIS_KEYS.productDetail('valve-a')), null);
  assert.equal(cache.get(REDIS_KEYS.productList({ page: 1 })), null);
  // Guest cart must remain untouched!
  assert.deepEqual(cache.get(REDIS_KEYS.guestCart('sess-99')), ['cart-item']);
});

test('RedisCacheEngine.checkRateLimit blocks requests exceeding per-minute limit', () => {
  const cache = new RedisCacheEngine(100);
  const ip = '10.0.0.55';

  assert.equal(cache.checkRateLimit(ip, 3).allowed, true);
  assert.equal(cache.checkRateLimit(ip, 3).allowed, true);
  assert.equal(cache.checkRateLimit(ip, 3).allowed, true);

  const fourth = cache.checkRateLimit(ip, 3);
  assert.equal(fourth.allowed, false);
  assert.equal(fourth.remaining, 0);
  assert.ok(fourth.retryAfterSeconds > 0);
});

test('RedisCacheEngine.acquireIdempotencyLock enforces 10-second distributed lock (SET NX EX)', () => {
  const cache = new RedisCacheEngine(100);
  const orderId = 'ord-7788';

  assert.equal(cache.acquireIdempotencyLock(orderId, 10), true);
  // Second concurrent attempt while locked must return false!
  assert.equal(cache.acquireIdempotencyLock(orderId, 10), false);

  cache.releaseIdempotencyLock(orderId);
  assert.equal(cache.acquireIdempotencyLock(orderId, 10), true);
});

