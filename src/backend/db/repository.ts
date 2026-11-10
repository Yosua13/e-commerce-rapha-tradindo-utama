import {
  CargoCourier,
  CartItem,
  Category,
  InvoiceDocument,
  Order,
  Product,
  StockLog,
  User,
} from '../../types';
import {
  INDONESIA_REGIONS,
  INITIAL_CATEGORIES,
  INITIAL_COURIERS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_STOCK_LOGS,
  INITIAL_USERS,
} from '../../data/mockDatabase';
import { lockShippingAddress } from '../../utils/ecommerceRules';

export interface UserWithPassword extends User {
  passwordHash: string;
}

/**
 * Indexed Transactional Repository (PostgreSQL + PgBouncer Pool Simulator / Adapter)
 * Uses O(1) hash maps (`byId`, `bySlug`, `bySku`, `byEmail`) for minimal heap allocation and sub-millisecond queries.
 */
export class DatabaseRepository {
  private productsById = new Map<string, Product>();
  private productsBySlug = new Map<string, Product>();
  private productsBySku = new Map<string, Product>();
  private categoriesById = new Map<string, Category>();
  private usersById = new Map<string, UserWithPassword>();
  private usersByEmail = new Map<string, UserWithPassword>();
  private userCarts = new Map<string, CartItem[]>();
  private ordersById = new Map<string, Order>();
  private invoicesByOrderId = new Map<string, InvoiceDocument>();
  private stockLogs: StockLog[] = [];
  private couriers: CargoCourier[] = [];
  private regions = INDONESIA_REGIONS;
  private dbQueryCount = 0;

  constructor() {
    this.resetSeedData();
  }

  public resetSeedData(): void {
    this.productsById.clear();
    this.productsBySlug.clear();
    this.productsBySku.clear();
    this.categoriesById.clear();
    this.usersById.clear();
    this.usersByEmail.clear();
    this.userCarts.clear();
    this.ordersById.clear();
    this.invoicesByOrderId.clear();
    this.dbQueryCount = 0;

    for (const cat of INITIAL_CATEGORIES) {
      this.categoriesById.set(cat.id, { ...cat });
    }

    for (const prod of INITIAL_PRODUCTS) {
      const cloned: Product = {
        ...prod,
        specs: [...(prod.specs || [])],
        images: [...(prod.images || [])],
        bundles: [...(prod.bundles || [])],
        reviews: [...(prod.reviews || [])],
      };
      this.productsById.set(cloned.id, cloned);
      this.productsBySlug.set(cloned.slug, cloned);
      this.productsBySku.set(cloned.sku.toUpperCase(), cloned);
    }

    for (const usr of INITIAL_USERS) {
      const withPass: UserWithPassword = {
        ...usr,
        isActive: true,
        passwordHash: 'rapha123',
      };
      this.usersById.set(withPass.id, withPass);
      this.usersByEmail.set(withPass.email.toLowerCase(), withPass);
    }

    // Add internal SALES & MANAGER seed users per PRD Section 3 (6 RBAC roles)
    const extraInternalUsers: UserWithPassword[] = [
      {
        id: 'usr-sales-01',
        name: 'Rina Wijaya (Sales Rapha)',
        email: 'sales@raphatradindo.co.id',
        phone: '081280009977',
        companyName: 'PT Rapha Tradindo Utama',
        role: 'SALES',
        isBusinessApproved: true,
        isActive: true,
        passwordHash: 'rapha123',
      },
      {
        id: 'usr-mgr-01',
        name: 'Ir. Gunawan Wibisono (Manager)',
        email: 'manager@raphatradindo.co.id',
        phone: '081280009966',
        companyName: 'PT Rapha Tradindo Utama',
        role: 'MANAGER',
        isBusinessApproved: true,
        isActive: true,
        passwordHash: 'rapha123',
      },
    ];
    for (const internalUser of extraInternalUsers) {
      this.usersById.set(internalUser.id, internalUser);
      this.usersByEmail.set(internalUser.email.toLowerCase(), internalUser);
    }

    for (const ord of INITIAL_ORDERS) {
      const lockedAddr = lockShippingAddress(ord.shippingAddress);
      const clonedOrder: Order = {
        ...ord,
        shippingAddress: lockedAddr,
        locked_shipping_address_jsonb: lockedAddr,
        isImmutableAddress: true,
        noCancellation: true,
        items: ord.items.map((item) => ({ ...item })),
      };
      this.ordersById.set(clonedOrder.id, clonedOrder);
    }

    this.stockLogs = INITIAL_STOCK_LOGS.map((l) => ({ ...l }));
    this.couriers = INITIAL_COURIERS.map((c) => ({ ...c }));
  }

  public getDbQueryCount(): number {
    return this.dbQueryCount;
  }

  // Categories
  public getAllCategories(): Category[] {
    this.dbQueryCount++;
    return Array.from(this.categoriesById.values());
  }

  // Products
  public getAllProducts(): Product[] {
    this.dbQueryCount++;
    return Array.from(this.productsById.values());
  }

  public getProductById(id: string): Product | null {
    this.dbQueryCount++;
    return this.productsById.get(id) || null;
  }

  public getProductBySlug(slug: string): Product | null {
    this.dbQueryCount++;
    return this.productsBySlug.get(slug) || null;
  }

  public getProductBySku(sku: string): Product | null {
    this.dbQueryCount++;
    return this.productsBySku.get(sku.toUpperCase()) || null;
  }

  public saveProduct(product: Product): Product {
    this.dbQueryCount++;
    const existing = this.productsById.get(product.id);
    if (existing && existing.slug !== product.slug) {
      this.productsBySlug.delete(existing.slug);
    }
    if (existing && existing.sku.toUpperCase() !== product.sku.toUpperCase()) {
      this.productsBySku.delete(existing.sku.toUpperCase());
    }
    this.productsById.set(product.id, product);
    this.productsBySlug.set(product.slug, product);
    this.productsBySku.set(product.sku.toUpperCase(), product);
    return product;
  }

  public deleteProduct(productId: string): Product | null {
    this.dbQueryCount++;
    const existing = this.productsById.get(productId);
    if (!existing) return null;
    this.productsById.delete(productId);
    this.productsBySlug.delete(existing.slug);
    this.productsBySku.delete(existing.sku.toUpperCase());
    return existing;
  }

  // Users
  public getAllUsers(): User[] {
    this.dbQueryCount++;
    return Array.from(this.usersById.values()).map(({ passwordHash: _, ...user }) => user);
  }

  public getUserById(id: string): User | null {
    this.dbQueryCount++;
    const found = this.usersById.get(id);
    if (!found) return null;
    const { passwordHash: _, ...user } = found;
    return user;
  }

  public getUserByEmailWithPassword(email: string): UserWithPassword | null {
    this.dbQueryCount++;
    return this.usersByEmail.get(email.toLowerCase()) || null;
  }

  public saveUser(user: UserWithPassword): User {
    this.dbQueryCount++;
    this.usersById.set(user.id, user);
    this.usersByEmail.set(user.email.toLowerCase(), user);
    const { passwordHash: _, ...publicUser } = user;
    return publicUser;
  }

  // User Cart (PostgreSQL `cart_items` table — only used for logged-in users!)
  public getUserCart(userId: string): CartItem[] {
    this.dbQueryCount++;
    return this.userCarts.get(userId) || [];
  }

  public setUserCart(userId: string, items: CartItem[]): CartItem[] {
    this.dbQueryCount++;
    this.userCarts.set(userId, items);
    return items;
  }

  // Orders & Invoices
  public getAllOrders(): Order[] {
    this.dbQueryCount++;
    return Array.from(this.ordersById.values());
  }

  public getOrderById(id: string): Order | null {
    this.dbQueryCount++;
    return this.ordersById.get(id) || null;
  }

  public saveOrder(order: Order): Order {
    this.dbQueryCount++;
    this.ordersById.set(order.id, order);
    return order;
  }

  public getInvoiceByOrderId(orderId: string): InvoiceDocument | null {
    this.dbQueryCount++;
    return this.invoicesByOrderId.get(orderId) || null;
  }

  public saveInvoice(invoice: InvoiceDocument): InvoiceDocument {
    this.dbQueryCount++;
    this.invoicesByOrderId.set(invoice.orderId, invoice);
    return invoice;
  }

  // Stock Logs
  public getStockLogs(): StockLog[] {
    this.dbQueryCount++;
    return this.stockLogs;
  }

  public addStockLog(log: StockLog): void {
    this.dbQueryCount++;
    this.stockLogs.unshift(log);
  }

  // Shipping & Couriers
  public getCouriers(): CargoCourier[] {
    this.dbQueryCount++;
    return this.couriers;
  }

  public getCourierById(id: string): CargoCourier | null {
    this.dbQueryCount++;
    return this.couriers.find((c) => c.id === id || c.code.toLowerCase() === id.toLowerCase()) || null;
  }

  public getRegions() {
    this.dbQueryCount++;
    return this.regions;
  }
}

export const dbRepo = new DatabaseRepository();

