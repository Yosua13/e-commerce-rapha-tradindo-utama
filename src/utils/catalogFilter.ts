import { CartItem, Category, Product, ProductBundle } from '../types';

export interface CatalogFilterCriteria {
  searchQuery?: string;
  selectedCategoryId?: string;
  inStockOnly?: boolean;
  priceFilter?: 'ALL' | 'PRICE_ONLY' | 'CALL_FOR_PRICE';
  minRatingFilter?: number;
  sortBy?: 'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING';
  page?: number;
  limit?: number;
}

export interface PaginatedCatalogResult {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Single-pass filter and sort for 600+ industrial SKUs (matches SKU, Name, Brand, Category, and Technical Specs JSONB).
 */
export function filterAndSortProducts(
  products: readonly Product[],
  criteria: CatalogFilterCriteria = {}
): Product[] {
  const {
    searchQuery = '',
    selectedCategoryId = 'cat-all',
    inStockOnly = false,
    priceFilter = 'ALL',
    minRatingFilter = 0,
    sortBy = 'POPULAR',
  } = criteria;

  const q = searchQuery.trim().toLowerCase();
  const hasSearch = q.length > 0;
  const hasCategory = Boolean(selectedCategoryId && selectedCategoryId !== 'cat-all' && selectedCategoryId !== 'semua');

  const result: Product[] = [];

  for (let i = 0; i < products.length; i++) {
    const p = products[i];

    // 1. Category check (matches either categoryId or slug)
    if (hasCategory && p.categoryId !== selectedCategoryId && !p.categoryId.endsWith(selectedCategoryId)) {
      continue;
    }

    // 2. Stock check
    if (inStockOnly && p.stock <= 0) {
      continue;
    }

    // 3. Rating check
    if (minRatingFilter > 0 && p.rating < minRatingFilter) {
      continue;
    }

    // 4. Dual Pricing Mode filter
    if (priceFilter === 'PRICE_ONLY' && !p.is_price_visible) {
      continue;
    }
    if (priceFilter === 'CALL_FOR_PRICE' && p.is_price_visible) {
      continue;
    }

    // 5. Full-Text Search (SKU, Name, Brand, Category, and Technical Specs)
    if (hasSearch) {
      const basicMatch =
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q);

      if (!basicMatch) {
        const specMatch = p.specs?.some(
          (s) => s.label.toLowerCase().includes(q) || s.value.toLowerCase().includes(q)
        );
        if (!specMatch) continue;
      }
    }

    result.push(p);
  }

  result.sort((a, b) => {
    switch (sortBy) {
      case 'POPULAR':
        return b.totalSold - a.totalSold;
      case 'PRICE_ASC':
        return a.price - b.price;
      case 'PRICE_DESC':
        return b.price - a.price;
      case 'RATING':
        return b.rating - a.rating;
      default:
        return 0;
    }
  });

  return result;
}

/**
 * Paginates filtered products with minimal memory overhead.
 */
export function paginateProducts(
  products: readonly Product[],
  criteria: CatalogFilterCriteria = {}
): PaginatedCatalogResult {
  const filtered = filterAndSortProducts(products, criteria);
  const page = Math.max(1, Number(criteria.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(criteria.limit) || 24));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return {
    items,
    total,
    page,
    limit,
    totalPages,
  };
}

/**
 * Builds recursive category tree (`catalog:categories:tree`) from flat categories list.
 */
export function buildCategoryTree(categories: readonly Category[]): Category[] {
  const map = new Map<string, Category>();
  const roots: Category[] = [];

  for (const cat of categories) {
    map.set(cat.id, { ...cat, children: [] });
  }

  for (const cat of map.values()) {
    if (cat.parentId && map.has(cat.parentId)) {
      map.get(cat.parentId)!.children!.push(cat);
    } else {
      roots.push(cat);
    }
  }

  return roots;
}

/**
 * Pure Cart Updater: Adds item or increments quantity while enforcing Dual Pricing Mode & Stock caps.
 * Per PRD 4.1: Call-for-Price products (is_price_visible = false) cannot be added to self-service cart.
 */
export function addOrIncrementCartItem(
  cartItems: readonly CartItem[],
  product: Product,
  quantity: number,
  bundle?: ProductBundle
): CartItem[] {
  if (!product.is_price_visible) {
    throw new Error(
      `Produk "${product.name}" (${product.sku}) adalah produk Call for Price dan hanya dapat dipesan via WhatsApp Sales.`
    );
  }
  const safeQty = Math.max(1, Math.floor(quantity));
  const maxStock = bundle ? bundle.stock : product.stock;
  if (maxStock <= 0) {
    return [...cartItems];
  }

  const existingIndex = cartItems.findIndex(
    (item) => item.product.id === product.id && item.selectedBundle?.id === bundle?.id
  );

  if (existingIndex > -1) {
    const next = [...cartItems];
    next[existingIndex] = {
      ...next[existingIndex],
      quantity: Math.min(maxStock, next[existingIndex].quantity + safeQty),
    };
    return next;
  }

  return [
    ...cartItems,
    {
      product,
      quantity: Math.min(maxStock, safeQty),
      selectedBundle: bundle,
    },
  ];
}

/**
 * Pure Cart Updater: Updates item quantity or removes item if newQty <= 0.
 */
export function updateCartItemQuantity(
  cartItems: readonly CartItem[],
  productId: string,
  newQty: number,
  bundleId?: string
): CartItem[] {
  if (newQty <= 0) {
    return removeCartItemById(cartItems, productId, bundleId);
  }
  return cartItems.map((item) => {
    const isMatch =
      item.product.id === productId &&
      (bundleId === undefined || item.selectedBundle?.id === bundleId);
    if (!isMatch) return item;
    const maxStock = item.selectedBundle ? item.selectedBundle.stock : item.product.stock;
    return {
      ...item,
      quantity: Math.min(maxStock, Math.floor(newQty)),
    };
  });
}

/**
 * Pure Cart Updater: Removes item from cart.
 */
export function removeCartItemById(
  cartItems: readonly CartItem[],
  productId: string,
  bundleId?: string
): CartItem[] {
  return cartItems.filter((item) => {
    if (item.product.id !== productId) return true;
    if (bundleId !== undefined && item.selectedBundle?.id !== bundleId) return true;
    return false;
  });
}

/**
 * PRD Section 4.2 & 4.3: Migrates Guest Redis Cart (`cart:guest:{session_id}`) into User DB Cart upon Login/Register.
 */
export function mergeGuestCartWithUserCart(
  userCart: readonly CartItem[],
  guestCart: readonly CartItem[]
): CartItem[] {
  let merged = [...userCart];
  for (const guestItem of guestCart) {
    if (!guestItem.product.is_price_visible) continue;
    merged = addOrIncrementCartItem(
      merged,
      guestItem.product,
      guestItem.quantity,
      guestItem.selectedBundle
    );
  }
  return merged;
}

