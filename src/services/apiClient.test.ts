import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ClientMemoryCache,
  getOrCreateGuestSessionId,
  buildApiHeaders,
  checkCheckoutAuthGate,
  fetchCatalogProducts,
  fetchCategoriesTree,
} from './apiClient';
import { User } from '../types';

test('ClientMemoryCache enforces bounded LRU eviction and prefix invalidation', () => {
  const cache = new ClientMemoryCache(3);
  cache.set('catalog:1', 'A', 60);
  cache.set('catalog:2', 'B', 60);
  cache.set('catalog:3', 'C', 60);

  // Access catalog:1 so catalog:2 becomes oldest LRU
  assert.equal(cache.get('catalog:1'), 'A');

  // Insert 4th item -> should evict catalog:2
  cache.set('other:4', 'D', 60);
  assert.equal(cache.size(), 3);
  assert.equal(cache.get('catalog:2'), null);
  assert.equal(cache.get('catalog:1'), 'A');

  // Prefix invalidation
  const removed = cache.invalidatePrefix('catalog:');
  assert.equal(removed, 2);
  assert.equal(cache.get('other:4'), 'D');
});

test('getOrCreateGuestSessionId & buildApiHeaders manage guest and user headers', () => {
  const mockStorageMap = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mockStorageMap.get(k) || null,
    setItem: (k: string, v: string) => mockStorageMap.set(k, v),
  };

  const sessionId1 = getOrCreateGuestSessionId(mockStorage);
  const sessionId2 = getOrCreateGuestSessionId(mockStorage);
  assert.equal(sessionId1, sessionId2);
  assert.ok(sessionId1.startsWith('guest-'));

  const guestHeaders = buildApiHeaders({ role: 'GUEST', guestSessionId: sessionId1 });
  assert.equal(guestHeaders['x-session-id'], sessionId1);
  assert.equal(guestHeaders['x-user-id'], undefined);

  const userHeaders = buildApiHeaders({
    userId: 'usr-002',
    role: 'BUSINESS_CUSTOMER',
    guestSessionId: sessionId1,
  });
  assert.equal(userHeaders['x-user-id'], 'usr-002');
  assert.equal(userHeaders['x-actor-role'], 'BUSINESS_CUSTOMER');
});

test('checkCheckoutAuthGate blocks Guest and allows authenticated Customers (PRD 4.2)', () => {
  assert.equal(checkCheckoutAuthGate(null).allowed, false);
  assert.equal(checkCheckoutAuthGate(undefined).allowed, false);

  const guestUser: User = {
    id: '',
    name: 'Guest',
    email: '',
    phone: '',
    role: 'GUEST',
    isBusinessApproved: false,
  };
  const gateGuest = checkCheckoutAuthGate(guestUser);
  assert.equal(gateGuest.allowed, false);
  assert.equal(gateGuest.requiresLogin, true);

  const b2bUser: User = {
    id: 'usr-002',
    name: 'Bambang',
    email: 'bambang@company.co.id',
    phone: '08119876543',
    role: 'BUSINESS_CUSTOMER',
    isBusinessApproved: true,
  };
  const gateB2B = checkCheckoutAuthGate(b2bUser);
  assert.equal(gateB2B.allowed, true);
  assert.equal(gateB2B.requiresLogin, false);
});

test('fetchCatalogProducts & fetchCategoriesTree use L1 cache and fallback cleanly', async () => {
  const res = await fetchCatalogProducts({ limit: 4 }, async () => {
    throw new Error('Network offline simulation');
  });
  assert.equal(res.items.length, 4);
  assert.ok(res.total > 0);

  const cats = await fetchCategoriesTree(async () => {
    throw new Error('Network offline simulation');
  });
  assert.ok(cats.length > 0);
});

