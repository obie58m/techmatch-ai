import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cartCount, cartTotal, createCartStore } from '../src/state/cartStore.ts';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    raw: data,
  };
}

test('the cart adds, merges, updates and removes lines and notifies subscribers', () => {
  const cart = createCartStore();
  let notified = 0;
  const unsubscribe = cart.subscribe(() => (notified += 1));

  assert.ok(cart.add('mouse-orbis-click-m2').ok);
  assert.ok(cart.add('mouse-orbis-click-m2', 2).ok);
  assert.ok(cart.add('kb-keyvale-k75-pro').ok);
  assert.deepEqual(cart.getSnapshot(), [
    { productId: 'mouse-orbis-click-m2', quantity: 3 },
    { productId: 'kb-keyvale-k75-pro', quantity: 1 },
  ]);
  assert.equal(cartCount(cart.getSnapshot()), 4);
  assert.equal(cartTotal(cart.getSnapshot()), 3 * 24 + 159);

  cart.setQuantity('mouse-orbis-click-m2', 1);
  cart.setQuantity('kb-keyvale-k75-pro', 0);
  assert.deepEqual(cart.getSnapshot(), [{ productId: 'mouse-orbis-click-m2', quantity: 1 }]);
  cart.remove('mouse-orbis-click-m2');
  assert.deepEqual(cart.getSnapshot(), []);
  assert.equal(notified, 6);
  unsubscribe();
});

test('the cart refuses unknown, out-of-stock and over-limit items', () => {
  const cart = createCartStore();
  assert.equal(cart.add('ghost-product').ok, false);
  assert.equal(cart.add('lap-orbis-flip-14').ok, false);
  assert.equal(cart.add('mouse-orbis-click-m2', 6).ok, false);
  assert.equal(cart.add('mouse-orbis-click-m2', 0).ok, false);
  assert.deepEqual(cart.getSnapshot(), []);
});

test('the cart persists to storage and ignores corrupt saved data', () => {
  const storage = memoryStorage();
  createCartStore(storage).add('hp-sonaro-buds-air', 2);
  assert.deepEqual(createCartStore(storage).getSnapshot(), [{ productId: 'hp-sonaro-buds-air', quantity: 2 }]);

  storage.raw.set('techmatch.cart.v1', '{not json');
  assert.deepEqual(createCartStore(storage).getSnapshot(), []);
  storage.raw.set('techmatch.cart.v1', JSON.stringify([{ productId: 'fake', quantity: 1 }, { productId: 'hp-sonaro-buds-air', quantity: 99 }]));
  assert.deepEqual(createCartStore(storage).getSnapshot(), []);
});
