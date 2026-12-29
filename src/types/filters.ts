import type { SortOrder } from './product.ts';

export interface Filters {
  maxPrice: number | null;
  inStockOnly: boolean;
  wirelessOnly: boolean;
  sort: SortOrder;
}

export const DEFAULT_FILTERS: Filters = { maxPrice: null, inStockOnly: false, wirelessOnly: false, sort: 'relevance' };
