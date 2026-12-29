// Regression tests for optional search arguments. Some models fill every optional argument with a placeholder,
// e.g. { query: "espresso machine", category: "laptop", max_price: 0 }. A $0 limit must not be applied, the result
// must report the filters actually applied, and the no-match note must be accurate.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeToolCall } from '../src/components/assistant/toolLabels.ts';
import { productsNamedIn, splitTurnProducts } from '../src/tools/answerProducts.ts';
import { readSearchArgs, runBudget, runSearch } from '../src/tools/productTools.ts';
import type { ToolOutcome } from '../src/tools/productTools.ts';

function data(outcome: ToolOutcome): Record<string, unknown> {
  assert.ok(outcome.ok, outcome.ok ? '' : outcome.error);
  return outcome.data;
}

test('the espresso machine query with placeholder filters reports no match in the whole catalog', () => {
  const result = data(runSearch({ query: 'espresso machine', category: 'laptop', max_price: 0, wireless_only: false, in_stock_only: false, limit: 0 }));
  assert.equal(result.total_matches, 0);
  assert.deepEqual(result.applied_filters, {
    query: 'espresso machine', category: 'laptop', max_price_usd: null, wireless_only: false, in_stock_only: false,
  });
  assert.deepEqual(result.ignored_arguments, ['max_price 0 (read as no price limit)']);
  assert.match(String(result.note), /No product in the whole catalog matches "espresso machine"/);
});

test('max_price 0 is read as no limit instead of hiding every product', () => {
  const withZero = data(runSearch({ category: 'laptop', max_price: 0 }));
  assert.equal(withZero.total_matches, 5);
  const parsed = readSearchArgs({ max_price: '0', limit: 0 });
  assert.ok(parsed.ok);
  assert.equal(parsed.value.maxPrice, null);
  assert.equal(parsed.value.limit, 6);
});

test('placeholder category and query values mean "not set"', () => {
  for (const category of ['', 'any', 'All', 'none']) {
    const result = data(runSearch({ query: 'wireless', category }));
    assert.equal((result.applied_filters as { category: unknown }).category, null, JSON.stringify(category));
    assert.ok(Number(result.total_matches) > 0);
  }
  assert.equal((data(runSearch({ query: 'any' })).applied_filters as { query: unknown }).query, null);
  assert.ok(!('ignored_arguments' in data(runSearch({ category: '' }))), 'an empty string is not worth reporting');
});

test('a filter that hides real keyword matches is called out without telling the model to drop it', () => {
  const result = data(runSearch({ query: 'mechanical', category: 'mouse' }));
  assert.equal(result.total_matches, 0);
  assert.match(String(result.note), /product\(s\) match the keywords but not the filters applied/);
  assert.match(String(result.note), /only remove a filter if the visitor did not ask for it/);
});

test('real budgets and invalid values are still enforced', () => {
  assert.ok((data(runSearch({ category: 'headphones', max_price: 100 })).products as unknown[]).length === 1);
  assert.ok(!runSearch({ max_price: -1 }).ok);
  assert.ok(!runSearch({ category: 'toasters' }).ok);
  assert.ok(!runSearch({ limit: 11 }).ok);
  const budget = runBudget({ max_price: 0 });
  assert.ok(!budget.ok);
  assert.match(budget.error, /greater than 0/);
});

test('the activity label shows only the filters actually applied', () => {
  const label = describeToolCall({ id: 'c1', name: 'search_products', arguments: { query: 'espresso machine', category: 'laptop', max_price: 0, limit: 0 } });
  assert.equal(label, 'Searched the catalog: “espresso machine”, in laptops');
  assert.doesNotMatch(label, /\$0/);
  const budget = describeToolCall({ id: 'c2', name: 'filter_by_budget', arguments: { max_price: 150, min_price: 0, category: 'any' } });
  assert.equal(budget, 'Filtered by budget up to $150 (cheapest first)');
});

test('products named in an answer are separated from other search matches', () => {
  const answer = 'I recommend the **Verdant Labs Codebook 15** ($979). The arcwell air 14 is lighter.';
  assert.deepEqual(productsNamedIn(answer), ['lap-verdant-codebook-15', 'lap-arcwell-air-14']);
  const split = splitTurnProducts(answer, ['lap-orbis-lite-13', 'lap-arcwell-air-14', 'lap-verdant-codebook-15']);
  assert.deepEqual(split, {
    named: ['lap-verdant-codebook-15', 'lap-arcwell-air-14'],
    otherMatches: ['lap-orbis-lite-13'],
  });
  assert.deepEqual(productsNamedIn('Nothing in the catalog matches.'), []);
  assert.deepEqual(productsNamedIn('The Keyvale K75 Professional is not a real product.'), [], 'whole names only');
});
