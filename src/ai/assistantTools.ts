// The assistant's tool source, built once at module level as the AI Connect docs recommend. Components that want
// to react to a successful compare_products call subscribe with onToolCompare().

import { cartStore } from '../state/cartStore.ts';
import { createCatalogToolSource } from '../tools/catalogToolSource.ts';

type CompareListener = (productIds: string[]) => void;
const compareListeners = new Set<CompareListener>();

export const assistantTools = createCatalogToolSource({
  cart: cartStore,
  onCompare: (productIds) => compareListeners.forEach((listener) => listener(productIds)),
});

export function onToolCompare(listener: CompareListener): () => void {
  compareListeners.add(listener);
  return () => compareListeners.delete(listener);
}
