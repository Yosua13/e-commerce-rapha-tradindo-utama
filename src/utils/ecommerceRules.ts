import { CargoCourier, OrderStatus, PaymentMethod, ShippingAddress, UserRole } from '../types';

/**
 * Calculates accumulated cargo weight in kilograms for items.
 */
export function calculateCargoWeight(
  items: Array<{ product: { weightKg: number }; quantity: number; selectedBundle?: { weightKg: number } }>
): number {
  if (!items || items.length === 0) return 0;
  const rawTotal = items.reduce((sum, item) => {
    const weight = Number(item.selectedBundle?.weightKg ?? item.product?.weightKg) || 0;
    const qty = Math.max(0, Number(item.quantity) || 0);
    return sum + weight * qty;
  }, 0);
  // Round to 2 decimal places
  return Math.round(rawTotal * 100) / 100;
}

/**
 * Calculates shipping cost based on billed weight, courier base rate, and regional multiplier.
 */
export function calculateShippingCost(
  weightKg: number,
  courier: CargoCourier,
  regionalMultiplier: number = 1.0
): number {
  if (weightKg <= 0 || !courier) return 0;
  const safeMultiplier = regionalMultiplier > 0 ? regionalMultiplier : 1.0;
  const billableWeight = Math.max(courier.minChargeKg, Math.ceil(weightKg));
  const calculated = billableWeight * courier.baseRatePerKg * safeMultiplier;
  return Math.round(calculated);
}

/**
 * PDF Business Rule 4.4:
 * Grand Total <= Rp 10.000.000 -> Digital payments (QRIS, VA) allowed.
 * Grand Total > Rp 10.000.000 -> Digital payments locked, must use Manual Bank Transfer.
 */
export const DIGITAL_PAYMENT_MAX_LIMIT = 10_000_000;

export function isDigitalPaymentAllowed(grandTotal: number): boolean {
  return grandTotal <= DIGITAL_PAYMENT_MAX_LIMIT;
}

/**
 * Validates whether a chosen payment method is permitted for the given grand total.
 */
export function validatePaymentMethodForTotal(
  paymentMethod: PaymentMethod,
  grandTotal: number
): { valid: boolean; error?: string } {
  if (grandTotal <= 0) {
    return { valid: false, error: 'Total tagihan harus lebih besar dari Rp 0' };
  }
  if (!isDigitalPaymentAllowed(grandTotal) && paymentMethod !== 'BANK_TRANSFER') {
    return {
      valid: false,
      error: `Transaksi di atas Rp 10.000.000 wajib menggunakan metode Transfer Bank manual (Grand Total: ${formatRupiah(grandTotal)})`,
    };
  }
  return { valid: true };
}

/**
 * Calculate B2B enterprise tier discount (8% wholesale savings for BUSINESS_CUSTOMER)
 */
export function calculateB2BDiscount(subtotal: number, role: UserRole): number {
  if (subtotal <= 0) return 0;
  if (role === 'BUSINESS_CUSTOMER') {
    return Math.round(subtotal * 0.08); // 8% wholesale discount
  }
  return 0;
}

/**
 * Computes unit price taking into account Dual Pricing Mode and B2B role.
 */
export function getEffectiveUnitPrice(
  basePrice: number,
  role: UserRole,
  isPriceVisible: boolean = true
): number {
  if (!isPriceVisible || basePrice <= 0) return 0;
  if (role === 'BUSINESS_CUSTOMER') {
    return Math.round(basePrice * 0.92);
  }
  return basePrice;
}

/**
 * Calculates complete order totals including PPN (11% Indonesia standard)
 */
export function calculateOrderTotals(
  subtotal: number,
  b2bDiscount: number,
  shippingCost: number,
  taxRate: number = 0.11
): {
  subtotal: number;
  b2bDiscount: number;
  netTaxable: number;
  taxAmount: number;
  shippingCost: number;
  grandTotal: number;
} {
  const safeSubtotal = Math.max(0, subtotal);
  const safeDiscount = Math.min(safeSubtotal, Math.max(0, b2bDiscount));
  const netTaxable = safeSubtotal - safeDiscount;
  const taxAmount = Math.round(netTaxable * Math.max(0, taxRate));
  const safeShipping = Math.max(0, shippingCost);
  const grandTotal = netTaxable + taxAmount + safeShipping;

  return {
    subtotal: safeSubtotal,
    b2bDiscount: safeDiscount,
    netTaxable,
    taxAmount,
    shippingCost: safeShipping,
    grandTotal,
  };
}

/**
 * PRD Section 4.3: Immutable Shipping Address
 * Clones and freezes the shipping address so profile modifications cannot alter confirmed orders.
 */
export function lockShippingAddress(address: ShippingAddress): Readonly<ShippingAddress> {
  const snapshot: ShippingAddress = {
    recipientName: String(address.recipientName || '').trim(),
    companyName: address.companyName ? String(address.companyName).trim() : undefined,
    phone: String(address.phone || '').trim(),
    province: String(address.province || '').trim(),
    city: String(address.city || '').trim(),
    district: String(address.district || '').trim(),
    streetAddress: String(address.streetAddress || '').trim(),
    postalCode: String(address.postalCode || '').trim(),
    label: address.label,
    lat: address.lat,
    lng: address.lng,
    note: address.note,
  };
  return Object.freeze(snapshot);
}

/**
 * PRD Section 1.1 & 4.3: No Cancellation Policy
 * Once an order is created/confirmed, customers cannot self-cancel it.
 */
export function canCancelOrder(_status: OrderStatus): {
  allowed: boolean;
  reason: string;
} {
  return {
    allowed: false,
    reason: 'Sesuai kebijakan PT Rapha Tradindo Utama (No Cancellation Policy), pesanan yang telah dikonfirmasi tidak dapat dibatalkan dan alamat pengiriman telah dikunci permanen.',
  };
}

/**
 * PRD Section 3: 6-Tier Role-Based Access Control (RBAC)
 */
export type SystemPermission =
  | 'BROWSE_CATALOG'
  | 'ADD_TO_CART'
  | 'CHECKOUT_ORDER'
  | 'VIEW_B2B_PRICING'
  | 'VIEW_SALES_LEADS'
  | 'VERIFY_BANK_TRANSFER'
  | 'INPUT_CARGO_RESI'
  | 'MANAGE_CATALOG_CRUD'
  | 'UPGRADE_B2B_USER'
  | 'APPROVE_LARGE_TRANSACTION'
  | 'VIEW_SALES_ANALYTICS';

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<SystemPermission>> = {
  GUEST: new Set(['BROWSE_CATALOG', 'ADD_TO_CART']),
  CUSTOMER: new Set(['BROWSE_CATALOG', 'ADD_TO_CART', 'CHECKOUT_ORDER']),
  BUSINESS_CUSTOMER: new Set([
    'BROWSE_CATALOG',
    'ADD_TO_CART',
    'CHECKOUT_ORDER',
    'VIEW_B2B_PRICING',
  ]),
  SALES: new Set([
    'BROWSE_CATALOG',
    'VIEW_SALES_LEADS',
    'VERIFY_BANK_TRANSFER',
    'INPUT_CARGO_RESI',
  ]),
  ADMIN: new Set([
    'BROWSE_CATALOG',
    'ADD_TO_CART',
    'CHECKOUT_ORDER',
    'VIEW_SALES_LEADS',
    'VERIFY_BANK_TRANSFER',
    'INPUT_CARGO_RESI',
    'MANAGE_CATALOG_CRUD',
    'UPGRADE_B2B_USER',
    'VIEW_SALES_ANALYTICS',
  ]),
  MANAGER: new Set([
    'BROWSE_CATALOG',
    'VIEW_SALES_LEADS',
    'VERIFY_BANK_TRANSFER',
    'INPUT_CARGO_RESI',
    'UPGRADE_B2B_USER',
    'APPROVE_LARGE_TRANSACTION',
    'VIEW_SALES_ANALYTICS',
  ]),
};

export function hasRolePermission(role: UserRole, permission: SystemPermission): boolean {
  const perms = ROLE_PERMISSIONS[role];
  return perms ? perms.has(permission) : false;
}

/**
 * Evaluates intuitive inventory status
 */
export type StockLevel = 'OUT_OF_STOCK' | 'LOW_STOCK' | 'HEALTHY';

export function getStockStatus(
  stock: number,
  minStockAlert: number = 10
): {
  status: StockLevel;
  label: string;
  badgeClass: string;
} {
  if (stock <= 0) {
    return {
      status: 'OUT_OF_STOCK',
      label: 'Habis (0)',
      badgeClass: 'text-red-700 bg-red-50 border-red-200',
    };
  }
  if (stock <= minStockAlert) {
    return {
      status: 'LOW_STOCK',
      label: `Menipis (${stock})`,
      badgeClass: 'text-amber-700 bg-amber-50 border-amber-200',
    };
  }
  return {
    status: 'HEALTHY',
    label: `Tersedia (${stock})`,
    badgeClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  };
}

/**
 * Stock adjustment validator preventing negative stock balances
 */
export function validateAndAdjustStock(
  currentStock: number,
  delta: number
): {
  valid: boolean;
  newStock: number;
  error?: string;
} {
  const targetStock = currentStock + delta;
  if (targetStock < 0) {
    return {
      valid: false,
      newStock: currentStock,
      error: `Stok tidak mencukupi (saat ini: ${currentStock}, pengurangan: ${Math.abs(delta)})`,
    };
  }
  return {
    valid: true,
    newStock: targetStock,
  };
}

/**
 * Generates direct WhatsApp quotation inquiry link for Call-for-Price products
 */
export function generateWhatsAppQuoteUrl(
  product: { name: string; sku: string; brand: string; slug?: string },
  companyPhone: string = '6281280009988',
  productUrl?: string
): string {
  const cleanPhone = companyPhone.replace(/\D/g, '');
  const urlLine = productUrl
    ? `\n- URL: ${productUrl}`
    : product.slug
      ? `\n- Katalog: https://raphatradindo.co.id/products/${product.slug}`
      : '';
  const message = `Halo Sales PT Rapha Tradindo Utama,\nSaya tertarik dan ingin menanyakan penawaran harga & ketersediaan stok untuk:\n- SKU: ${product.sku}\n- Produk: ${product.name}\n- Brand: ${product.brand}${urlLine}\n\nMohon informasi ketersediaan unit dan surat penawaran resminya. Terima kasih.`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Format currency in Indonesian Rupiah (IDR) — reuses singleton Intl.NumberFormat instance to save memory & CPU!
 */
export function formatRupiah(amount: number): string {
  return rupiahFormatter.format(amount);
}
