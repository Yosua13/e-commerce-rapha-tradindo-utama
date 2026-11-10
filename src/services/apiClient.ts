import { CartItem, Category, Order, Product, User, UserRole } from '../types';
import {
  buildCategoryTree,
  CatalogFilterCriteria,
  PaginatedCatalogResult,
  paginateProducts,
} from '../utils/catalogFilter';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from '../data/mockDatabase';

/**
 * Lightweight L1 Client-Side Memory Cache (Bounded LRU) for instant UI transitions.
 */
export class ClientMemoryCache {
  private cache = new Map<string, { value: unknown; expiresAt: number }>();
  private readonly maxItems: number;

  constructor(maxItems: number = 100) {
    this.maxItems = maxItems;
  }

  public get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value as T;
  }

  public set<T>(key: string, value: T, ttlSeconds: number = 300): void {
    if (this.cache.size >= this.maxItems && !this.cache.has(key)) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) {
        this.cache.delete(oldest);
      }
    }
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  public invalidatePrefix(prefix: string): number {
    let count = 0;
    for (const k of this.cache.keys()) {
      if (k.startsWith(prefix)) {
        this.cache.delete(k);
        count++;
      }
    }
    return count;
  }

  public clear(): void {
    this.cache.clear();
  }

  public size(): number {
    return this.cache.size;
  }
}

export const clientCache = new ClientMemoryCache(150);

/**
 * Generates or retrieves the Guest Session ID used for Redis key `cart:guest:{session_id}`.
 */
export function getOrCreateGuestSessionId(storage?: {
  getItem(key: string): string | null;
  setItem(key: string, val: string): void;
}): string {
  const store =
    storage || (typeof window !== 'undefined' ? window.localStorage : undefined);
  const KEY = 'rtu_guest_session_id';

  if (store) {
    const existing = store.getItem(KEY);
    if (existing) return existing;
    const generated = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    store.setItem(KEY, generated);
    return generated;
  }

  return 'guest-session-memory';
}

/**
 * Builds standard API request headers for Fastify Modular Monolith `/api/v1/*`.
 */
export function buildApiHeaders(context: {
  userId?: string;
  role?: UserRole;
  guestSessionId?: string;
}): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-session-id': context.guestSessionId || getOrCreateGuestSessionId(),
  };
  if (context.userId && context.role !== 'GUEST') {
    headers['x-user-id'] = context.userId;
  }
  if (context.role) {
    headers['x-actor-role'] = context.role;
  }
  return headers;
}

/**
 * PRD Section 4.2: Checkout Auth Gate Validator
 * Guests can browse 600+ SKUs and add items to Redis Guest Cart,
 * but MUST authenticate before proceeding to Checkout.
 */
export function checkCheckoutAuthGate(user: User | null | undefined): {
  allowed: boolean;
  requiresLogin: boolean;
  reason?: string;
} {
  if (!user || !user.id || user.role === 'GUEST') {
    return {
      allowed: false,
      requiresLogin: true,
      reason:
        'Wajib Login atau Registrasi terlebih dahulu untuk melanjutkan Checkout (Keranjang Guest Anda tersimpan aman di Redis).',
    };
  }
  return {
    allowed: true,
    requiresLogin: false,
  };
}

/**
 * Fetches paginated catalog products from `/api/v1/products` with L1 cache and local fallback.
 */
export async function fetchCatalogProducts(
  criteria: CatalogFilterCriteria = {},
  customFetch: typeof fetch = globalThis.fetch
): Promise<PaginatedCatalogResult> {
  const cacheKey = `catalog:list:${JSON.stringify(criteria)}`;
  const cached = clientCache.get<PaginatedCatalogResult>(cacheKey);
  if (cached) return cached;

  try {
    if (typeof customFetch === 'function') {
      const params = new URLSearchParams();
      if (criteria.searchQuery) params.set('search', criteria.searchQuery);
      if (criteria.selectedCategoryId) params.set('category', criteria.selectedCategoryId);
      if (criteria.inStockOnly) params.set('inStockOnly', 'true');
      if (criteria.priceFilter) params.set('priceFilter', criteria.priceFilter);
      if (criteria.minRatingFilter) params.set('minRating', String(criteria.minRatingFilter));
      if (criteria.sortBy) params.set('sortBy', criteria.sortBy);
      if (criteria.page) params.set('page', String(criteria.page));
      if (criteria.limit) params.set('limit', String(criteria.limit));

      const response = await customFetch(`/api/v1/products?${params.toString()}`);
      if (response.ok) {
        const data = (await response.json()) as PaginatedCatalogResult;
        clientCache.set(cacheKey, data, 120);
        return data;
      }
    }
  } catch {
    // Fallback to local indexed catalog if API server is not running separately
  }

  const fallback = paginateProducts(INITIAL_PRODUCTS, criteria);
  clientCache.set(cacheKey, fallback, 60);
  return fallback;
}

/**
 * Fetches hierarchical category tree from `/api/v1/categories` with L1 cache and local fallback.
 */
export async function fetchCategoriesTree(
  customFetch: typeof fetch = globalThis.fetch
): Promise<Category[]> {
  const cacheKey = 'catalog:categories:tree';
  const cached = clientCache.get<Category[]>(cacheKey);
  if (cached) return cached;

  try {
    if (typeof customFetch === 'function') {
      const response = await customFetch('/api/v1/categories');
      if (response.ok) {
        const json = (await response.json()) as { data: Category[] };
        clientCache.set(cacheKey, json.data, 600);
        return json.data;
      }
    }
  } catch {
    // Fallback to local categories
  }

  const tree = buildCategoryTree(INITIAL_CATEGORIES);
  clientCache.set(cacheKey, tree, 600);
  return tree;
}

