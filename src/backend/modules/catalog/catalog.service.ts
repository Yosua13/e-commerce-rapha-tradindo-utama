import { Category, Product } from '../../../types';
import {
  buildCategoryTree,
  CatalogFilterCriteria,
  PaginatedCatalogResult,
  paginateProducts,
} from '../../../utils/catalogFilter';
import { generateWhatsAppQuoteUrl } from '../../../utils/ecommerceRules';
import { REDIS_KEYS, REDIS_TTL, RedisCacheEngine, redisCache } from '../../cache/redisCache';
import { DatabaseRepository, dbRepo } from '../../db/repository';

export interface ProductDetailResponse {
  product: Product;
  pricingMode: 'DIRECT_PRICE' | 'CALL_FOR_PRICE';
  canAddToCart: boolean;
  whatsAppQuoteUrl?: string;
}

/**
 * Module 1: Katalog & Detail Produk (Catalog Module + Redis Cache-Aside)
 * Ref: Desain_End_to_End Section 4.1
 */
export class CatalogService {
  constructor(
    private readonly repo: DatabaseRepository = dbRepo,
    private readonly cache: RedisCacheEngine = redisCache
  ) {}

  /**
   * GET /api/v1/categories
   * Served from Redis `catalog:categories:tree` (TTL 24 Jam).
   */
  public async getCategoriesTree(): Promise<{
    data: Category[];
    cacheHit: boolean;
    latencyMs: number;
  }> {
    const key = REDIS_KEYS.categoriesTree();
    return this.cache.getOrSet(key, REDIS_TTL.CATEGORIES_TREE, () => {
      const flat = this.repo.getAllCategories();
      return buildCategoryTree(flat);
    });
  }

  /**
   * GET /api/v1/products?search=&category=&page=
   * Served from Redis `catalog:list:{hash_query}` (TTL 6 Jam).
   */
  public async listProducts(criteria: CatalogFilterCriteria = {}): Promise<{
    data: PaginatedCatalogResult;
    cacheHit: boolean;
    latencyMs: number;
  }> {
    const key = REDIS_KEYS.productList(criteria as Record<string, unknown>);
    return this.cache.getOrSet(key, REDIS_TTL.CATALOG_SKU, () => {
      const allProducts = this.repo.getAllProducts();
      return paginateProducts(allProducts, criteria);
    });
  }

  /**
   * GET /api/v1/products/:slug
   * Served from Redis `catalog:product:{slug}` (TTL 6 Jam).
   * Enforces Dual Pricing Mode (Mode 1: Direct Price vs Mode 2: Call for Price via WhatsApp).
   */
  public async getProductBySlug(slug: string): Promise<{
    data: ProductDetailResponse | null;
    cacheHit: boolean;
    latencyMs: number;
  }> {
    const cleanSlug = String(slug || '').trim();
    if (!cleanSlug) {
      return { data: null, cacheHit: false, latencyMs: 0 };
    }

    const key = REDIS_KEYS.productDetail(cleanSlug);
    const cached = this.cache.get<ProductDetailResponse>(key);
    if (cached) {
      return { data: cached, cacheHit: true, latencyMs: 0.1 };
    }

    const start = performance.now();
    const product =
      this.repo.getProductBySlug(cleanSlug) ||
      this.repo.getProductById(cleanSlug) ||
      this.repo.getProductBySku(cleanSlug);

    if (!product) {
      return {
        data: null,
        cacheHit: false,
        latencyMs: Number((performance.now() - start).toFixed(3)),
      };
    }

    const detail: ProductDetailResponse = {
      product,
      pricingMode: product.is_price_visible ? 'DIRECT_PRICE' : 'CALL_FOR_PRICE',
      canAddToCart: Boolean(product.is_price_visible && product.stock > 0),
      whatsAppQuoteUrl: !product.is_price_visible
        ? generateWhatsAppQuoteUrl(product)
        : undefined,
    };

    this.cache.set(key, detail, REDIS_TTL.CATALOG_SKU);
    return {
      data: detail,
      cacheHit: false,
      latencyMs: Number((performance.now() - start).toFixed(3)),
    };
  }
}

export const catalogService = new CatalogService();

