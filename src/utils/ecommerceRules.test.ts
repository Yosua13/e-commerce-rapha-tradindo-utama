import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCargoWeight,
  calculateShippingCost,
  isDigitalPaymentAllowed,
  validatePaymentMethodForTotal,
  calculateB2BDiscount,
  getEffectiveUnitPrice,
  calculateOrderTotals,
  lockShippingAddress,
  canCancelOrder,
  hasRolePermission,
  getStockStatus,
  validateAndAdjustStock,
  generateWhatsAppQuoteUrl,
  formatRupiah,
  DIGITAL_PAYMENT_MAX_LIMIT,
} from './ecommerceRules';
import { CargoCourier, ShippingAddress } from '../types';

test('calculateCargoWeight accumulates total weight in kg correctly including bundles', () => {
  const items = [
    { product: { weightKg: 12.5 }, quantity: 2 }, // 25.0 kg
    { product: { weightKg: 3.25 }, quantity: 4 }, // 13.0 kg
    { product: { weightKg: 0.5 }, quantity: 1, selectedBundle: { weightKg: 2.0 } }, // 2.0 kg (bundle overrides base)
  ];
  const total = calculateCargoWeight(items);
  assert.equal(total, 40.0);
});

test('calculateCargoWeight returns 0 for empty or negative quantity cart', () => {
  assert.equal(calculateCargoWeight([]), 0);
  assert.equal(calculateCargoWeight([{ product: { weightKg: 10 }, quantity: -3 }]), 0);
});

test('calculateShippingCost applies minimum billable weight and regional multiplier', () => {
  const courier: CargoCourier = {
    id: 'baraka',
    name: 'Baraka Kargo',
    code: 'BARAKA',
    estimatedDays: '2-3 hari',
    baseRatePerKg: 4500,
    minChargeKg: 10,
    description: 'Kargo darat Pulau Jawa & Sumatera',
  };

  // 3 kg package should be charged at 10 kg minimum
  assert.equal(calculateShippingCost(3, courier, 1.0), 45_000);

  // 15.2 kg package should be rounded up to 16 kg
  assert.equal(calculateShippingCost(15.2, courier, 1.0), 16 * 4500);

  // Regional multiplier (e.g., Sulawesi 1.5x)
  assert.equal(calculateShippingCost(10, courier, 1.5), 67_500);

  // Zero weight returns 0
  assert.equal(calculateShippingCost(0, courier, 1.0), 0);
});

test('isDigitalPaymentAllowed & validatePaymentMethodForTotal enforce Rp 10.000.000 threshold strictly', () => {
  assert.equal(isDigitalPaymentAllowed(5_000_000), true);
  assert.equal(isDigitalPaymentAllowed(DIGITAL_PAYMENT_MAX_LIMIT), true); // exactly 10jt
  assert.equal(isDigitalPaymentAllowed(10_000_001), false); // locked!

  assert.equal(validatePaymentMethodForTotal('QRIS', 10_000_000).valid, true);
  assert.equal(validatePaymentMethodForTotal('VIRTUAL_ACCOUNT', 10_000_000).valid, true);
  assert.equal(validatePaymentMethodForTotal('QRIS', 10_000_001).valid, false);
  assert.equal(validatePaymentMethodForTotal('VIRTUAL_ACCOUNT', 25_000_000).valid, false);
  assert.equal(validatePaymentMethodForTotal('BANK_TRANSFER', 25_000_000).valid, true);
  assert.equal(validatePaymentMethodForTotal('QRIS', 0).valid, false);
});

test('calculateB2BDiscount & getEffectiveUnitPrice apply 8% discount only for BUSINESS_CUSTOMER', () => {
  const subtotal = 10_000_000;
  assert.equal(calculateB2BDiscount(subtotal, 'GUEST'), 0);
  assert.equal(calculateB2BDiscount(subtotal, 'CUSTOMER'), 0);
  assert.equal(calculateB2BDiscount(subtotal, 'ADMIN'), 0);
  assert.equal(calculateB2BDiscount(subtotal, 'BUSINESS_CUSTOMER'), 800_000);

  assert.equal(getEffectiveUnitPrice(1_000_000, 'CUSTOMER', true), 1_000_000);
  assert.equal(getEffectiveUnitPrice(1_000_000, 'BUSINESS_CUSTOMER', true), 920_000);
  assert.equal(getEffectiveUnitPrice(1_000_000, 'BUSINESS_CUSTOMER', false), 0); // Call for price
});

test('calculateOrderTotals applies discount, 11% PPN and shipping cost', () => {
  const result = calculateOrderTotals(10_000_000, 800_000, 150_000, 0.11);
  assert.equal(result.subtotal, 10_000_000);
  assert.equal(result.b2bDiscount, 800_000);
  assert.equal(result.netTaxable, 9_200_000);
  assert.equal(result.taxAmount, 1_012_000);
  assert.equal(result.shippingCost, 150_000);
  assert.equal(result.grandTotal, 10_362_000);
});

test('lockShippingAddress creates an immutable frozen snapshot (PRD 4.3)', () => {
  const raw: ShippingAddress = {
    recipientName: '  Bambang Supriyadi ',
    companyName: ' PT Cikarang Steel ',
    phone: ' 08119876543 ',
    province: 'Jawa Barat',
    city: 'Kab. Bekasi',
    district: 'Cikarang Selatan',
    streetAddress: 'Jl. Industri Utama Blok A1',
    postalCode: '17530',
  };
  const locked = lockShippingAddress(raw);
  assert.equal(Object.isFrozen(locked), true);
  assert.equal(locked.recipientName, 'Bambang Supriyadi');
  assert.equal(locked.companyName, 'PT Cikarang Steel');

  // Mutating original object does not mutate locked address
  raw.streetAddress = 'Alamat Baru Diubah';
  assert.equal(locked.streetAddress, 'Jl. Industri Utama Blok A1');
});

test('canCancelOrder strictly enforces No Cancellation policy (PRD 1.1 & 4.3)', () => {
  assert.equal(canCancelOrder('PENDING_PAYMENT').allowed, false);
  assert.equal(canCancelOrder('PROCESSING').allowed, false);
  assert.equal(canCancelOrder('SHIPPED_CARGO').allowed, false);
  assert.ok(canCancelOrder('PAID').reason.includes('No Cancellation'));
});

test('hasRolePermission enforces 6-tier RBAC permissions accurately (PRD Section 3)', () => {
  // GUEST can browse and add to cart, but CANNOT checkout
  assert.equal(hasRolePermission('GUEST', 'BROWSE_CATALOG'), true);
  assert.equal(hasRolePermission('GUEST', 'ADD_TO_CART'), true);
  assert.equal(hasRolePermission('GUEST', 'CHECKOUT_ORDER'), false);

  // CUSTOMER can checkout, but cannot view B2B pricing or manage catalog
  assert.equal(hasRolePermission('CUSTOMER', 'CHECKOUT_ORDER'), true);
  assert.equal(hasRolePermission('CUSTOMER', 'VIEW_B2B_PRICING'), false);
  assert.equal(hasRolePermission('CUSTOMER', 'MANAGE_CATALOG_CRUD'), false);

  // BUSINESS_CUSTOMER gets B2B pricing
  assert.equal(hasRolePermission('BUSINESS_CUSTOMER', 'VIEW_B2B_PRICING'), true);

  // SALES can verify transfers & input resi, but cannot CRUD catalog
  assert.equal(hasRolePermission('SALES', 'VERIFY_BANK_TRANSFER'), true);
  assert.equal(hasRolePermission('SALES', 'INPUT_CARGO_RESI'), true);
  assert.equal(hasRolePermission('SALES', 'MANAGE_CATALOG_CRUD'), false);

  // ADMIN can CRUD catalog & upgrade B2B users
  assert.equal(hasRolePermission('ADMIN', 'MANAGE_CATALOG_CRUD'), true);
  assert.equal(hasRolePermission('ADMIN', 'UPGRADE_B2B_USER'), true);

  // MANAGER can approve large transactions & view analytics
  assert.equal(hasRolePermission('MANAGER', 'APPROVE_LARGE_TRANSACTION'), true);
  assert.equal(hasRolePermission('MANAGER', 'VIEW_SALES_ANALYTICS'), true);
});

test('getStockStatus & validateAndAdjustStock enforce inventory boundaries', () => {
  assert.equal(getStockStatus(0, 10).status, 'OUT_OF_STOCK');
  assert.equal(getStockStatus(5, 10).status, 'LOW_STOCK');
  assert.equal(getStockStatus(15, 10).status, 'HEALTHY');

  assert.deepEqual(validateAndAdjustStock(10, 5), { valid: true, newStock: 15 });
  assert.deepEqual(validateAndAdjustStock(10, -4), { valid: true, newStock: 6 });
  assert.equal(validateAndAdjustStock(5, -6).valid, false);
});

test('generateWhatsAppQuoteUrl & formatRupiah format strings properly', () => {
  const url = generateWhatsAppQuoteUrl(
    { name: 'Pompa Sentrifugal 5.5kW', sku: 'RTU-PUMP-550', brand: 'Ebara', slug: 'pompa-ebara' },
    '0812-8000-9988'
  );
  assert.ok(url.startsWith('https://wa.me/081280009988?text='));
  assert.ok(url.includes('RTU-PUMP-550'));
  assert.ok(formatRupiah(1500000).includes('1.500.000'));
});
