// The handlers behind the TechMatch AI tools (defined in toolDefinitions.ts). They read only the sample catalog and
// are pure: each validates its arguments and returns either JSON-ready data or an error for the model, and the tool
// source (catalogToolSource.ts) turns that into what the AI Connect SDK expects.

import {
  canAddToCart,
  compareProducts,
  filterByBudget,
  findProduct,
  findProducts,
  isAvailableNow,
  MAX_COMPARE,
  matchesFilter,
  searchProducts,
} from '../catalog/catalog.ts';
import { MAX_LINE_QUANTITY } from '../types/cart.ts';
import type { Category, Product } from '../types/product.ts';
import { DEFAULT_RESULTS, MAX_RESULTS } from './toolDefinitions.ts';
import {
  checkKnownKeys,
  readBoolean,
  readCategory,
  readEnum,
  readInteger,
  readOptionalBudget,
  readPrice,
  readProductId,
  readProductIds,
  readText,
} from './validation.ts';
import type { Valid } from './validation.ts';

type Args = Record<string, unknown>;

// ── Result shapes the model reads ───────────────────────────────────────────

interface ProductSummary {
  id: string;
  name: string;
  brand: string;
  category: Category;
  price_usd: number;
  availability: Product['availability'];
  available_now: boolean;
  wireless: boolean;
  key_specs: Record<string, string>;
  use_cases: string[];
}

function summarize(product: Product): ProductSummary {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    price_usd: product.price,
    availability: product.availability,
    available_now: isAvailableNow(product.availability),
    wireless: product.wireless,
    key_specs: Object.fromEntries(product.specs.slice(0, 4).map((row) => [row.label, row.value])),
    use_cases: product.useCases,
  };
}

export type ToolOutcome =
  | { ok: true; data: Record<string, unknown>; productIds: string[] }
  | { ok: false; error: string };

/** A successful outcome that lists products: their ids go to the page, their summaries to the model. */
const listed = (products: readonly Product[], data: Record<string, unknown>): ToolOutcome => ({
  ok: true,
  productIds: products.map((product) => product.id),
  data: { ...data, products: products.map(summarize) },
});

const NO_MATCH_NOTE =
  'No catalog product matched. Tell the visitor so, and offer to relax a filter. Do not suggest products that are not in the catalog.';

// ── Argument readers (shared by the handlers and the chat's activity labels) ─

export interface SearchArgs {
  query: string | null;
  category: Category | null;
  maxPrice: number | null;
  wirelessOnly: boolean;
  inStockOnly: boolean;
  limit: number;
  /** Placeholder values the model sent that were read as "not set", e.g. "max_price 0". */
  ignored: string[];
}

export function readSearchArgs(args: Args): Valid<SearchArgs> {
  const keys = checkKnownKeys(args, ['query', 'category', 'max_price', 'wireless_only', 'in_stock_only', 'limit']);
  if (!keys.ok) return keys;
  const query = readText(args.query, 'query', 120);
  if (!query.ok) return query;
  const category = readCategory(args.category);
  if (!category.ok) return category;
  const maxPrice = readOptionalBudget(args.max_price, 'max_price');
  if (!maxPrice.ok) return maxPrice;
  const wirelessOnly = readBoolean(args.wireless_only, 'wireless_only', false);
  if (!wirelessOnly.ok) return wirelessOnly;
  const inStockOnly = readBoolean(args.in_stock_only, 'in_stock_only', false);
  if (!inStockOnly.ok) return inStockOnly;
  const limit = readInteger(args.limit, 'limit', 1, MAX_RESULTS, DEFAULT_RESULTS, { zeroMeansDefault: true });
  if (!limit.ok) return limit;
  const ignored = [
    maxPrice.value.ignoredZero ? 'max_price 0 (read as no price limit)' : null,
    typeof args.category === 'string' && args.category.trim() !== '' && category.value === null ? `category "${args.category}" (read as every category)` : null,
  ].filter((entry): entry is string => entry !== null);
  return {
    ok: true,
    value: {
      query: query.value,
      category: category.value,
      maxPrice: maxPrice.value.value,
      wirelessOnly: wirelessOnly.value,
      inStockOnly: inStockOnly.value,
      limit: limit.value,
      ignored,
    },
  };
}

export interface BudgetArgs {
  minPrice: number | null;
  maxPrice: number;
  category: Category | null;
  wirelessOnly: boolean;
  inStockOnly: boolean;
  sort: 'price_asc' | 'price_desc';
}

export function readBudgetArgs(args: Args): Valid<BudgetArgs> {
  const keys = checkKnownKeys(args, ['max_price', 'min_price', 'category', 'wireless_only', 'in_stock_only', 'sort']);
  if (!keys.ok) return keys;
  const maxPrice = readPrice(args.max_price, 'max_price', true);
  if (!maxPrice.ok) return maxPrice;
  if (!maxPrice.value) {
    return { ok: false, error: 'max_price must be greater than 0. For a search without a budget, use search_products and leave max_price out.' };
  }
  const minPrice = readPrice(args.min_price, 'min_price', false);
  if (!minPrice.ok) return minPrice;
  if (minPrice.value != null && minPrice.value > maxPrice.value) {
    return { ok: false, error: `min_price (${minPrice.value}) cannot be greater than max_price (${maxPrice.value}).` };
  }
  const category = readCategory(args.category);
  if (!category.ok) return category;
  const wirelessOnly = readBoolean(args.wireless_only, 'wireless_only', false);
  if (!wirelessOnly.ok) return wirelessOnly;
  const inStockOnly = readBoolean(args.in_stock_only, 'in_stock_only', false);
  if (!inStockOnly.ok) return inStockOnly;
  const sort = readEnum(args.sort, 'sort', ['price_asc', 'price_desc'] as const, 'price_asc');
  if (!sort.ok) return sort;
  return {
    ok: true,
    value: {
      minPrice: minPrice.value,
      maxPrice: maxPrice.value,
      category: category.value,
      wirelessOnly: wirelessOnly.value,
      inStockOnly: inStockOnly.value,
      sort: sort.value,
    },
  };
}

export interface AddToCartRequest {
  product: Product;
  quantity: number;
}

/** Validates an add_to_cart call. The cart change itself happens in the tool source, which owns the cart. */
export function readAddToCart(args: Args): Valid<AddToCartRequest> {
  const keys = checkKnownKeys(args, ['product_id', 'quantity']);
  if (!keys.ok) return keys;
  const id = readProductId(args.product_id);
  if (!id.ok) return id;
  const quantity = readInteger(args.quantity, 'quantity', 1, MAX_LINE_QUANTITY, 1);
  if (!quantity.ok) return quantity;
  const product = findProduct(id.value) as Product;
  if (!canAddToCart(product)) {
    return { ok: false, error: `${product.name} is out of stock and cannot be added to the cart.` };
  }
  return { ok: true, value: { product, quantity: quantity.value } };
}

// ── Handlers ─────────────────────────────────────────────────────────────────

export function runSearch(args: Args): ToolOutcome {
  const parsed = readSearchArgs(args);
  if (!parsed.ok) return parsed;
  const { query, category, maxPrice, wirelessOnly, inStockOnly, limit, ignored } = parsed.value;

  // The AI gets strict matches only: a loose partial match could suggest an unrelated product.
  const keywordHits = searchProducts(query ?? '', { allowPartial: false }).hits.map((hit) => hit.product);
  const matches = keywordHits.filter((product) => matchesFilter(product, { category, maxPrice, wirelessOnly, inStockOnly }));
  const filtered = Boolean(category || maxPrice != null || wirelessOnly || inStockOnly);

  let note: string | undefined;
  if (matches.length === 0) {
    note = keywordHits.length === 0 || !filtered
      ? `${NO_MATCH_NOTE} No product in the whole catalog matches ${query ? `"${query}"` : 'this search'}.`
      : `${NO_MATCH_NOTE} ${keywordHits.length} product(s) match the keywords but not the filters applied; ` +
        'only remove a filter if the visitor did not ask for it.';
  }

  return listed(matches.slice(0, limit), {
    applied_filters: {
      query,
      category,
      max_price_usd: maxPrice,
      wireless_only: wirelessOnly,
      in_stock_only: inStockOnly,
    },
    ...(ignored.length > 0 ? { ignored_arguments: ignored } : {}),
    total_matches: matches.length,
    ...(note ? { note } : {}),
  });
}

export function runBudget(args: Args): ToolOutcome {
  const parsed = readBudgetArgs(args);
  if (!parsed.ok) return parsed;
  const filter = parsed.value;
  const products = filterByBudget(filter);
  return listed(products, {
    applied_filters: {
      min_price_usd: filter.minPrice,
      max_price_usd: filter.maxPrice,
      category: filter.category,
      wireless_only: filter.wirelessOnly,
      in_stock_only: filter.inStockOnly,
      sort: filter.sort,
    },
    total_matches: products.length,
    ...(products.length === 0 ? { note: NO_MATCH_NOTE } : {}),
  });
}

export function runDetails(args: Args): ToolOutcome {
  const keys = checkKnownKeys(args, ['product_id']);
  if (!keys.ok) return keys;
  const id = readProductId(args.product_id);
  if (!id.ok) return id;
  const product = findProduct(id.value) as Product;
  return {
    ok: true,
    productIds: [product.id],
    data: {
      product: {
        ...summarize(product),
        description: product.description,
        specifications: product.specs.map(({ label, value }) => ({ label, value })),
        tags: product.tags,
        can_add_to_cart: canAddToCart(product),
      },
    },
  };
}

export function runCompare(args: Args): ToolOutcome {
  const keys = checkKnownKeys(args, ['product_ids']);
  if (!keys.ok) return keys;
  const ids = readProductIds(args.product_ids, 2, MAX_COMPARE);
  if (!ids.ok) return ids;
  const comparison = compareProducts(findProducts(ids.value));
  return {
    ok: true,
    productIds: ids.value,
    data: {
      products: comparison.products.map((product) => ({ id: product.id, name: product.name })),
      cheapest_id: comparison.cheapestId,
      ...(comparison.mixedCategories
        ? { note: 'These products are from different categories, so many specifications do not correspond.' }
        : {}),
      rows: comparison.rows.map((row) => ({
        spec: row.label,
        values: Object.fromEntries(comparison.products.map((product, index) => [product.id, row.values[index] ?? 'not listed'])),
        differs: row.differs,
      })),
    },
  };
}
