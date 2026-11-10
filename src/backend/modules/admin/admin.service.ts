import {
  InvoiceDocument,
  Order,
  Product,
  StockLog,
  StockReason,
  UserRole,
} from '../../../types';
import {
  hasRolePermission,
  validateAndAdjustStock,
} from '../../../utils/ecommerceRules';
import { RedisCacheEngine, redisCache } from '../../cache/redisCache';
import { DatabaseRepository, dbRepo } from '../../db/repository';
import { OrdersService, ordersService } from '../orders/orders.service';

export interface BulkImportRow {
  sku: string;
  name: string;
  categoryId: string;
  categoryName?: string;
  price: number;
  is_price_visible: boolean;
  weightKg: number;
  stock?: number;
  brand?: string;
  origin?: string;
  description?: string;
}

/**
 * Module 6: Dashboard Internal & Cache Invalidation (Admin Module)
 * Ref: Desain_End_to_End Section 4.6 & PRD Section 4.6
 */
export class AdminService {
  constructor(
    private readonly repo: DatabaseRepository = dbRepo,
    private readonly cache: RedisCacheEngine = redisCache,
    private readonly orders: OrdersService = ordersService
  ) {}

  /**
   * 1. Manajemen Katalog (600+ SKU) + Auto Cache Invalidation
   * Whenever Admin creates/updates a product or toggles Price Visible vs Call-for-Price (WA),
   * Redis cache (`catalog:product:{slug}`, `catalog:list:*`, `catalog:categories:tree`) is automatically invalidated!
   */
  public upsertProduct(
    actorRole: UserRole,
    product: Product
  ): { product: Product; invalidatedCacheKeys: number } {
    if (!hasRolePermission(actorRole, 'MANAGE_CATALOG_CRUD')) {
      throw new Error('Akses ditolak: Hanya Admin yang berwenang mengubah katalog SKU.');
    }

    const saved = this.repo.saveProduct(product);
    const invalidatedCacheKeys = this.cache.invalidateCatalogCache(saved.slug);

    return {
      product: saved,
      invalidatedCacheKeys,
    };
  }

  public deleteProduct(
    actorRole: UserRole,
    productId: string
  ): { deleted: Product; invalidatedCacheKeys: number } {
    if (!hasRolePermission(actorRole, 'MANAGE_CATALOG_CRUD')) {
      throw new Error('Akses ditolak: Hanya Admin yang berwenang menghapus SKU.');
    }

    const deleted = this.repo.deleteProduct(productId);
    if (!deleted) {
      throw new Error(`Produk dengan ID ${productId} tidak ditemukan.`);
    }

    const invalidatedCacheKeys = this.cache.invalidateCatalogCache(deleted.slug);
    return {
      deleted,
      invalidatedCacheKeys,
    };
  }

  /**
   * Bulk Import CSV/Excel Rows for 600+ SKUs + Auto Redis Cache Invalidation
   */
  public bulkImportProducts(
    actorRole: UserRole,
    rows: BulkImportRow[]
  ): { importedCount: number; products: Product[]; invalidatedCacheKeys: number } {
    if (!hasRolePermission(actorRole, 'MANAGE_CATALOG_CRUD')) {
      throw new Error('Akses ditolak: Hanya Admin yang berwenang melakukan Bulk Import SKU.');
    }

    const imported: Product[] = [];
    for (const row of rows) {
      if (!row.sku || !row.name) continue;
      const slug = row.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const existing = this.repo.getProductBySku(row.sku);
      const product: Product = {
        id: existing?.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sku: row.sku.trim().toUpperCase(),
        name: row.name.trim(),
        slug: existing?.slug || `${slug}-${row.sku.toLowerCase()}`,
        categoryId: row.categoryId || 'cat-mekanikal',
        categoryName: row.categoryName || 'Mekanikal & Bearing',
        price: Number(row.price) || 0,
        is_price_visible: Boolean(row.is_price_visible),
        stock: Number(row.stock ?? 10),
        minStockAlert: 5,
        weightKg: Number(row.weightKg) || 1,
        brand: row.brand || 'Rapha Industrial',
        origin: row.origin || 'Japan / Germany',
        description: row.description || row.name,
        specs: existing?.specs || [],
        imageUrl:
          existing?.imageUrl ||
          'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
        images: existing?.images || [],
        totalSold: existing?.totalSold || 0,
        rating: existing?.rating || 5.0,
        reviewCount: existing?.reviewCount || 0,
        bundles: existing?.bundles || [],
        reviews: existing?.reviews || [],
        createdAt: existing?.createdAt || new Date().toISOString().slice(0, 10),
      };

      this.repo.saveProduct(product);
      imported.push(product);
    }

    const invalidatedCacheKeys = this.cache.invalidateCatalogCache();
    return {
      importedCount: imported.length,
      products: imported,
      invalidatedCacheKeys,
    };
  }

  /**
   * Stock Adjustment + Audit Log + Redis Cache Invalidation
   */
  public adjustStock(
    actorRole: UserRole,
    productId: string,
    delta: number,
    reason: StockReason,
    notes: string,
    performedBy: string = 'Admin Rapha Tradindo'
  ): { product: Product; log: StockLog } {
    if (!hasRolePermission(actorRole, 'MANAGE_CATALOG_CRUD')) {
      throw new Error('Akses ditolak: Hanya Admin yang berwenang menyesuaikan stok.');
    }

    const product = this.repo.getProductById(productId);
    if (!product) {
      throw new Error(`Produk ${productId} tidak ditemukan.`);
    }

    const check = validateAndAdjustStock(product.stock, delta);
    if (!check.valid) {
      throw new Error(check.error);
    }

    const previousStock = product.stock;
    const updatedProduct: Product = {
      ...product,
      stock: check.newStock,
    };
    this.repo.saveProduct(updatedProduct);

    const log: StockLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      productId: product.id,
      sku: product.sku,
      productName: product.name,
      delta,
      previousStock,
      newStock: check.newStock,
      reason,
      notes,
      performedBy,
    };
    this.repo.addStockLog(log);
    this.cache.invalidateCatalogCache(product.slug);

    return { product: updatedProduct, log };
  }

  /**
   * 3. Verifikasi Transfer Bank (> Rp 10 Juta) & Penerbitan PDF Invoice Otomatis
   * Accessible by Admin, Sales, and Manager per Desain_End_to_End Section 4.6.
   */
  public verifyBankTransfer(
    actorRole: UserRole,
    orderId: string,
    verifiedBy: string = 'Admin Finance'
  ): { order: Order; invoice: InvoiceDocument } {
    if (!hasRolePermission(actorRole, 'VERIFY_BANK_TRANSFER')) {
      throw new Error(
        'Akses ditolak: Hanya Admin, Sales, atau Manager yang dapat memverifikasi bukti transfer bank.'
      );
    }

    const order = this.repo.getOrderById(orderId);
    if (!order) {
      throw new Error(`Pesanan ${orderId} tidak ditemukan.`);
    }

    const updatedOrder: Order = {
      ...order,
      paymentStatus: 'PAID',
      orderStatus: 'PROCESSING',
      verifiedBy,
      paidAt: new Date().toISOString(),
    };
    this.repo.saveOrder(updatedOrder);

    // Automatically issue official PDF Invoice once payment is verified
    const invoice = this.orders.generateInvoice(updatedOrder.id);
    updatedOrder.invoiceNumber = invoice.invoiceNumber;
    this.repo.saveOrder(updatedOrder);

    return {
      order: updatedOrder,
      invoice,
    };
  }

  /**
   * Input Nomor Resi Pengiriman Kargo
   * Accessible by Admin, Sales, and Manager per Desain_End_to_End Section 4.6.
   */
  public updateCargoTracking(
    actorRole: UserRole,
    orderId: string,
    trackingNumber: string
  ): Order {
    if (!hasRolePermission(actorRole, 'INPUT_CARGO_RESI')) {
      throw new Error(
        'Akses ditolak: Hanya Admin, Sales, atau Manager yang dapat menginput nomor resi kargo.'
      );
    }

    const cleanResi = String(trackingNumber || '').trim();
    if (!cleanResi) {
      throw new Error('Nomor resi pengiriman kargo wajib diisi.');
    }

    const order = this.repo.getOrderById(orderId);
    if (!order) {
      throw new Error(`Pesanan ${orderId} tidak ditemukan.`);
    }

    const updatedOrder: Order = {
      ...order,
      cargoTrackingNumber: cleanResi,
      cargoShippedDate: new Date().toISOString().substring(0, 10),
      orderStatus: 'SHIPPED_CARGO',
    };

    return this.repo.saveOrder(updatedOrder);
  }
}

export const adminService = new AdminService();

