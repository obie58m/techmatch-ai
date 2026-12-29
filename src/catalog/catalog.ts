// Pure catalog operations shared by the storefront UI and the AI tools. Nothing here knows about React or the SDK,
// so it runs unchanged in the browser and in Node's test runner.

import { AVAILABILITY_LABELS, PRODUCTS } from '../data/products.ts';
import type { Availability, CatalogQuery, Category, Product, SortOrder } from '../types/product.ts';
import { formatPrice } from '../utils/format.ts';

/** Most products one comparison can hold, in the page's compare tray and in the compare_products tool. */
export const MAX_COMPARE = 4;

/** Products a visitor can buy right now. Pre-orders and out-of-stock items are not "available now". */
export function isAvailableNow(availability: Availability): boolean {
  return availability === 'in_stock' || availability === 'low_stock';
}

/** Products that may go into the simulated cart (everything except out-of-stock items). */
export function canAddToCart(product: Product): boolean {
  return product.availability !== 'out_of_stock';
}

export function findProduct(id: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === id);
}

/** The catalog products for these ids, in the same order; unknown ids are skipped. */
export function findProducts(ids: readonly string[]): Product[] {
  return ids.map(findProduct).filter((product): product is Product => product !== undefined);
}

// ── Text search ──────────────────────────────────────────────────────────────

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'any', 'are', 'best', 'for', 'good', 'i', 'in', 'is', 'me', 'my', 'need', 'of', 'on', 'or',
  'please', 'recommend', 'show', 'some', 'something', 'that', 'the', 'to', 'want', 'with', 'find', 'looking',
  'which', 'what', 'can', 'you', 'great',
]);

const SYNONYMS: Record<string, string> = {
  notebook: 'laptop',
  notebooks: 'laptop',
  computer: 'laptop',
  mice: 'mouse',
  headset: 'headphones',
  headsets: 'headphones',
  headphone: 'headphones',
  earphones: 'earbuds',
  display: 'monitor',
  displays: 'monitor',
  coding: 'programming',
  developer: 'programming',
  developers: 'programming',
  dev: 'programming',
  bluetooth: 'wireless',
  cordless: 'wireless',
  noise: 'anc',
};

/** Lower-cases and drops a plural "s" so "Monitors" and "monitor" match. Applied to query and product words. */
function normalizeWord(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower === 'headphones' || lower.endsWith('ss')) {
    return lower;
  }
  return lower.length > 3 && lower.endsWith('s') ? lower.slice(0, -1) : lower;
}

/** Normalizes a query term and maps it to the catalog's vocabulary ("notebook" → "laptop"). Query side only. */
function normalizeTerm(raw: string): string {
  const lower = raw.toLowerCase();
  return normalizeWord(SYNONYMS[lower] ?? lower);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9.]+/)
    .map((word) => word.replace(/^\.+|\.+$/g, ''))
    .filter((word) => word.length > 0 && !STOP_WORDS.has(word))
    .map(normalizeTerm);
}

interface WeightedField {
  words: string[];
  weight: number;
}

function fieldsOf(product: Product): WeightedField[] {
  const words = (text: string) => text.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean).map(normalizeWord);
  return [
    { words: words(product.name), weight: 5 },
    { words: [normalizeWord(product.category), ...words(product.brand)], weight: 4 },
    { words: [...product.tags.flatMap(words), product.wireless ? 'wireless' : 'wired'], weight: 3 },
    { words: product.useCases.flatMap(words), weight: 3 },
    { words: product.specs.flatMap((row) => words(`${row.label} ${row.value}`)), weight: 2 },
    { words: words(product.description), weight: 1 },
  ];
}

/** Best weight with which one search term matches the product, or 0. A term matches a word it equals or begins. */
function termScore(term: string, fields: WeightedField[]): number {
  let best = 0;
  for (const field of fields) {
    const hit = field.words.some((word) => word === term || (term.length >= 3 && word.startsWith(term)));
    if (hit && field.weight > best) {
      best = field.weight;
    }
  }
  return best;
}

interface SearchHit {
  product: Product;
  score: number;
  /** How many of the query's terms the product matched. */
  matched: number;
}

export interface SearchResult {
  hits: SearchHit[];
  terms: string[];
  /** True when no product matched every term and the hits are the closest partial matches. */
  partial: boolean;
}

/**
 * Ranks products for a free-text query. Products matching every term come first; when none do and `allowPartial`
 * is on, the products that match the most terms are returned and flagged `partial`. An empty query returns every
 * product unranked.
 */
export function searchProducts(text: string, { allowPartial = true }: { allowPartial?: boolean } = {}): SearchResult {
  const catalog = PRODUCTS;
  const terms = [...new Set(tokenize(text))];
  if (terms.length === 0) {
    return { hits: catalog.map((product) => ({ product, score: 0, matched: 0 })), terms, partial: false };
  }
  const scored = catalog.map((product) => {
    const fields = fieldsOf(product);
    let score = 0;
    let matched = 0;
    for (const term of terms) {
      const value = termScore(term, fields);
      if (value > 0) {
        matched += 1;
        score += value;
      }
    }
    return { product, score, matched };
  });
  const byRank = (a: SearchHit, b: SearchHit) => b.matched - a.matched || b.score - a.score || a.product.price - b.product.price;
  const full = scored.filter((hit) => hit.matched === terms.length).sort(byRank);
  if (full.length > 0 || !allowPartial) {
    return { hits: full, terms, partial: false };
  }
  const bestMatched = Math.max(0, ...scored.map((hit) => hit.matched));
  if (bestMatched === 0) {
    return { hits: [], terms, partial: false };
  }
  return { hits: scored.filter((hit) => hit.matched === bestMatched).sort(byRank), terms, partial: true };
}

// ── Filtering and sorting ────────────────────────────────────────────────────

function sortProducts(products: readonly Product[], order: SortOrder): Product[] {
  const list = [...products];
  switch (order) {
    case 'price_asc':
      return list.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
    case 'price_desc':
      return list.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
    case 'name':
      return list.sort((a, b) => a.name.localeCompare(b.name));
    case 'relevance':
      return list;
  }
}

export interface BudgetFilter {
  minPrice?: number | null;
  maxPrice?: number | null;
  category?: Category | null;
  inStockOnly?: boolean;
  wirelessOnly?: boolean;
}

export function matchesFilter(product: Product, filter: BudgetFilter): boolean {
  if (filter.category && product.category !== filter.category) return false;
  if (filter.minPrice != null && product.price < filter.minPrice) return false;
  if (filter.maxPrice != null && product.price > filter.maxPrice) return false;
  if (filter.inStockOnly && !isAvailableNow(product.availability)) return false;
  if (filter.wirelessOnly && !product.wireless) return false;
  return true;
}

export function filterByBudget(filter: BudgetFilter & { sort?: SortOrder }): Product[] {
  return sortProducts(PRODUCTS.filter((product) => matchesFilter(product, filter)), filter.sort ?? 'price_asc');
}

export interface CatalogQueryResult {
  products: Product[];
  partial: boolean;
}

const PRICE_PHRASE = /\b(?:under|below|less than|up to|max(?:imum)?|cheaper than)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b|<\s*\$?\s*(\d[\d,]*)/i;

/**
 * Pulls a budget such as "under $1,000" or "below 150" out of free text, so a typed search applies it as a price
 * limit rather than as a word to match.
 */
export function extractPriceLimit(text: string): { text: string; maxPrice: number | null } {
  const match = PRICE_PHRASE.exec(text);
  if (!match) {
    return { text, maxPrice: null };
  }
  const digits = (match[1] ?? match[3]).replace(/,/g, '');
  const value = Number(digits) * (match[2] ? 1000 : 1);
  if (!Number.isFinite(value)) {
    return { text, maxPrice: null };
  }
  return { text: text.replace(match[0], ' ').trim(), maxPrice: value };
}

/** The storefront's combined query: free text, filters and sort order. */
export function queryCatalog(query: CatalogQuery): CatalogQueryResult {
  const { text, maxPrice: typedMax } = extractPriceLimit(query.text ?? '');
  const maxPrice = typedMax != null && query.maxPrice != null ? Math.min(typedMax, query.maxPrice) : (typedMax ?? query.maxPrice);
  const search = searchProducts(text);
  const filter = { ...query, maxPrice };
  const filtered = search.hits.map((hit) => hit.product).filter((product) => matchesFilter(product, filter));
  const order = query.sort ?? 'relevance';
  const hasText = search.terms.length > 0;
  return {
    products: order === 'relevance' && !hasText ? sortProducts(filtered, 'name') : sortProducts(filtered, order),
    partial: search.partial,
  };
}

export function priceBounds(): { min: number; max: number } {
  const prices = PRODUCTS.map((product) => product.price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

// ── Comparison ───────────────────────────────────────────────────────────────

export interface ComparisonRow {
  key: string;
  label: string;
  /** One value per compared product, in the order the products were given; null when a product lacks the spec. */
  values: (string | null)[];
  /** True when the products' values differ. */
  differs: boolean;
}

export interface Comparison {
  products: Product[];
  rows: ComparisonRow[];
  cheapestId: string;
  /** True when the products belong to more than one category, so some specs cannot be compared directly. */
  mixedCategories: boolean;
}

export function compareProducts(products: readonly Product[]): Comparison {
  if (products.length < 2) {
    throw new Error('A comparison needs at least two products.');
  }
  const keys: { key: string; label: string }[] = [];
  for (const product of products) {
    for (const row of product.specs) {
      if (!keys.some((entry) => entry.key === row.key)) {
        keys.push({ key: row.key, label: row.label });
      }
    }
  }
  const row = (key: string, label: string, values: (string | null)[]): ComparisonRow => ({
    key,
    label,
    values,
    differs: new Set(values).size > 1,
  });
  const rows: ComparisonRow[] = [
    row('price', 'Price', products.map((product) => formatPrice(product.price))),
    row('brand', 'Brand', products.map((product) => product.brand)),
    row('availability', 'Availability', products.map((product) => AVAILABILITY_LABELS[product.availability])),
    row('wireless', 'Wireless', products.map((product) => (product.wireless ? 'Yes' : 'No'))),
    ...keys.map(({ key, label }) =>
      row(key, label, products.map((product) => product.specs.find((each) => each.key === key)?.value ?? null)),
    ),
  ];
  const cheapest = products.reduce((low, product) => (product.price < low.price ? product : low));
  return {
    products: [...products],
    rows,
    cheapestId: cheapest.id,
    mixedCategories: new Set(products.map((product) => product.category)).size > 1,
  };
}
