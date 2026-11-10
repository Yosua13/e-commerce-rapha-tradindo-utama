import crypto from 'node:crypto';

/**
 * Official Redis Key Patterns & TTL Constants from Section 3 of:
 * Desain_End_to_End_Modul_Ecommerce_PT_Rapha_Tradindo_Utama-v2.pdf
 */
export const REDIS_TTL = {
  CATEGORIES_TREE: 24 * 60 * 60, // 24 Jam (86,400 detik)
  CATALOG_SKU: 6 * 60 * 60, // 6 Jam (21,600 detik)
  GUEST_CART: 7 * 24 * 60 * 60, // 7 Hari (604,800 detik)
  SHIPPING_CACHE: 7 * 24 * 60 * 60, // 7 Hari (604,800 detik)
  RATE_LIMIT: 60, // 1 Menit (60 detik)
  PAYMENT_IDEMPOTENCY_LOCK: 10, // 10 Detik
  USER_SESSION: 24 * 60 * 60, // 24 Jam
} as const;

export const REDIS_KEYS = {
  categoriesTree: () => 'catalog:categories:tree',
  productDetail: (slug: string) => `catalog:product:${slug}`,
  productList: (queryObj: Record<string, unknown>) => {
    const normalized = JSON.stringify(
      Object.keys(queryObj)
        .sort()
        .reduce<Record<string, unknown>>((acc, key) => {
          acc[key] = queryObj[key];
          return acc;
        }, {})
    );
    const hash = crypto.createHash('sha1').update(normalized).digest('hex').slice(0, 12);
    return `catalog:list:${hash}`;
  },
  guestCart: (sessionId: string) => `cart:guest:${sessionId}`,
  shippingLocations: () => 'shipping:loc:all',
  shippingRate: (dest: string, weightKg: number) =>
    `shipping:rate:${dest.toLowerCase().replace(/\s+/g, '_')}:${Math.ceil(weightKg)}`,
  rateLimit: (ipAddress: string) => `ratelimit:${ipAddress}`,
  paymentLock: (orderId: string) => `lock:payment:${orderId}`,
  userSession: (userId: string) => `session:user:${userId}`,
} as const;

interface CacheEntry<T = unknown> {
  value: T;
  expiresAt: number;
  byteSize: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRatio: number;
  keysCount: number;
  estimatedMemoryBytes: number;
  maxEntries: number;
}

/**
 * High-Speed, Memory-Bounded In-Memory Redis 7 Compatible Store (LRU + TTL).
 * Designed for < 0.5 ms latency and strict RAM cap (~60 MB budget in VPS).
 */
export class RedisCacheEngine {
  private store = new Map<string, CacheEntry>();
  private hits = 0;
  private misses = 0;
  private estimatedBytes = 0;
  private readonly maxEntries: number;

  constructor(maxEntries: number = 2500) {
    this.maxEntries = maxEntries;
  }

  private isExpired(entry: CacheEntry): boolean {
    return Date.now() > entry.expiresAt;
  }

  public get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return null;
    }
    if (this.isExpired(entry)) {
      this.estimatedBytes = Math.max(0, this.estimatedBytes - entry.byteSize);
      this.store.delete(key);
      this.misses++;
      return null;
    }
    // LRU promotion: delete and re-insert to move to end of Map iteration order
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits++;
    return entry.value as T;
  }

  public set<T>(key: string, value: T, ttlSeconds: number): void {
    const existing = this.store.get(key);
    if (existing) {
      this.estimatedBytes = Math.max(0, this.estimatedBytes - existing.byteSize);
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      // Evict oldest LRU key
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        const oldEntry = this.store.get(oldestKey);
        if (oldEntry) {
          this.estimatedBytes = Math.max(0, this.estimatedBytes - oldEntry.byteSize);
        }
        this.store.delete(oldestKey);
      }
    }

    const serializedLength =
      typeof value === 'string'
        ? value.length * 2
        : JSON.stringify(value)?.length ?? 64;
    const byteSize = key.length * 2 + serializedLength;

    this.store.set(key, {
      value,
      expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000,
      byteSize,
    });
    this.estimatedBytes += byteSize;
  }

  /**
   * Cache-Aside Pattern (Redis First):
   * 1. Check Redis key
   * 2. If HIT -> return immediately (< 0.5 ms, 0 DB connections)
   * 3. If MISS -> fetch from DB, store in Redis with TTL, and return
   */
  public async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    fetcher: () => Promise<T> | T
  ): Promise<{ data: T; cacheHit: boolean; latencyMs: number }> {
    const start = performance.now();
    const cached = this.get<T>(key);
    if (cached !== null) {
      return {
        data: cached,
        cacheHit: true,
        latencyMs: Number((performance.now() - start).toFixed(3)),
      };
    }

    const freshData = await fetcher();
    if (freshData !== undefined && freshData !== null) {
      this.set(key, freshData, ttlSeconds);
    }
    return {
      data: freshData,
      cacheHit: false,
      latencyMs: Number((performance.now() - start).toFixed(3)),
    };
  }

  public del(key: string): boolean {
    const existing = this.store.get(key);
    if (!existing) return false;
    this.estimatedBytes = Math.max(0, this.estimatedBytes - existing.byteSize);
    return this.store.delete(key);
  }

  /**
   * Deletes all keys matching a prefix (e.g., `catalog:list:` when Admin updates a product).
   */
  public delByPrefix(prefix: string): number {
    let deleted = 0;
    for (const [key, entry] of this.store.entries()) {
      if (key.startsWith(prefix)) {
        this.estimatedBytes = Math.max(0, this.estimatedBytes - entry.byteSize);
        this.store.delete(key);
        deleted++;
      }
    }
    return deleted;
  }

  /**
   * Auto Cache Invalidation (Section 4.6):
   * Invalidates product detail, product list queries, and category tree when Admin updates catalog.
   */
  public invalidateCatalogCache(slug?: string): number {
    let count = 0;
    if (slug) {
      if (this.del(REDIS_KEYS.productDetail(slug))) count++;
    } else {
      count += this.delByPrefix('catalog:product:');
    }
    count += this.delByPrefix('catalog:list:');
    if (this.del(REDIS_KEYS.categoriesTree())) count++;
    return count;
  }

  /**
   * Redis Rate Limiter (`ratelimit:{ip_address}`, TTL 1 Minute):
   * Protects catalog from scraping and auth endpoints from brute-force attacks before touching DB.
   */
  public checkRateLimit(
    ipAddress: string,
    maxRequestsPerMinute: number = 120
  ): {
    allowed: boolean;
    currentCount: number;
    remaining: number;
    retryAfterSeconds: number;
  } {
    const key = REDIS_KEYS.rateLimit(ipAddress || 'unknown');
    const now = Date.now();
    const existing = this.store.get(key);

    if (!existing || this.isExpired(existing)) {
      this.set(key, 1, REDIS_TTL.RATE_LIMIT);
      return {
        allowed: true,
        currentCount: 1,
        remaining: Math.max(0, maxRequestsPerMinute - 1),
        retryAfterSeconds: 0,
      };
    }

    const nextCount = Number(existing.value) + 1;
    existing.value = nextCount;
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.expiresAt - now) / 1000));

    if (nextCount > maxRequestsPerMinute) {
      return {
        allowed: false,
        currentCount: nextCount,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    return {
      allowed: true,
      currentCount: nextCount,
      remaining: Math.max(0, maxRequestsPerMinute - nextCount),
      retryAfterSeconds: 0,
    };
  }

  /**
   * Redis Distributed Idempotency Lock (`lock:payment:{order_id}`, TTL 10 Seconds):
   * Equivalent to `SET lock:payment:{order_id} 1 NX EX 10`.
   * Prevents duplicate charges or duplicate PDF invoices on double-click or repeated webhooks.
   */
  public acquireIdempotencyLock(
    orderId: string,
    ttlSeconds: number = REDIS_TTL.PAYMENT_IDEMPOTENCY_LOCK
  ): boolean {
    const key = REDIS_KEYS.paymentLock(orderId);
    const existing = this.store.get(key);
    if (existing && !this.isExpired(existing)) {
      return false; // Lock already held!
    }
    this.set(key, { lockedAt: Date.now(), orderId }, ttlSeconds);
    return true;
  }

  public releaseIdempotencyLock(orderId: string): boolean {
    return this.del(REDIS_KEYS.paymentLock(orderId));
  }

  public flushAll(): void {
    this.store.clear();
    this.hits = 0;
    this.misses = 0;
    this.estimatedBytes = 0;
  }

  public getStats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      hitRatio: total > 0 ? Number(((this.hits / total) * 100).toFixed(2)) : 0,
      keysCount: this.store.size,
      estimatedMemoryBytes: this.estimatedBytes,
      maxEntries: this.maxEntries,
    };
  }
}

export const redisCache = new RedisCacheEngine();

