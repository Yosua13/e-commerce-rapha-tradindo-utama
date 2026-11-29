import {
  INITIAL_CATEGORIES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_STOCK_LOGS,
  INITIAL_USERS,
} from '../data/mockDatabase';
import { CartItem, Category, Order, Product, StockLog, User } from '../types';

export interface PrototypeStateSnapshot {
  products: Product[];
  categories: Category[];
  orders: Order[];
  users: User[];
  stockLogs: StockLog[];
  cartItems: CartItem[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STORAGE_KEYS = {
  PRODUCTS: 'rtu_proto_products_v2',
  ORDERS: 'rtu_proto_orders_v2',
  USERS: 'rtu_proto_users_v2',
  STOCK_LOGS: 'rtu_proto_stock_logs_v2',
  CART_ITEMS: 'rtu_proto_cart_v2',
} as const;

function getDefaultStorage(): StorageLike | undefined {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return undefined;
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as unknown as T) : fallback;
  } catch {
    return fallback;
  }
}

export function getInitialPrototypeSnapshot(): PrototypeStateSnapshot {
  return {
    products: INITIAL_PRODUCTS.map((p) => ({ ...p })),
    categories: INITIAL_CATEGORIES.map((c) => ({ ...c })),
    orders: INITIAL_ORDERS.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i })) })),
    users: INITIAL_USERS.map((u) => ({ ...u })),
    stockLogs: INITIAL_STOCK_LOGS.map((l) => ({ ...l })),
    cartItems: [
      {
        product: INITIAL_PRODUCTS[0],
        quantity: 2,
        selectedBundle: INITIAL_PRODUCTS[0].bundles?.[0],
      },
    ],
  };
}

/**
 * Loads prototype data from browser storage (or falls back to initial mock seed data).
 * Allows clients testing on Vercel to add products, import CSV, adjust stock, and create orders
 * without losing their added data on page refresh.
 */
export function loadPrototypeState(
  storage: StorageLike | undefined = getDefaultStorage()
): PrototypeStateSnapshot {
  const defaults = getInitialPrototypeSnapshot();
  if (!storage) return defaults;

  return {
    products: safeParseJson(storage.getItem(STORAGE_KEYS.PRODUCTS), defaults.products),
    categories: defaults.categories,
    orders: safeParseJson(storage.getItem(STORAGE_KEYS.ORDERS), defaults.orders),
    users: safeParseJson(storage.getItem(STORAGE_KEYS.USERS), defaults.users),
    stockLogs: safeParseJson(storage.getItem(STORAGE_KEYS.STOCK_LOGS), defaults.stockLogs),
    cartItems: safeParseJson(storage.getItem(STORAGE_KEYS.CART_ITEMS), defaults.cartItems),
  };
}

/**
 * Persists a specific slice of prototype state so newly added data survives page reloads during client review.
 */
export function savePrototypeSlice<K extends keyof Omit<PrototypeStateSnapshot, 'categories'>>(
  slice: K,
  data: PrototypeStateSnapshot[K],
  storage: StorageLike | undefined = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    const keyMap: Record<keyof Omit<PrototypeStateSnapshot, 'categories'>, string> = {
      products: STORAGE_KEYS.PRODUCTS,
      orders: STORAGE_KEYS.ORDERS,
      users: STORAGE_KEYS.USERS,
      stockLogs: STORAGE_KEYS.STOCK_LOGS,
      cartItems: STORAGE_KEYS.CART_ITEMS,
    };
    storage.setItem(keyMap[slice], JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

/**
 * Resets all prototype data in browser storage back to the clean initial seed state.
 */
export function resetPrototypeState(
  storage: StorageLike | undefined = getDefaultStorage()
): PrototypeStateSnapshot {
  if (storage) {
    Object.values(STORAGE_KEYS).forEach((k) => storage.removeItem(k));
  }
  return getInitialPrototypeSnapshot();
}
