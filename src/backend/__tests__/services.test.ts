import test from 'node:test';
import assert from 'node:assert/strict';
import { RedisCacheEngine } from '../cache/redisCache';
import { DatabaseRepository } from '../db/repository';
import { CatalogService } from '../modules/catalog/catalog.service';
import { AuthService } from '../modules/auth/auth.service';
import { OrdersService } from '../modules/orders/orders.service';
import { PaymentsService } from '../modules/payments/payments.service';
import { ShippingService } from '../modules/shipping/shipping.service';
import { AdminService } from '../modules/admin/admin.service';

function createTestContainer() {
  const repo = new DatabaseRepository();
  const cache = new RedisCacheEngine(500);
  const catalog = new CatalogService(repo, cache);
  const auth = new AuthService(repo, cache);
  const orders = new OrdersService(repo, cache);
  const payments = new PaymentsService(repo, cache, orders);
  const shipping = new ShippingService(repo, cache);
  const admin = new AdminService(repo, cache, orders);
  return { repo, cache, catalog, auth, orders, payments, shipping, admin };
}

test('Module 1 (CatalogService): serves categories, product list, and Dual Pricing Mode from Redis', async () => {
  const { repo, catalog } = createTestContainer();

  // Categories tree: Miss then Hit
  const catMiss = await catalog.getCategoriesTree();
  assert.equal(catMiss.cacheHit, false);
  const queriesAfterMiss = repo.getDbQueryCount();

  const catHit = await catalog.getCategoriesTree();
  assert.equal(catHit.cacheHit, true);
  assert.equal(repo.getDbQueryCount(), queriesAfterMiss); // 0 physical DB queries on hit!

  // Product list: Miss then Hit
  const listMiss = await catalog.listProducts({ searchQuery: 'Valve', page: 1, limit: 10 });
  assert.equal(listMiss.cacheHit, false);
  assert.ok(listMiss.data.items.length > 0);

  const listHit = await catalog.listProducts({ searchQuery: 'Valve', page: 1, limit: 10 });
  assert.equal(listHit.cacheHit, true);

  // Dual Pricing Mode check
  const allProducts = repo.getAllProducts();
  const directPriceProduct = allProducts.find((p) => p.is_price_visible)!;
  const cfpProduct = allProducts.find((p) => !p.is_price_visible)!;

  const directDetail = await catalog.getProductBySlug(directPriceProduct.slug);
  assert.equal(directDetail.data?.pricingMode, 'DIRECT_PRICE');
  assert.equal(directDetail.data?.canAddToCart, true);

  const cfpDetail = await catalog.getProductBySlug(cfpProduct.slug);
  assert.equal(cfpDetail.data?.pricingMode, 'CALL_FOR_PRICE');
  assert.equal(cfpDetail.data?.canAddToCart, false);
  assert.ok(cfpDetail.data?.whatsAppQuoteUrl?.startsWith('https://wa.me/'));
});

test('Module 2 (AuthService): registers user as CUSTOMER, migrates Guest Redis Cart, and syncs Admin B2B upgrade in Redis', () => {
  const { repo, orders, auth } = createTestContainer();
  const guestSessionId = 'guest-sess-abc';
  const pricedProd = repo.getAllProducts().find((p) => p.is_price_visible)!;

  // 1. Guest adds item to Redis cart (0 DB user cart records)
  const guestCartRes = orders.upsertCartItem(
    { guestSessionId },
    pricedProd.id,
    3
  );
  assert.equal(guestCartRes.storageLayer, 'REDIS_GUEST');
  assert.equal(guestCartRes.items.length, 1);

  // 2. Guest registers -> role starts as CUSTOMER & guest cart automatically migrates to PostgreSQL
  const reg = auth.register({
    name: 'Ir. Anton Wijaya',
    email: 'anton@mandiriteknik.co.id',
    phone: '081299887766',
    companyName: 'PT Mandiri Teknik Nusantara',
    guestSessionId,
  });
  assert.equal(reg.user.role, 'CUSTOMER');
  assert.equal(reg.guestCartMigrated, true);
  assert.equal(reg.migratedCartItems.length, 1);
  assert.equal(reg.migratedCartItems[0].quantity, 3);

  // Guest Redis key is cleaned up after migration
  assert.equal(orders.getCart({ guestSessionId }).items.length, 0);

  // 3. Admin upgrades user to BUSINESS_CUSTOMER -> Redis session updates immediately without re-login!
  const upgrade = auth.upgradeUserRole('ADMIN', reg.user.id, 'BUSINESS_CUSTOMER');
  assert.equal(upgrade.user.role, 'BUSINESS_CUSTOMER');
  assert.equal(upgrade.redisSessionSynced, true);

  const sessionCheck = auth.getSession(reg.user.id);
  assert.equal(sessionCheck.fromCache, true);
  assert.equal(sessionCheck.user?.role, 'BUSINESS_CUSTOMER');

  // Non-admin cannot upgrade user roles
  assert.throws(
    () => auth.upgradeUserRole('CUSTOMER', reg.user.id, 'BUSINESS_CUSTOMER'),
    /Akses ditolak/
  );
});

test('Module 3 (OrdersService): enforces Checkout Auth Gate, Immutable Shipping Address, No Cancellation, and Invoice Generation', () => {
  const { repo, orders } = createTestContainer();
  const prod = repo.getAllProducts().find((p) => p.is_price_visible && p.price < 1_000_000)!;

  // 1. Checkout Auth Gate blocks unauthenticated Guest
  assert.throws(
    () =>
      orders.checkout({
        userId: undefined,
        courierId: 'baraka',
        paymentMethod: 'QRIS',
        shippingAddress: {
          recipientName: 'Guest',
          phone: '08123456',
          province: 'DKI Jakarta',
          city: 'Jakarta Utara',
          district: 'Tanjung Priok',
          streetAddress: 'Jl. Test 1',
          postalCode: '14320',
        },
        items: [{ product: prod, quantity: 1 }],
      }),
    /Checkout Auth Gate/
  );

  // 2. Authenticated B2B User Checkout locks shipping address immutably
  const mutableAddress = {
    recipientName: 'Bambang Supriyadi',
    companyName: 'PT Cikarang Steel Perkasa',
    phone: '08119876543',
    province: 'Jawa Barat',
    city: 'Kab. Bekasi',
    district: 'Cikarang Selatan',
    streetAddress: 'Jl. Industri Utama Blok C No. 12',
    postalCode: '17530',
  };

  const order = orders.checkout({
    userId: 'usr-002', // BUSINESS_CUSTOMER
    courierId: 'baraka',
    paymentMethod: 'QRIS',
    shippingAddress: mutableAddress,
    items: [{ product: prod, quantity: 2 }],
  });

  assert.equal(order.isImmutableAddress, true);
  assert.equal(order.noCancellation, true);
  assert.ok(order.b2bDiscount > 0); // 8% B2B discount applied
  assert.equal(Object.isFrozen(order.locked_shipping_address_jsonb), true);

  // Mutating caller's address object after checkout does NOT change order's locked address
  mutableAddress.streetAddress = 'Jl. Palsu Diubah Setelah Checkout';
  assert.equal(
    order.locked_shipping_address_jsonb?.streetAddress,
    'Jl. Industri Utama Blok C No. 12'
  );

  // 3. No Cancellation Policy enforced
  assert.throws(() => orders.cancelOrder(order.id), /No Cancellation/);

  // 4. Official Invoice generation includes B2B company name & locked shipping address
  const invoice = orders.generateInvoice(order.id);
  assert.equal(invoice.buyer.isB2B, true);
  assert.equal(invoice.buyer.companyName, 'PT Cikarang Steel Perkasa');
  assert.equal(
    invoice.lockedShippingAddress.streetAddress,
    'Jl. Industri Utama Blok C No. 12'
  );
});

test('Module 4 (PaymentsService): enforces Rule Rp 10 Juta and Redis 10s Idempotency Lock', () => {
  const { repo, orders, payments } = createTestContainer();
  const expensiveProduct = {
    ...repo.getAllProducts()[0],
    id: 'prod-expensive-turbine',
    sku: 'RTU-TURB-900',
    price: 15_000_000, // > 10 Juta!
    is_price_visible: true,
    stock: 10,
  };
  repo.saveProduct(expensiveProduct);

  // Trying to checkout > 10 Juta with QRIS is blocked immediately at checkout validation
  assert.throws(
    () =>
      orders.checkout({
        userId: 'usr-003',
        courierId: 'baraka',
        paymentMethod: 'QRIS',
        shippingAddress: {
          recipientName: 'Hendra',
          phone: '081233445566',
          province: 'DKI Jakarta',
          city: 'Jakarta Utara',
          district: 'Tanjung Priok',
          streetAddress: 'Jl. Pelabuhan 44',
          postalCode: '14320',
        },
        items: [{ product: expensiveProduct, quantity: 1 }],
      }),
    /wajib menggunakan metode Transfer Bank manual/
  );

  // Checkout > 10 Juta with BANK_TRANSFER succeeds
  const largeOrder = orders.checkout({
    userId: 'usr-003',
    courierId: 'baraka',
    paymentMethod: 'BANK_TRANSFER',
    shippingAddress: {
      recipientName: 'Hendra',
      phone: '081233445566',
      province: 'DKI Jakarta',
      city: 'Jakarta Utara',
      district: 'Tanjung Priok',
      streetAddress: 'Jl. Pelabuhan 44',
      postalCode: '14320',
    },
    items: [{ product: expensiveProduct, quantity: 1 }],
  });

  // Attempting createDigitalPayment on order > 10 Juta is rejected!
  assert.throws(
    () => payments.createDigitalPayment(largeOrder.id, 'VIRTUAL_ACCOUNT'),
    /Opsi QRIS\/Virtual Account dikunci/
  );

  // Upload manual transfer proof for order > 10 Juta
  const withProof = payments.uploadTransferProof(
    largeOrder.id,
    'https://storage.raphatradindo.co.id/proofs/bca-transfer-15jt.jpg'
  );
  assert.equal(withProof.paymentStatus, 'AWAITING_VERIFICATION');

  // Small order <= 10 Juta allows digital payment and enforces Redis Idempotency Lock
  const smallProd = repo.getAllProducts().find((p) => p.is_price_visible && p.price < 1_000_000)!;
  const smallOrder = orders.checkout({
    userId: 'usr-003',
    courierId: 'baraka',
    paymentMethod: 'QRIS',
    shippingAddress: {
      recipientName: 'Hendra',
      phone: '081233445566',
      province: 'DKI Jakarta',
      city: 'Jakarta Utara',
      district: 'Tanjung Priok',
      streetAddress: 'Jl. Pelabuhan 44',
      postalCode: '14320',
    },
    items: [{ product: smallProd, quantity: 1 }],
  });

  const digitalRes = payments.createDigitalPayment(smallOrder.id, 'QRIS');
  assert.equal(digitalRes.paymentMethod, 'QRIS');

  // Second consecutive click within 10s is blocked by Redis Idempotency Lock!
  assert.throws(
    () => payments.createDigitalPayment(smallOrder.id, 'QRIS'),
    /Idempotency Lock aktif/
  );

  // Payment Webhook marks order PAID and auto-issues Invoice; duplicate webhook is idempotently skipped!
  const webhook1 = payments.processWebhook({
    orderId: smallOrder.id,
    status: 'SUCCESS',
  });
  assert.equal(webhook1.idempotentSkip, false);
  assert.equal(webhook1.order.paymentStatus, 'PAID');
  assert.ok(webhook1.invoice?.invoiceNumber);

  const webhook2 = payments.processWebhook({
    orderId: smallOrder.id,
    status: 'SUCCESS',
  });
  assert.equal(webhook2.idempotentSkip, true);
});

test('Module 5 (ShippingService) & Module 6 (AdminService): Redis cargo rate caching, Auto Cache Invalidation, and Transfer Verification', async () => {
  const { catalog, shipping, admin, orders, repo } = createTestContainer();

  // 1. Shipping locations & heavy cargo rate calculation cached in Redis
  const locMiss = await shipping.getLocations();
  assert.equal(locMiss.cacheHit, false);
  const locHit = await shipping.getLocations();
  assert.equal(locHit.cacheHit, true);

  const rateMiss = await shipping.calculateRates({
    province: 'Jawa Timur',
    city: 'Surabaya',
    weightKg: 85,
  });
  assert.equal(rateMiss.cacheHit, false);
  assert.ok(rateMiss.data.quotes.length >= 4);

  const rateHit = await shipping.calculateRates({
    province: 'Jawa Timur',
    city: 'Surabaya',
    weightKg: 85,
  });
  assert.equal(rateHit.cacheHit, true);

  // 2. Admin Product Update automatically invalidates Redis Catalog Cache
  const targetProd = repo.getAllProducts()[0];
  await catalog.getProductBySlug(targetProd.slug); // Warm up cache
  const hitBeforeEdit = await catalog.getProductBySlug(targetProd.slug);
  assert.equal(hitBeforeEdit.cacheHit, true);

  const editRes = admin.upsertProduct('ADMIN', {
    ...targetProd,
    price: targetProd.price + 50_000,
  });
  assert.ok(editRes.invalidatedCacheKeys >= 1);

  const missAfterEdit = await catalog.getProductBySlug(targetProd.slug);
  assert.equal(missAfterEdit.cacheHit, false); // Cache was invalidated!
  assert.equal(missAfterEdit.data?.product.price, targetProd.price + 50_000);

  // 3. Bulk Import SKUs
  const bulkRes = admin.bulkImportProducts('ADMIN', [
    {
      sku: 'RTU-BULK-001',
      name: 'Pressure Transmitter 4-20mA Explosion Proof',
      categoryId: 'cat-instrumen',
      price: 3_400_000,
      is_price_visible: true,
      weightKg: 1.5,
      stock: 20,
    },
  ]);
  assert.equal(bulkRes.importedCount, 1);

  // 4. Verify Bank Transfer & Input Cargo Tracking Number
  const existingOrder = repo.getAllOrders()[0];
  const verifyRes = admin.verifyBankTransfer('ADMIN', existingOrder.id, 'Budi Santoso');
  assert.equal(verifyRes.order.paymentStatus, 'PAID');
  assert.equal(verifyRes.order.orderStatus, 'PROCESSING');
  assert.ok(verifyRes.invoice.invoiceNumber);

  const shippedOrder = admin.updateCargoTracking(
    'SALES',
    existingOrder.id,
    'DAKOTA-JKT-998877'
  );
  assert.equal(shippedOrder.orderStatus, 'SHIPPED_CARGO');
  assert.equal(shippedOrder.cargoTrackingNumber, 'DAKOTA-JKT-998877');
});

