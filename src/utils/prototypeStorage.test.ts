import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getInitialPrototypeSnapshot,
  loadPrototypeState,
  resetPrototypeState,
  savePrototypeSlice,
  StorageLike,
} from './prototypeStorage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('loadPrototypeState returns default seed data when storage is empty', () => {
  const storage = createMemoryStorage();
  const state = loadPrototypeState(storage);
  assert.ok(state.products.length > 0);
  assert.ok(state.orders.length > 0);
  assert.ok(state.users.length > 0);
  assert.ok(state.stockLogs.length > 0);
  assert.equal(state.cartItems.length, 1);
});

test('savePrototypeSlice persists newly added products and orders across reloads', () => {
  const storage = createMemoryStorage();
  const initial = getInitialPrototypeSnapshot();

  const newProduct = {
    ...initial.products[0],
    id: 'prod-custom-999',
    sku: 'RTU-DEMO-999',
    name: 'Produk Baru Hasil Test Client',
  };

  const updatedProducts = [newProduct, ...initial.products];
  savePrototypeSlice('products', updatedProducts, storage);

  const reloaded = loadPrototypeState(storage);
  assert.equal(reloaded.products.length, initial.products.length + 1);
  assert.equal(reloaded.products[0].sku, 'RTU-DEMO-999');
  assert.equal(reloaded.products[0].name, 'Produk Baru Hasil Test Client');
});

test('resetPrototypeState clears custom changes and restores default seed data', () => {
  const storage = createMemoryStorage();
  savePrototypeSlice('cartItems', [], storage);
  assert.equal(loadPrototypeState(storage).cartItems.length, 0);

  const restored = resetPrototypeState(storage);
  assert.equal(restored.cartItems.length, 1);
  assert.equal(loadPrototypeState(storage).cartItems.length, 1);
});
