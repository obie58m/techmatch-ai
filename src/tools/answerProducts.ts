// Which catalog products a chat turn involves: the ids the tools returned, and among them the products the answer
// actually names (the assistant's picks) versus the other search matches it did not mention, so the chat never
// presents a raw search hit as a recommendation.

import { PRODUCTS } from '../data/products.ts';
import { PRODUCT_IDS } from './validation.ts';

/** Product ids a tool's JSON result mentions, in order: used to show product cards beside the answer. */
export function productIdsInResult(result: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(result);
  } catch {
    return []; // A tool error is plain text.
  }
  const found = new Set<string>();
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if (typeof record.id === 'string' && PRODUCT_IDS.includes(record.id)) found.add(record.id);
      Object.values(record).forEach(visit);
    }
  };
  visit(parsed);
  return [...found];
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[*_`~]/g, '') // Markdown emphasis around a name
    .replace(/[‐-―]/g, '-')
    .replace(/\s+/g, ' ');

const isWordChar = (char: string | undefined) => char !== undefined && /[a-z0-9]/.test(char);

/** Ids of catalog products whose full name appears in the text, in order of first appearance. */
export function productsNamedIn(text: string): string[] {
  const haystack = normalize(text);
  const found: { id: string; at: number }[] = [];
  for (const product of PRODUCTS) {
    const name = normalize(product.name);
    let from = 0;
    while (from <= haystack.length) {
      const at = haystack.indexOf(name, from);
      if (at === -1) break;
      if (!isWordChar(haystack[at - 1]) && !isWordChar(haystack[at + name.length])) {
        found.push({ id: product.id, at });
        break;
      }
      from = at + 1;
    }
  }
  return found.sort((a, b) => a.at - b.at).map((entry) => entry.id);
}

export interface TurnProducts {
  /** Products named in the answer. */
  named: string[];
  /** Products returned by the tools but not named in the answer. */
  otherMatches: string[];
}

export function splitTurnProducts(answer: string, toolProductIds: readonly string[]): TurnProducts {
  const named = productsNamedIn(answer);
  return { named, otherMatches: toolProductIds.filter((id) => !named.includes(id)) };
}
