// Strict, model-friendly validation of tool arguments. Each reader returns either the value or an error message
// written for the model to read and correct its call. Models sometimes send numbers as text ("150"), so a numeric
// string counts as its number; anything else that is not the expected type is rejected rather than guessed at.

import { PRODUCTS } from '../data/products.ts';
import { CATEGORIES } from '../types/product.ts';
import type { Category } from '../types/product.ts';

export type Valid<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): Valid<T> => ({ ok: true, value });
const fail = <T>(error: string): Valid<T> => ({ ok: false, error });
const shown = (value: unknown) => JSON.stringify(value) ?? String(value);

export const PRODUCT_IDS: readonly string[] = PRODUCTS.map((product) => product.id);

/** Rejects argument names the tool does not define, so a misspelt filter is never silently ignored. */
export function checkKnownKeys(args: Record<string, unknown>, allowed: readonly string[]): Valid<true> {
  const unknown = Object.keys(args).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    return fail(`Unknown argument${unknown.length > 1 ? 's' : ''} ${unknown.join(', ')}. Allowed: ${allowed.join(', ') || 'none'}.`);
  }
  return ok(true);
}

function toNumber(value: unknown): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value.trim().replace(/^\$/, '')) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
}

export function readPrice(value: unknown, name: string, required: boolean): Valid<number | null> {
  if (value === undefined || value === null) {
    return required ? fail(`${name} is required: a price in US dollars, such as 1000.`) : ok(null);
  }
  const number = toNumber(value);
  if (number === null) {
    return fail(`${name} must be a price in US dollars, such as 1000. It was ${shown(value)}.`);
  }
  if (number < 0) {
    return fail(`${name} cannot be negative. It was ${number}.`);
  }
  if (number > 100_000) {
    return fail(`${name} must be at most 100000 US dollars. It was ${number}.`);
  }
  return ok(number);
}

export function readInteger(
  value: unknown,
  name: string,
  min: number,
  max: number,
  fallback: number,
  { zeroMeansDefault = false }: { zeroMeansDefault?: boolean } = {},
): Valid<number> {
  if (value === undefined || value === null || (zeroMeansDefault && toNumber(value) === 0)) {
    return ok(fallback);
  }
  const number = toNumber(value);
  if (number === null || !Number.isInteger(number) || number < min || number > max) {
    return fail(`${name} must be a whole number from ${min} to ${max}. It was ${shown(value)}.`);
  }
  return ok(number);
}

export function readBoolean(value: unknown, name: string, fallback: boolean): Valid<boolean> {
  if (value === undefined || value === null) return ok(fallback);
  if (typeof value === 'boolean') return ok(value);
  if (value === 'true') return ok(true);
  if (value === 'false') return ok(false);
  return fail(`${name} must be true or false. It was ${shown(value)}.`);
}

export function readText(value: unknown, name: string, maxLength: number): Valid<string | null> {
  if (value === undefined || value === null) return ok(null);
  if (typeof value !== 'string') return fail(`${name} must be text. It was ${shown(value)}.`);
  const text = value.trim();
  if (NO_FILTER.has(text.toLowerCase()) && text !== '') return ok(null);
  if (text.length > maxLength) return fail(`${name} must be at most ${maxLength} characters.`);
  return ok(text === '' ? null : text);
}

/** Values a model sends for an optional text filter when it means "no filter". */
const NO_FILTER = new Set(['', 'any', 'all', 'none', 'null', 'n/a', 'every']);

/**
 * An optional budget. Models that fill every argument often send 0 for "no budget"; no product is free, so 0 is
 * read as no limit (and reported as ignored) rather than a $0 limit that silently hides the whole catalog.
 */
export function readOptionalBudget(value: unknown, name: string): Valid<{ value: number | null; ignoredZero: boolean }> {
  const price = readPrice(value, name, false);
  if (!price.ok) return price;
  if (price.value === 0) return ok({ value: null, ignoredZero: true });
  return ok({ value: price.value, ignoredZero: false });
}

export function readCategory(value: unknown): Valid<Category | null> {
  if (value === undefined || value === null) return ok(null);
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (NO_FILTER.has(lower)) return ok(null);
    const alias: Record<string, Category> = { laptops: 'laptop', monitors: 'monitor', keyboards: 'keyboard', headphone: 'headphones', mice: 'mouse' };
    const category = (CATEGORIES as readonly string[]).includes(lower) ? (lower as Category) : alias[lower];
    if (category) return ok(category);
  }
  return fail(`category must be one of ${CATEGORIES.join(', ')}. It was ${shown(value)}.`);
}

export function readEnum<T extends string>(value: unknown, name: string, allowed: readonly T[], fallback: T): Valid<T> {
  if (value === undefined || value === null) return ok(fallback);
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) return ok(value as T);
  return fail(`${name} must be one of ${allowed.join(', ')}. It was ${shown(value)}.`);
}

export function readProductId(value: unknown, name = 'product_id'): Valid<string> {
  if (typeof value !== 'string' || value.trim() === '') {
    return fail(`${name} is required: a product id from search results, such as "${PRODUCT_IDS[0]}".`);
  }
  const id = value.trim();
  if (!PRODUCT_IDS.includes(id)) {
    return fail(`No product has the id ${shown(id)}. Use search_products to find valid ids; never guess one.`);
  }
  return ok(id);
}

export function readProductIds(value: unknown, min: number, max: number): Valid<string[]> {
  if (!Array.isArray(value)) {
    return fail(`product_ids must be a list of ${min} to ${max} product ids. It was ${shown(value)}.`);
  }
  if (value.length < min || value.length > max) {
    return fail(`product_ids must hold ${min} to ${max} product ids. It held ${value.length}.`);
  }
  const ids: string[] = [];
  for (const entry of value) {
    const id = readProductId(entry, 'each entry of product_ids');
    if (!id.ok) return id;
    if (ids.includes(id.value)) return fail(`product_ids lists ${shown(id.value)} twice. Give distinct products.`);
    ids.push(id.value);
  }
  return ok(ids);
}
