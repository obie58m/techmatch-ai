import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import {
  compareProducts,
  extractPriceLimit,
  filterByBudget,
  findProduct,
  queryCatalog,
  searchProducts,
} from '../src/catalog/catalog.ts';
import { PRODUCTS } from '../src/data/products.ts';
import { AVAILABILITIES, CATEGORIES } from '../src/types/product.ts';

const ids = (products: { id: string }[]) => products.map((product) => product.id);

test('the catalog holds about 20 complete products across all five categories', () => {
  assert.ok(PRODUCTS.length >= 18 && PRODUCTS.length <= 24, `has ${PRODUCTS.length}`);
  assert.equal(new Set(ids([...PRODUCTS])).size, PRODUCTS.length, 'ids are unique');
  for (const category of CATEGORIES) {
    assert.ok(PRODUCTS.some((product) => product.category === category), `has a ${category}`);
  }
  for (const product of PRODUCTS) {
    assert.ok(product.name && product.brand && product.description, product.id);
    assert.ok(product.price > 0, `${product.id} price`);
    assert.ok(product.specs.length >= 4, `${product.id} specs`);
    assert.ok(product.useCases.length > 0, `${product.id} use cases`);
    assert.ok(product.image.alt, `${product.id} image alt`);
    assert.equal(product.image.file, `${product.id}.webp`, `${product.id} image file`);
    assert.ok(existsSync(new URL(`../public/products/${product.image.file}`, import.meta.url)), `${product.id} photo exists`);
    assert.ok(AVAILABILITIES.includes(product.availability), `${product.id} availability`);
  }
});

test('products of one category share spec keys so they can be compared', () => {
  for (const category of CATEGORIES) {
    const keySets = PRODUCTS.filter((product) => product.category === category).map((product) =>
      product.specs.map((row) => row.key).join(','),
    );
    assert.equal(new Set(keySets).size, 1, category);
  }
});

test('search ranks matching products and understands synonyms and plurals', () => {
  const laptops = searchProducts('laptop programming');
  assert.ok(laptops.hits.length > 0);
  assert.ok(laptops.hits.every((hit) => hit.product.category === 'laptop'));
  assert.equal(laptops.partial, false);

  assert.deepEqual(
    ids(searchProducts('mice').hits.map((hit) => hit.product)).sort(),
    ids(PRODUCTS.filter((product) => product.category === 'mouse')).sort(),
  );
  assert.deepEqual(
    ids(searchProducts('Monitors').hits.map((hit) => hit.product)).sort(),
    ids(PRODUCTS.filter((product) => product.category === 'monitor')).sort(),
  );
  // Synonym: every laptop ranks above accessories whose descriptions merely mention a laptop.
  const notebook = searchProducts('notebook').hits;
  assert.ok(notebook.slice(0, 5).every((hit) => hit.product.category === 'laptop'));
  assert.ok(searchProducts('coding keyboard').hits.some((hit) => hit.product.id === 'kb-keyvale-k75-pro'));
});

test('wireless headphones search excludes the wired pair', () => {
  const found = ids(searchProducts('wireless headphones').hits.map((hit) => hit.product));
  assert.ok(found.includes('hp-sonaro-arc-anc'));
  assert.ok(!found.includes('hp-lumora-reference-w1'));
});

test('a search with no match returns no products', () => {
  const result = searchProducts('quantum toaster');
  assert.deepEqual(result.hits, []);
  assert.equal(result.partial, false);
  assert.deepEqual(queryCatalog({ text: 'quantum toaster' }).products, []);
});

test('a partly matching search returns the closest matches flagged partial', () => {
  const result = searchProducts('mechanical zebra');
  assert.equal(result.partial, true);
  assert.ok(result.hits.length > 0 && result.hits.every((hit) => hit.product.category === 'keyboard'));
  assert.deepEqual(searchProducts('mechanical zebra', { allowPartial: false }).hits, []);
});

test('budget filtering respects price range, category, wireless and availability', () => {
  const headphones = filterByBudget({ maxPrice: 150, category: 'headphones', wirelessOnly: true });
  assert.deepEqual(ids(headphones), ['hp-sonaro-buds-air', 'hp-sonaro-arc-anc']);

  const laptops = filterByBudget({ maxPrice: 1000, category: 'laptop' });
  assert.ok(laptops.every((product) => product.price <= 1000));
  assert.ok(laptops.some((product) => product.availability === 'out_of_stock'));

  const available = filterByBudget({ maxPrice: 100_000, category: 'laptop', inStockOnly: true });
  assert.equal(available[0].id, 'lap-orbis-lite-13', 'cheapest available laptop');
  assert.ok(available.every((product) => product.availability !== 'out_of_stock'));

  const priciest = filterByBudget({ maxPrice: 100_000, sort: 'price_desc' });
  assert.equal(priciest[0].id, 'lap-arcwell-forge-16');

  assert.deepEqual(filterByBudget({ maxPrice: 10 }), []);
  assert.deepEqual(ids(filterByBudget({ minPrice: 600, maxPrice: 700 })), ['mon-pixelan-canvas-34']);
});

test('typed budgets such as "under $1,000" become a price limit', () => {
  assert.deepEqual(extractPriceLimit('laptop under $1,000'), { text: 'laptop', maxPrice: 1000 });
  assert.deepEqual(extractPriceLimit('headphones below 150'), { text: 'headphones', maxPrice: 150 });
  assert.deepEqual(extractPriceLimit('monitor under 1k'), { text: 'monitor', maxPrice: 1000 });
  assert.deepEqual(extractPriceLimit('4k monitor'), { text: '4k monitor', maxPrice: null });

  const result = queryCatalog({ text: 'wireless headphones under $150' });
  assert.deepEqual(ids(result.products).sort(), ['hp-sonaro-arc-anc', 'hp-sonaro-buds-air']);
  const capped = queryCatalog({ text: 'laptop under $1000', maxPrice: 600 });
  assert.ok(capped.products.every((product) => product.price <= 600));
});

test('the storefront query combines category, filters and sort', () => {
  const result = queryCatalog({ category: 'monitor', sort: 'price_asc' });
  assert.deepEqual(ids(result.products), ['mon-lumora-view-24', 'mon-lumora-swift-27', 'mon-pixelan-crisp-27', 'mon-pixelan-canvas-34']);
  assert.equal(queryCatalog({}).products.length, PRODUCTS.length);
});

test('comparison uses actual catalog values and marks differences and the cheapest product', () => {
  const crisp = findProduct('mon-pixelan-crisp-27')!;
  const canvas = findProduct('mon-pixelan-canvas-34')!;
  const comparison = compareProducts([crisp, canvas]);
  assert.equal(comparison.cheapestId, 'mon-pixelan-crisp-27');
  assert.equal(comparison.mixedCategories, false);
  const resolution = comparison.rows.find((row) => row.key === 'resolution')!;
  assert.deepEqual(resolution.values, ['3840×2160 (4K UHD)', '3440×1440 (UWQHD)']);
  assert.equal(resolution.differs, true);
  assert.deepEqual(comparison.rows.find((row) => row.key === 'price')!.values, ['$429', '$649']);
  assert.equal(comparison.rows.find((row) => row.key === 'wireless')!.differs, false);
});

test('comparing mixed categories is flagged and missing specs are null', () => {
  const comparison = compareProducts([findProduct('lap-arcwell-air-14')!, findProduct('mouse-orbis-click-m2')!]);
  assert.equal(comparison.mixedCategories, true);
  assert.equal(comparison.rows.find((row) => row.key === 'cpu')!.values[1], null);
  assert.throws(() => compareProducts([findProduct('lap-arcwell-air-14')!]), /at least two/);
});
