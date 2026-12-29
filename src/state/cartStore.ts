// The simulated shopping cart: a tiny external store that React reads with useSyncExternalStore and the AI tool
// source writes to after the visitor approves an add_to_cart call. No payment, order or network request ever happens.

import { canAddToCart, findProduct } from '../catalog/catalog.ts';
import { MAX_LINE_QUANTITY } from '../types/cart.ts';
import type { CartLine } from '../types/cart.ts';

export type CartChange = { ok: true; line: CartLine } | { ok: false; error: string };

export interface CartStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): readonly CartLine[];
  add(productId: string, quantity?: number): CartChange;
  setQuantity(productId: string, quantity: number): void;
  remove(productId: string): void;
  clear(): void;
}

interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_KEY = 'techmatch.cart.v1';

function readSaved(storage: KeyValueStorage | undefined): CartLine[] {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (line): line is CartLine =>
        typeof line?.productId === 'string' &&
        findProduct(line.productId) !== undefined &&
        Number.isInteger(line.quantity) &&
        line.quantity >= 1 &&
        line.quantity <= MAX_LINE_QUANTITY,
    );
  } catch {
    return [];
  }
}

export function createCartStore(storage?: KeyValueStorage): CartStore {
  let lines: readonly CartLine[] = readSaved(storage);
  const listeners = new Set<() => void>();

  const commit = (next: readonly CartLine[]) => {
    lines = next;
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked: the cart still works for this page.
    }
    listeners.forEach((listener) => listener());
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => lines,
    add(productId, quantity = 1) {
      const product = findProduct(productId);
      if (!product) return { ok: false, error: `Unknown product ${productId}.` };
      if (!canAddToCart(product)) return { ok: false, error: `${product.name} is out of stock.` };
      if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, error: 'Quantity must be a positive whole number.' };
      const existing = lines.find((line) => line.productId === productId);
      const nextQuantity = (existing?.quantity ?? 0) + quantity;
      if (nextQuantity > MAX_LINE_QUANTITY) {
        return { ok: false, error: `The cart holds at most ${MAX_LINE_QUANTITY} of one product (${existing?.quantity ?? 0} already in it).` };
      }
      const line = { productId, quantity: nextQuantity };
      commit(existing ? lines.map((each) => (each.productId === productId ? line : each)) : [...lines, line]);
      return { ok: true, line };
    },
    setQuantity(productId, quantity) {
      if (quantity < 1) {
        commit(lines.filter((line) => line.productId !== productId));
        return;
      }
      const clamped = Math.min(Math.floor(quantity), MAX_LINE_QUANTITY);
      commit(lines.map((line) => (line.productId === productId ? { ...line, quantity: clamped } : line)));
    },
    remove(productId) {
      commit(lines.filter((line) => line.productId !== productId));
    },
    clear() {
      commit([]);
    },
  };
}

export function cartTotal(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + (findProduct(line.productId)?.price ?? 0) * line.quantity, 0);
}

export function cartCount(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/** The page's one cart, kept in localStorage when the browser allows it. */
export const cartStore: CartStore = createCartStore(typeof window !== 'undefined' ? window.localStorage : undefined);
