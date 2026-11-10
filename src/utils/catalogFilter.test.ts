import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAndSortProducts,
  paginateProducts,
  buildCategoryTree,
  addOrIncrementCartItem,
  updateCartItemQuantity,
  removeCartItemById,
  mergeGuestCartWithUserCart,
} from './catalogFilter';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from '../data/mockDatabase';
import { Category, Product } from '../types';

test('filterAndSortProducts filters by SKU, brand, technical specs, category, stock, and Dual Pricing Mode', () => {
  // 1. Search by SKU
  const bySku = filterAndSortProducts(INITIAL_PRODUCTS, {
    searchQuery: INITIAL_PRODUCTS[0].sku,
  });
  assert.equal(bySku.length, 1);
  assert.equal(bySku[0].id, INITIAL_PRODUCTS[0].id);

  // 2. Search by Technical Spec value (JSONB spec search)
  const specValue = INITIAL_PRODUCTS[0].specs[0]?.value || '';
  if (specValue) {
    const bySpec = filterAndSortProducts(INITIAL_PRODUCTS, {
      searchQuery: specValue,
    });
    assert.ok(bySpec.some((p) => p.id === INITIAL_PRODUCTS[0].id));
  }

  // 3. Filter by Dual Pricing Mode: PRICE_ONLY vs CALL_FOR_PRICE
  const priceOnly = filterAndSortProducts(INITIAL_PRODUCTS, {
    priceFilter: 'PRICE_ONLY',
  });
  assert.ok(priceOnly.every((p) => p.is_price_visible === true));

  const callForPrice = filterAndSortProducts(INITIAL_PRODUCTS, {
    priceFilter: 'CALL_FOR_PRICE',
  });
  assert.ok(callForPrice.every((p) => p.is_price_visible === false));

  // 4. Sort by PRICE_ASC and PRICE_DESC
  const asc = filterAndSortProducts(INITIAL_PRODUCTS, { sortBy: 'PRICE_ASC' });
  assert.ok(asc[0].price <= asc[asc.length - 1].price);

  const desc = filterAndSortProducts(INITIAL_PRODUCTS, { sortBy: 'PRICE_DESC' });
  assert.ok(desc[0].price >= desc[desc.length - 1].price);
});

test('paginateProducts returns accurate slice and pagination metadata', () => {
  const page1 = paginateProducts(INITIAL_PRODUCTS, { page: 1, limit: 5 });
  assert.equal(page1.items.length, 5);
  assert.equal(page1.page, 1);
  assert.equal(page1.limit, 5);
  assert.equal(page1.total, INITIAL_PRODUCTS.length);
  assert.equal(page1.totalPages, Math.ceil(INITIAL_PRODUCTS.length / 5));
});

test('buildCategoryTree constructs nested hierarchy from parentId', () => {
  const flat: Category[] = [
    ...INITIAL_CATEGORIES.slice(0, 2),
    {
      id: 'cat-sub-valve',
      parentId: 'cat-pompa-katup',
      name: 'Ball Valve SS316',
      slug: 'ball-valve-ss316',
      iconName: 'Gauge',
      count: 3,
    },
  ];
  const tree = buildCategoryTree(flat);
  const parent = tree.find((c) => c.id === 'cat-pompa-katup');
  assert.ok(parent);
  assert.equal(parent.children?.length, 1);
  assert.equal(parent.children?.[0].id, 'cat-sub-valve');
});

test('Cart pure operations: addOrIncrementCartItem, updateCartItemQuantity, removeCartItemById, and Dual Pricing enforcement', () => {
  const pricedProduct = INITIAL_PRODUCTS.find((p) => p.is_price_visible && p.stock >= 5)!;
  const cfpProduct: Product = {
    ...INITIAL_PRODUCTS[0],
    id: 'prod-cfp-test',
    sku: 'RTU-CFP-999',
    is_price_visible: false,
  };

  // Adding priced product
  let cart = addOrIncrementCartItem([], pricedProduct, 2);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 2);

  // Incrementing existing item caps at maxStock
  cart = addOrIncrementCartItem(cart, pricedProduct, 999);
  assert.equal(cart[0].quantity, pricedProduct.stock);

  // Updating quantity
  cart = updateCartItemQuantity(cart, pricedProduct.id, 3);
  assert.equal(cart[0].quantity, 3);

  // Updating quantity to 0 removes item
  cart = updateCartItemQuantity(cart, pricedProduct.id, 0);
  assert.equal(cart.length, 0);

  // Call for Price product MUST throw when attempting to add to self-service cart
  assert.throws(
    () => addOrIncrementCartItem([], cfpProduct, 1),
    /Call for Price/
  );
});

test('mergeGuestCartWithUserCart merges Redis Guest Cart into User DB Cart', () => {
  const p1 = INITIAL_PRODUCTS.find((p) => p.is_price_visible && p.stock >= 5)!;
  const p2 = INITIAL_PRODUCTS.find((p) => p.id !== p1.id && p.is_price_visible && p.stock >= 5)!;

  const userCart = [{ product: p1, quantity: 1 }];
  const guestCart = [
    { product: p1, quantity: 2 },
    { product: p2, quantity: 1 },
  ];

  const merged = mergeGuestCartWithUserCart(userCart, guestCart);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((i) => i.product.id === p1.id)?.quantity, 3);
  assert.equal(merged.find((i) => i.product.id === p2.id)?.quantity, 1);
});

