import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSalesAnalytics,
  filterAdminOrders,
  serializeProductsToCsv,
  parseCatalogCsvToProducts,
  validatePasswordChange,
  validateAddressInput,
  resolveProductDetailState,
  calculateInventorySummary,
  filterInventoryProducts,
} from './adminAndProfileOps';
import { INITIAL_CATEGORIES, INITIAL_ORDERS, INITIAL_PRODUCTS } from '../data/mockDatabase';

test('calculateSalesAnalytics computes revenue, AOV, cargo tonnage, B2B share, and top SKUs in single pass', () => {
  const summary = calculateSalesAnalytics(INITIAL_ORDERS, INITIAL_PRODUCTS, 3);
  assert.equal(summary.totalOrdersCount, INITIAL_ORDERS.length);
  assert.ok(summary.totalRevenue > 0);
  assert.ok(summary.averageOrderValue > 0);
  assert.ok(summary.totalCargoWeightKg > 0);
  assert.ok(summary.b2bRatioPercent >= 0 && summary.b2bRatioPercent <= 100);
  assert.equal(summary.topProducts.length, 3);
});

test('filterAdminOrders filters by status and invoice/customer/company search query', () => {
  const all = filterAdminOrders(INITIAL_ORDERS, 'ALL', '');
  assert.equal(all.length, INITIAL_ORDERS.length);

  const byInvoice = filterAdminOrders(INITIAL_ORDERS, 'ALL', INITIAL_ORDERS[0].orderNumber);
  assert.equal(byInvoice.length, 1);
  assert.equal(byInvoice[0].id, INITIAL_ORDERS[0].id);

  const shippedOnly = filterAdminOrders(INITIAL_ORDERS, 'SHIPPED_CARGO', '');
  assert.ok(shippedOnly.every((o) => o.orderStatus === 'SHIPPED_CARGO'));
});

test('serializeProductsToCsv & parseCatalogCsvToProducts round-trip CSV batch catalog data', () => {
  const sample = INITIAL_PRODUCTS.slice(0, 2);
  const csv = serializeProductsToCsv(sample);
  assert.ok(csv.startsWith('SKU,Nama Produk,Kategori,Harga,HargaTampil,Stok,BeratKg,Brand\n'));

  const parsed = parseCatalogCsvToProducts(csv, INITIAL_CATEGORIES);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].sku, sample[0].sku);
  assert.equal(parsed[0].price, sample[0].price);
  assert.equal(parsed[1].sku, sample[1].sku);
});

test('validatePasswordChange & validateAddressInput validate profile forms accurately', () => {
  assert.equal(validatePasswordChange('', 'newpass123', 'newpass123').valid, false);
  assert.equal(validatePasswordChange('old', 'short', 'short').valid, false);
  assert.equal(validatePasswordChange('old', 'newpass123', 'mismatch').valid, false);
  assert.equal(validatePasswordChange('oldpass', 'newpass123', 'newpass123').valid, true);

  assert.equal(
    validateAddressInput({ recipientName: 'Budi', streetAddress: '', city: 'Jakarta' }).valid,
    false
  );
  assert.equal(
    validateAddressInput({
      recipientName: 'Budi',
      streetAddress: 'Jl. Industri No. 1',
      city: 'Jakarta',
    }).valid,
    true
  );
});

test('resolveProductDetailState resolves bundle pricing, weight, stock, and deduplicated gallery', () => {
  const product = INITIAL_PRODUCTS[0];
  const secondBundle = product.bundles?.[1];
  const resolved = resolveProductDetailState(product, secondBundle?.id);

  assert.ok(resolved.galleryImages.length > 0);
  if (secondBundle) {
    assert.equal(resolved.basePrice, secondBundle.price);
    assert.equal(resolved.weightKg, secondBundle.weightKg);
  }
});

test('calculateInventorySummary & filterInventoryProducts compute stock KPIs and filter SKUs in single pass', () => {
  const kpi = calculateInventorySummary(INITIAL_PRODUCTS);
  assert.equal(kpi.totalSKUs, INITIAL_PRODUCTS.length);
  assert.equal(
    kpi.outOfStockCount + kpi.lowStockCount + kpi.healthyCount,
    INITIAL_PRODUCTS.length
  );
  assert.ok(kpi.totalAssetValuation > 0);

  const outOfStockItems = filterInventoryProducts(INITIAL_PRODUCTS, 'OUT_OF_STOCK', '');
  assert.equal(outOfStockItems.length, kpi.outOfStockCount);

  const healthyItems = filterInventoryProducts(INITIAL_PRODUCTS, 'HEALTHY', '');
  assert.equal(healthyItems.length, kpi.healthyCount);
});


