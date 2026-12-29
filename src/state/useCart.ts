import { useSyncExternalStore } from 'react';
import { cartStore } from './cartStore.ts';
import type { CartLine } from '../types/cart.ts';

export function useCart(): readonly CartLine[] {
  return useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getSnapshot);
}
