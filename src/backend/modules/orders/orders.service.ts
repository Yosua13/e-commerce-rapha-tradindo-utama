import {
  CartItem,
  InvoiceDocument,
  Order,
  PaymentMethod,
  ShippingAddress,
} from '../../../types';
import {
  addOrIncrementCartItem,
  removeCartItemById,
  updateCartItemQuantity,
} from '../../../utils/catalogFilter';
import {
  calculateB2BDiscount,
  calculateCargoWeight,
  calculateOrderTotals,
  calculateShippingCost,
  canCancelOrder,
  getEffectiveUnitPrice,
  lockShippingAddress,
  validatePaymentMethodForTotal,
} from '../../../utils/ecommerceRules';
import { REDIS_KEYS, REDIS_TTL, RedisCacheEngine, redisCache } from '../../cache/redisCache';
import { DatabaseRepository, dbRepo } from '../../db/repository';

export interface CartActorContext {
  userId?: string;
  guestSessionId?: string;
}

export interface CheckoutOrderInput {
  userId?: string;
  shippingAddress: ShippingAddress;
  courierId: string;
  paymentMethod: PaymentMethod;
  items?: CartItem[];
}

/**
 * Module 3: Keranjang Redis, Checkout & Invoice Otomatis (Order Module)
 * Ref: Desain_End_to_End Section 4.3 & PRD Section 4.3
 */
export class OrdersService {
  constructor(
    private readonly repo: DatabaseRepository = dbRepo,
    private readonly cache: RedisCacheEngine = redisCache
  ) {}

  /**
   * GET /api/v1/cart
   * Guest -> 100% from Redis (`cart:guest:{session_id}`, 0 DB connections).
   * Logged-in User -> from PostgreSQL DB (`cart_items`).
   */
  public getCart(actor: CartActorContext): {
    items: CartItem[];
    totalWeightKg: number;
    storageLayer: 'REDIS_GUEST' | 'POSTGRES_USER';
  } {
    if (actor.userId) {
      const items = this.repo.getUserCart(actor.userId);
      return {
        items,
        totalWeightKg: calculateCargoWeight(items),
        storageLayer: 'POSTGRES_USER',
      };
    }

    const sessionId = actor.guestSessionId || 'anonymous';
    const key = REDIS_KEYS.guestCart(sessionId);
    const items = this.cache.get<CartItem[]>(key) || [];
    return {
      items,
      totalWeightKg: calculateCargoWeight(items),
      storageLayer: 'REDIS_GUEST',
    };
  }

  /**
   * PUT /api/v1/cart
   * Adds or updates item in Redis Guest Cart (TTL 7 days) or Logged-in User DB Cart.
   */
  public upsertCartItem(
    actor: CartActorContext,
    productId: string,
    quantity: number,
    bundleId?: string
  ): {
    items: CartItem[];
    totalWeightKg: number;
    storageLayer: 'REDIS_GUEST' | 'POSTGRES_USER';
  } {
    const product = this.repo.getProductById(productId);
    if (!product) {
      throw new Error(`Produk dengan ID ${productId} tidak ditemukan.`);
    }

    const selectedBundle = bundleId
      ? product.bundles?.find((b) => b.id === bundleId)
      : undefined;

    const current = this.getCart(actor).items;
    const exists = current.some(
      (i) => i.product.id === productId && i.selectedBundle?.id === bundleId
    );

    const updated = exists
      ? updateCartItemQuantity(current, productId, quantity, bundleId)
      : addOrIncrementCartItem(current, product, quantity, selectedBundle);

    if (actor.userId) {
      this.repo.setUserCart(actor.userId, updated);
      return {
        items: updated,
        totalWeightKg: calculateCargoWeight(updated),
        storageLayer: 'POSTGRES_USER',
      };
    }

    const sessionId = actor.guestSessionId || 'anonymous';
    this.cache.set(REDIS_KEYS.guestCart(sessionId), updated, REDIS_TTL.GUEST_CART);
    return {
      items: updated,
      totalWeightKg: calculateCargoWeight(updated),
      storageLayer: 'REDIS_GUEST',
    };
  }

  /**
   * DELETE /api/v1/cart
   */
  public removeCartItem(
    actor: CartActorContext,
    productId?: string,
    bundleId?: string
  ): {
    items: CartItem[];
    totalWeightKg: number;
    storageLayer: 'REDIS_GUEST' | 'POSTGRES_USER';
  } {
    const current = this.getCart(actor).items;
    const updated = productId
      ? removeCartItemById(current, productId, bundleId)
      : [];

    if (actor.userId) {
      this.repo.setUserCart(actor.userId, updated);
      return {
        items: updated,
        totalWeightKg: 0,
        storageLayer: 'POSTGRES_USER',
      };
    }

    const sessionId = actor.guestSessionId || 'anonymous';
    if (updated.length === 0) {
      this.cache.del(REDIS_KEYS.guestCart(sessionId));
    } else {
      this.cache.set(REDIS_KEYS.guestCart(sessionId), updated, REDIS_TTL.GUEST_CART);
    }

    return {
      items: updated,
      totalWeightKg: calculateCargoWeight(updated),
      storageLayer: 'REDIS_GUEST',
    };
  }

  /**
   * POST /api/v1/orders/checkout
   * 1. Enforces Checkout Auth Gate (Guest must login/register first).
   * 2. Locks shipping address permanently (`locked_shipping_address_jsonb`).
   * 3. Calculates heavy cargo shipping & B2B discount.
   * 4. Validates Rp 10 Juta payment rule.
   * 5. Enforces No Cancellation policy.
   */
  public checkout(input: CheckoutOrderInput): Order {
    if (!input.userId) {
      throw new Error(
        'Checkout Auth Gate: Wajib Login atau Registrasi terlebih dahulu untuk melanjutkan proses Checkout.'
      );
    }

    const user = this.repo.getUserById(input.userId);
    if (!user || user.role === 'GUEST') {
      throw new Error(
        'Checkout Auth Gate: Sesi pengguna tidak valid atau masih berstatus Guest.'
      );
    }

    const cartItems =
      input.items && input.items.length > 0
        ? input.items
        : this.repo.getUserCart(user.id);

    if (!cartItems || cartItems.length === 0) {
      throw new Error('Keranjang belanja kosong. Tidak dapat membuat pesanan.');
    }

    // Verify all items have visible prices
    for (const item of cartItems) {
      if (!item.product.is_price_visible) {
        throw new Error(
          `Produk "${item.product.name}" adalah Call for Price dan hanya dapat dipesan via WhatsApp.`
        );
      }
    }

    const courier =
      this.repo.getCourierById(input.courierId) || this.repo.getCouriers()[0];

    // Find regional multiplier from Indonesia regions
    const regions = this.repo.getRegions();
    let regionalMultiplier = 1.0;
    const matchedProvince = regions.find(
      (r) => r.province.toLowerCase() === input.shippingAddress.province?.toLowerCase()
    );
    if (matchedProvince) {
      const matchedCity = matchedProvince.cities.find(
        (c) => c.name.toLowerCase() === input.shippingAddress.city?.toLowerCase()
      );
      if (matchedCity) {
        regionalMultiplier = matchedCity.multiplier;
      }
    }

    const totalWeightKg = calculateCargoWeight(cartItems);
    const subtotal = cartItems.reduce((sum, item) => {
      const basePrice = item.selectedBundle
        ? item.selectedBundle.price
        : item.product.price;
      return sum + basePrice * item.quantity;
    }, 0);

    const b2bDiscount = calculateB2BDiscount(subtotal, user.role);
    const shippingCost = calculateShippingCost(
      totalWeightKg,
      courier,
      regionalMultiplier
    );
    const totals = calculateOrderTotals(subtotal, b2bDiscount, shippingCost, 0.11);

    // Validate Rp 10 Juta Payment Rule
    const paymentCheck = validatePaymentMethodForTotal(
      input.paymentMethod,
      totals.grandTotal
    );
    if (!paymentCheck.valid) {
      throw new Error(paymentCheck.error);
    }

    // Lock Shipping Address Permanently (Immutable Address Snapshot)
    const lockedAddress = lockShippingAddress(input.shippingAddress);

    const orderItems = cartItems.map((item) => {
      const basePrice = item.selectedBundle
        ? item.selectedBundle.price
        : item.product.price;
      const unitPrice = getEffectiveUnitPrice(basePrice, user.role, true);
      const unitWeightKg = item.selectedBundle
        ? item.selectedBundle.weightKg
        : item.product.weightKg;

      return {
        productId: item.product.id,
        sku: item.product.sku,
        name: item.product.name,
        unitPrice,
        quantity: item.quantity,
        unitWeightKg,
        subtotal: unitPrice * item.quantity,
        bundleName: item.selectedBundle?.name,
        selectedBundleName: item.selectedBundle?.name,
        imageUrl: item.selectedBundle?.imageUrl || item.product.imageUrl,
      };
    });

    const now = new Date();
    const orderSeq = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `INV/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/RTU-${orderSeq}`;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber,
      createdAt: now.toISOString().replace('T', ' ').substring(0, 19),
      userId: user.id,
      customerName: user.name,
      customerEmail: user.email,
      customerPhone: user.phone,
      companyName: lockedAddress.companyName || user.companyName,
      userRole: user.role,
      items: orderItems,
      subtotal: totals.subtotal,
      b2bDiscount: totals.b2bDiscount,
      taxAmount: totals.taxAmount,
      totalWeightKg,
      shippingCost: totals.shippingCost,
      courierName: courier.name,
      courier,
      grandTotal: totals.grandTotal,
      shippingAddress: lockedAddress,
      locked_shipping_address_jsonb: lockedAddress,
      isImmutableAddress: true,
      noCancellation: true,
      paymentMethod: input.paymentMethod,
      paymentStatus: 'UNPAID',
      orderStatus: 'PENDING_PAYMENT',
    };

    // Deduct stock and log inventory movement
    for (const item of orderItems) {
      const prod = this.repo.getProductById(item.productId);
      if (prod) {
        const previousStock = prod.stock;
        const newStock = Math.max(0, previousStock - item.quantity);
        this.repo.saveProduct({
          ...prod,
          stock: newStock,
          totalSold: prod.totalSold + item.quantity,
        });
        this.repo.addStockLog({
          id: `log-${Date.now()}-${item.productId}`,
          timestamp: newOrder.createdAt,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          delta: -item.quantity,
          previousStock,
          newStock,
          reason: 'SALES_DEDUCTION',
          notes: `Pengurangan otomatis transaksi ${orderNumber}`,
          performedBy: 'Sistem Transaksi ACID',
        });
        this.cache.invalidateCatalogCache(prod.slug);
      }
    }

    this.repo.saveOrder(newOrder);
    this.repo.setUserCart(user.id, []);

    return newOrder;
  }

  /**
   * Enforces PRD Section 4.3: No Cancellation Policy
   */
  public cancelOrder(orderId: string): never {
    const order = this.repo.getOrderById(orderId);
    const policy = canCancelOrder(order?.orderStatus || 'PENDING_PAYMENT');
    throw new Error(policy.reason);
  }

  /**
   * GET /api/v1/orders/:id/invoice
   * Generates or returns official PT Rapha Tradindo Utama Invoice document.
   * Automatically embeds B2B company identity and immutable locked shipping address.
   */
  public generateInvoice(orderId: string): InvoiceDocument {
    const existing = this.repo.getInvoiceByOrderId(orderId);
    if (existing) {
      return existing;
    }

    const order = this.repo.getOrderById(orderId);
    if (!order) {
      throw new Error(`Pesanan dengan ID ${orderId} tidak ditemukan.`);
    }

    const lockedAddress =
      order.locked_shipping_address_jsonb ||
      lockShippingAddress(order.shippingAddress);

    const invoiceNumber = order.orderNumber.startsWith('INV/')
      ? order.orderNumber
      : `INV/2026/RTU-${order.id}`;

    const invoice: InvoiceDocument = {
      id: `inv-${order.id}`,
      orderId: order.id,
      invoiceNumber,
      orderNumber: order.orderNumber,
      issuedAt: new Date().toISOString(),
      pdfPath: `/invoices/${invoiceNumber.replace(/\//g, '-')}.pdf`,
      seller: {
        companyName: 'PT RAPHA TRADINDO UTAMA',
        npwp: '01.982.441.2-005.000',
        address: 'Kawasan Industri Pulogadung Blok III B No. 15, Jakarta Timur 13920',
        phone: '(021) 460-9988',
        email: 'sales@raphatradindo.co.id',
      },
      buyer: {
        userId: order.userId,
        name: order.customerName,
        companyName: order.companyName,
        email: order.customerEmail,
        phone: order.customerPhone,
        role: order.userRole,
        isB2B: order.userRole === 'BUSINESS_CUSTOMER',
      },
      lockedShippingAddress: lockedAddress,
      items: order.items,
      subtotal: order.subtotal,
      b2bDiscount: order.b2bDiscount,
      taxAmount: order.taxAmount,
      shippingCost: order.shippingCost,
      grandTotal: order.grandTotal,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      noCancellationPolicy:
        'Pesanan yang telah dikonfirmasi bersifat tetap (No Cancellation) dan alamat pengiriman telah dikunci permanen.',
    };

    return this.repo.saveInvoice(invoice);
  }
}

export const ordersService = new OrdersService();

