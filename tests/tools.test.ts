// The AI tools as the visitor's model calls them through AI Connect: argument validation, grounded results, and the
// ToolSource contract (definitions, toolError on failure, simulated add_to_cart).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isToolError } from '@tensorpass/aiconnect';
import { createCartStore } from '../src/state/cartStore.ts';
import { createCatalogToolSource } from '../src/tools/catalogToolSource.ts';
import { productIdsInResult } from '../src/tools/answerProducts.ts';
import { runBudget, runCompare, runDetails, runSearch } from '../src/tools/productTools.ts';
import { TOOL_DEFINITIONS, TOOL_NAMES } from '../src/tools/toolDefinitions.ts';
import type { ToolOutcome } from '../src/tools/productTools.ts';

function data(outcome: ToolOutcome): Record<string, unknown> {
  assert.ok(outcome.ok, outcome.ok ? '' : outcome.error);
  return outcome.data;
}

function error(outcome: ToolOutcome): string {
  assert.ok(!outcome.ok, 'expected a validation error');
  return outcome.error;
}

const productsOf = (outcome: ToolOutcome) => data(outcome).products as { id: string; price_usd: number }[];

test('tool definitions cover the four catalog tools and the simulated cart tool', () => {
  assert.deepEqual(TOOL_DEFINITIONS.map((tool) => tool.name), [
    'search_products', 'filter_by_budget', 'get_product_details', 'compare_products', 'add_to_cart',
  ]);
  for (const tool of TOOL_DEFINITIONS) {
    assert.equal(tool.inputSchema.type, 'object', tool.name);
    assert.ok(tool.description.length > 20, tool.name);
  }
  const readOnly = TOOL_DEFINITIONS.filter((tool) => tool.annotations?.readOnlyHint === true).map((tool) => tool.name);
  assert.deepEqual(readOnly, ['search_products', 'filter_by_budget', 'get_product_details', 'compare_products']);
  assert.equal(TOOL_DEFINITIONS.find((tool) => tool.name === 'add_to_cart')!.annotations?.readOnlyHint, false);
});

test('search_products returns real catalog data and honours filters', () => {
  const result = productsOf(runSearch({ query: 'programming', category: 'laptop', max_price: 1000 }));
  assert.ok(result.length > 0);
  assert.ok(result.every((product) => product.price_usd <= 1000));
  assert.ok(result.some((product) => product.id === 'lap-verdant-codebook-15'));

  const wireless = productsOf(runSearch({ category: 'headphones', wireless_only: true, max_price: '150' }));
  assert.deepEqual(wireless.map((product) => product.id).sort(), ['hp-sonaro-arc-anc', 'hp-sonaro-buds-air']);

  assert.equal(productsOf(runSearch({ limit: 3 })).length, 3);
});

test('search_products with no match says so and tells the model not to invent products', () => {
  const result = data(runSearch({ query: 'espresso machine' }));
  assert.equal(result.total_matches, 0);
  assert.deepEqual(result.products, []);
  assert.match(String(result.note), /Do not suggest products that are not in the catalog/);
});

test('search_products rejects invalid arguments with messages the model can act on', () => {
  assert.match(error(runSearch({ category: 'tablets' })), /category must be one of laptop, monitor/);
  assert.match(error(runSearch({ max_price: 'cheap' })), /max_price must be a price/);
  assert.match(error(runSearch({ max_price: -5 })), /cannot be negative/);
  assert.match(error(runSearch({ limit: 50 })), /limit must be a whole number from 1 to 10/);
  assert.match(error(runSearch({ limit: 2.5 })), /whole number/);
  assert.match(error(runSearch({ wireless_only: 'yes' })), /true or false/);
  assert.match(error(runSearch({ query: 42 })), /query must be text/);
  assert.match(error(runSearch({ colour: 'red' })), /Unknown argument colour/);
  assert.match(error(runSearch({ query: 'x'.repeat(121) })), /at most 120/);
});

test('filter_by_budget validates its range and finds the cheapest available laptop', () => {
  assert.match(error(runBudget({})), /max_price is required/);
  assert.match(error(runBudget({ max_price: 100, min_price: 200 })), /cannot be greater/);
  assert.match(error(runBudget({ max_price: 100, sort: 'popular' })), /sort must be one of/);

  const cheapest = productsOf(runBudget({ max_price: 100000, category: 'laptop', in_stock_only: true, sort: 'price_asc' }));
  assert.equal(cheapest[0].id, 'lap-orbis-lite-13');

  const all = productsOf(runBudget({ max_price: 100000, category: 'laptops' }));
  assert.equal(all[0].id, 'lap-orbis-flip-14', 'the overall cheapest laptop is out of stock');

  const none = data(runBudget({ max_price: 5 }));
  assert.equal(none.total_matches, 0);
});

test('get_product_details returns verified specs and rejects unknown ids', () => {
  const product = data(runDetails({ product_id: 'kb-keyvale-k75-pro' })).product as Record<string, unknown>;
  assert.equal(product.price_usd, 159);
  assert.equal(product.name, 'Keyvale K75 Pro');
  assert.ok((product.specifications as unknown[]).length >= 4);

  assert.match(error(runDetails({ product_id: 'kb-made-up-9000' })), /No product has the id/);
  assert.match(error(runDetails({})), /product_id is required/);
});

test('compare_products validates the list and compares actual values', () => {
  const result = data(runCompare({ product_ids: ['mon-pixelan-crisp-27', 'mon-lumora-view-24'] }));
  assert.equal(result.cheapest_id, 'mon-lumora-view-24');
  const rows = result.rows as { spec: string; values: Record<string, string> }[];
  assert.equal(rows.find((row) => row.spec === 'Refresh rate')!.values['mon-lumora-view-24'], '75 Hz');

  assert.match(error(runCompare({ product_ids: ['mon-pixelan-crisp-27'] })), /2 to 4/);
  assert.match(error(runCompare({ product_ids: 'mon-pixelan-crisp-27' })), /must be a list/);
  assert.match(error(runCompare({ product_ids: ['mon-pixelan-crisp-27', 'mon-pixelan-crisp-27'] })), /twice/);
  assert.match(error(runCompare({ product_ids: ['mon-pixelan-crisp-27', 'nope'] })), /No product has the id/);
  assert.match(error(runCompare({ product_ids: ['a', 'b', 'c', 'd', 'e'] })), /2 to 4/);
});

test('the ToolSource lists the definitions and wraps failures with the SDK toolError prefix', async () => {
  const source = createCatalogToolSource({ cart: createCartStore() });
  assert.deepEqual(await source.listTools(), TOOL_DEFINITIONS);

  const ok = await source.callTool(TOOL_NAMES.search, { query: 'monitor' });
  assert.equal(typeof ok, 'string');
  assert.ok(!isToolError(ok as string));
  assert.ok(Array.isArray(JSON.parse(ok as string).products));

  const bad = await source.callTool(TOOL_NAMES.budget, { max_price: 'lots' });
  assert.ok(isToolError(bad as string));

  const unknown = await source.callTool('delete_everything', {});
  assert.ok(isToolError(unknown as string));
  assert.match(unknown as string, /Unknown tool/);
});

test('compare_products through the ToolSource notifies the page', async () => {
  const seen: string[][] = [];
  const source = createCatalogToolSource({ cart: createCartStore(), onCompare: (productIds) => seen.push(productIds) });
  await source.callTool(TOOL_NAMES.compare, { product_ids: ['mon-pixelan-crisp-27', 'mon-pixelan-canvas-34'] });
  await source.callTool(TOOL_NAMES.compare, { product_ids: ['only-one'] });
  assert.deepEqual(seen, [['mon-pixelan-crisp-27', 'mon-pixelan-canvas-34']]);
});

test('add_to_cart changes only the simulated cart and refuses invalid or unavailable items', async () => {
  const cart = createCartStore();
  const source = createCatalogToolSource({ cart });

  const added = JSON.parse((await source.callTool(TOOL_NAMES.addToCart, { product_id: 'hp-sonaro-arc-anc', quantity: 2 })) as string);
  assert.equal(added.added.name, 'Sonaro Arc ANC');
  assert.match(added.note, /No order or payment/);
  assert.deepEqual(cart.getSnapshot(), [{ productId: 'hp-sonaro-arc-anc', quantity: 2 }]);

  for (const args of [
    { product_id: 'lap-orbis-flip-14' },
    { product_id: 'not-a-product' },
    { product_id: 'hp-sonaro-arc-anc', quantity: 0 },
    { product_id: 'hp-sonaro-arc-anc', quantity: 9 },
    { product_id: 'hp-sonaro-arc-anc', quantity: 4 },
    { product_id: 'hp-sonaro-arc-anc', price: 1 },
  ]) {
    const result = (await source.callTool(TOOL_NAMES.addToCart, args)) as string;
    assert.ok(isToolError(result), JSON.stringify(args));
  }
  assert.deepEqual(cart.getSnapshot(), [{ productId: 'hp-sonaro-arc-anc', quantity: 2 }], 'cart unchanged by refused calls');
});

test('product ids are read back from tool results for the chat product cards', () => {
  const result = JSON.stringify(data(runSearch({ category: 'mouse', limit: 2 })));
  assert.equal(productIdsInResult(result).length, 2);
  assert.deepEqual(productIdsInResult('Tool error: nope'), []);
  assert.deepEqual(productIdsInResult('{"id":"invented-id"}'), []);
});
