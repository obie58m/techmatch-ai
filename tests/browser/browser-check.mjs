// Browser checks for TechMatch AI: rendering, search, filters, comparison, cart, keyboard navigation, responsive
// layouts, page-height layout regressions (layoutChecks.mjs) and an axe-core accessibility audit. Self-contained: it starts its own Vite dev server on a free port with
// an empty env folder (so no personal .env.local site key is used), runs headless Chromium, then stops the server.
//
//   npx playwright install chromium   # once per machine
//   npm run test:browser              # UPDATE_SCREENSHOTS=1 also refreshes docs/screenshots
//   TEST_URL=https://… npm run test:browser   # checks a deployed build instead of starting a dev server

import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { runLayoutChecks } from './layoutChecks.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const AXE_SOURCE = readFileSync(join(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf8');
const SHOTS = process.env.UPDATE_SCREENSHOTS === '1' ? join(ROOT, 'docs/screenshots') : mkdtempSync(join(tmpdir(), 'techmatch-shots-'));
mkdirSync(SHOTS, { recursive: true });

const TEST_URL = process.env.TEST_URL?.trim();
const emptyEnvDir = mkdtempSync(join(tmpdir(), 'techmatch-env-'));
let server = null;
if (!TEST_URL) {
  server = await createServer({
    root: ROOT,
    envDir: emptyEnvDir,
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  await server.listen();
}
const BASE = TEST_URL || server?.resolvedUrls?.local[0];
if (!BASE) throw new Error('Vite did not report a local URL');
console.log(`${TEST_URL ? 'Testing deployed site' : 'Dev server'}: ${BASE}  ·  screenshots: ${SHOTS}`);

const results = [];
const check = (name, pass, detail = '') => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** Runs axe-core on the page (WCAG 2 A/AA rules) and records serious or critical violations as failures. */
async function audit(page, label) {
  await page.addScriptTag({ content: AXE_SOURCE });
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
    return result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, target: v.nodes[0]?.target.join(' ') }));
  });
  const blocking = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const minor = violations.filter((v) => !blocking.includes(v));
  check(`axe (${label}): no serious/critical WCAG A/AA violations`, blocking.length === 0,
    blocking.map((v) => `${v.id}×${v.nodes} @ ${v.target}`).join('; '));
  if (minor.length) console.log(`  axe minor (${label}):`, minor.map((v) => `${v.id}×${v.nodes}`).join(', '));
}

const browser = await chromium.launch();
try {
  // ── Desktop ────────────────────────────────────────────────────────────
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  const consoleWarnings = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
    if (msg.type() === 'warning') consoleWarnings.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));
  await page.goto(BASE, { waitUntil: 'networkidle' });

  const cards = page.locator('.product-grid > li');
  check('renders 20 sample products', (await cards.count()) === 20, `${await cards.count()}`);
  check('sample-data banner visible', await page.getByText('fictional sample data').first().isVisible());
  check('assistant docked on desktop', (await page.locator('#assistant[data-docked="true"]').count()) === 1);
  await page.waitForTimeout(1500);
  const connText = (await page.locator('.connection').innerText()).replace(/\s+/g, ' ');
  check('connection state shown (no AI Wallet in test browser)', /Connect your own AI|AI Wallet|free answer/i.test(connText), connText.slice(0, 120));
  check('SDK ConnectButton rendered', (await page.locator('.connection button').count()) >= 1);
  check('suggestions disabled while not connected', await page.locator('.suggestion').first().isDisabled());
  check('TensorPass attribution present', await page.getByRole('link', { name: 'TensorPass AI Connect' }).first().isVisible());
  await page.screenshot({ path: `${SHOTS}/desktop.png` });
  await audit(page, 'desktop home');

  // Search with a typed budget
  await page.fill('#catalog-search', 'wireless headphones under $150');
  check('search "wireless headphones under $150" → 2 products', (await cards.count()) === 2, `${await cards.count()}`);
  const names = await page.locator('.product-card__name').allInnerTexts();
  check('…the two wireless pairs under $150', names.sort().join('|') === 'Sonaro Arc ANC|Sonaro Buds Air', names.join(', '));

  // No match
  await page.fill('#catalog-search', 'quantum toaster');
  check('no-match search shows empty state', await page.getByRole('heading', { name: 'No matching products' }).isVisible());
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  check('clear restores all products', (await cards.count()) === 20);

  // Category + filters
  await page.getByRole('button', { name: /^Monitors/ }).click();
  check('category Monitors → 4', (await cards.count()) === 4);
  check('category button aria-pressed', (await page.getByRole('button', { name: /^Monitors/ }).getAttribute('aria-pressed')) === 'true');
  await page.getByRole('button', { name: 'All products 20' }).click();
  await page.getByRole('button', { name: '≤ $100' }).click();
  const prices = await page.locator('.product-card__price').allInnerTexts();
  check('budget ≤ $100 filter', prices.every((p) => Number(p.replace(/[$,]/g, '')) <= 100), prices.join(' '));
  await page.getByLabel('Wireless only').check();
  check('wireless + ≤$100 narrows further', (await cards.count()) >= 1 && (await cards.count()) < prices.length);
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await page.selectOption('select', 'price_asc');
  const sorted = (await page.locator('.product-card__price').allInnerTexts()).map((p) => Number(p.replace(/[$,]/g, '')));
  check('sort price low→high', sorted.every((v, i) => i === 0 || sorted[i - 1] <= v));
  await page.selectOption('select', 'relevance');

  // Comparison
  await page.getByRole('button', { name: /Compare Pixelan Crisp 27 4K/ }).click();
  await page.getByRole('button', { name: /Compare Lumora View 24 QHD/ }).click();
  check('compare tray shows 2 picks', (await page.locator('.compare-tray__item').count()) === 2);
  const opener = page.getByRole('button', { name: 'Compare now' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Compare products' });
  check('compare dialog opens', await dialog.isVisible());
  const refresh = await dialog.locator('tr', { has: page.locator('th', { hasText: 'Refresh rate' }) }).innerText();
  check('compare table shows actual values', refresh.includes('60 Hz') && refresh.includes('75 Hz'), refresh.replace(/\s+/g, ' '));
  check('cheapest marked', (await dialog.getByText('Lowest price').count()) === 1);
  await page.screenshot({ path: `${SHOTS}/compare.png` });
  await audit(page, 'compare dialog');
  await page.keyboard.press('Escape');
  check('Escape closes compare dialog', !(await dialog.isVisible()));
  check('focus returns to opener', await opener.evaluate((el) => el === document.activeElement));
  await page.getByRole('button', { name: 'Clear', exact: true }).click();

  // Cart
  await page.getByRole('button', { name: 'Add to cart Keyvale K75 Pro' }).click();
  await page.getByRole('button', { name: 'Add to cart Keyvale K75 Pro' }).click();
  check('cart count updates', (await page.getByRole('button', { name: /Open cart, 2 items/ }).count()) === 1);
  check('out-of-stock product cannot be added', await page.getByRole('button', { name: 'Unavailable Orbis Flip 14' }).isDisabled());
  await page.getByRole('button', { name: /Open cart/ }).click();
  const cart = page.getByRole('dialog', { name: 'Your cart' });
  check('cart drawer lists line', (await cart.locator('.cart-line__name').allInnerTexts()).join() === 'Keyvale K75 Pro');
  check('checkout disabled (simulated)', await cart.getByRole('button', { name: 'Checkout unavailable' }).isDisabled());
  await cart.getByRole('button', { name: 'Decrease quantity of Keyvale K75 Pro' }).click();
  check('quantity stepper works', (await page.getByRole('button', { name: /Open cart, 1 item/ }).count()) === 1);
  await page.screenshot({ path: `${SHOTS}/cart.png` });
  await audit(page, 'cart drawer');
  await cart.getByRole('button', { name: 'Empty cart' }).click();
  await page.keyboard.press('Escape');

  // Details dialog
  await page.getByRole('button', { name: 'Details for Arcwell Air 14' }).click();
  const details = page.getByRole('dialog', { name: 'Arcwell Air 14' });
  check('details dialog shows full specs', (await details.getByText('16 GB LPDDR5').count()) === 1);
  await audit(page, 'details dialog');
  await page.keyboard.press('Escape');

  // Keyboard navigation
  await page.locator('body').click({ position: { x: 5, y: 400 } });
  await page.keyboard.press('/');
  check('"/" focuses search', await page.locator('#catalog-search').evaluate((el) => el === document.activeElement));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.keyboard.press('Tab');
  check('first Tab reaches skip link', (await page.evaluate(() => document.activeElement?.textContent)) === 'Skip to products');
  const focusOrder = [];
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    focusOrder.push(await page.evaluate(() => {
      const el = document.activeElement;
      return `${el?.tagName}:${(el?.getAttribute('aria-label') || el?.textContent || '').trim().slice(0, 24)}`;
    }));
  }
  check('Tab moves through header, categories, filters', focusOrder.some((f) => f.includes('Laptops')) && focusOrder.some((f) => f.startsWith('INPUT')), focusOrder.join(' › '));
  const laptopsChip = page.getByRole('button', { name: /^Laptops/ });
  await laptopsChip.focus();
  await page.keyboard.press('Enter');
  check('Enter activates category chip', (await laptopsChip.getAttribute('aria-pressed')) === 'true' && (await cards.count()) === 5);
  const focusVisible = await laptopsChip.evaluate((el) => getComputedStyle(el).outlineStyle !== 'none');
  check('visible focus outline', focusVisible);

  check('no console errors on desktop', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  console.log('console warnings:', consoleWarnings.map((w) => w.slice(0, 160)));
  await page.close();

  // ── Tablet ─────────────────────────────────────────────────────────────
  const tablet = await browser.newPage({ viewport: { width: 900, height: 1100 } });
  await tablet.goto(BASE, { waitUntil: 'networkidle' });
  check('tablet: assistant becomes a drawer', (await tablet.locator('#assistant[data-docked="false"]').count()) === 1);
  check('tablet: no horizontal overflow', await tablet.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await tablet.screenshot({ path: `${SHOTS}/tablet.png` });
  await audit(tablet, 'tablet');
  await tablet.close();

  // ── Mobile ─────────────────────────────────────────────────────────────
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const mobileErrors = [];
  mobile.on('pageerror', (err) => mobileErrors.push(String(err)));
  await mobile.goto(BASE, { waitUntil: 'networkidle' });
  check('mobile: no horizontal overflow', await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('mobile: filters collapsed behind toggle', !(await mobile.getByLabel('Wireless only').isVisible()));
  await mobile.getByRole('button', { name: 'Show filters' }).click();
  check('mobile: filter toggle expands', await mobile.getByLabel('Wireless only').isVisible());
  await mobile.screenshot({ path: `${SHOTS}/mobile.png` });
  await audit(mobile, 'mobile catalog');
  const askButton = mobile.getByRole('button', { name: /AI/ }).first();
  await askButton.click();
  const drawer = mobile.locator('#assistant');
  await mobile.waitForTimeout(400);
  check('mobile: assistant drawer opens as dialog', (await drawer.getAttribute('role')) === 'dialog' && (await drawer.getAttribute('data-open')) === 'true');
  check('mobile: page behind drawer is inert', await mobile.locator('.app__page').evaluate((el) => el.inert === true));
  check('mobile: focus moved into drawer', await mobile.evaluate(() => document.getElementById('assistant')?.contains(document.activeElement) ?? false));
  await mobile.screenshot({ path: `${SHOTS}/mobile-assistant.png` });
  await audit(mobile, 'mobile assistant drawer');
  await mobile.keyboard.press('Escape');
  await mobile.waitForTimeout(300);
  check('mobile: Escape closes drawer', (await drawer.getAttribute('data-open')) === 'false');
  check('mobile: focus returns to Ask AI button', await askButton.evaluate((el) => el === document.activeElement));
  check('mobile: no page errors', mobileErrors.length === 0, mobileErrors.join(' | '));
  await mobile.close();

  // ── Layout: no trailing space below the footer, at six viewport sizes ───
  await runLayoutChecks({ browser, base: BASE, check, shots: SHOTS });
} finally {
  await browser.close();
  await server?.close();
  rmSync(emptyEnvDir, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} browser checks passed`);
process.exit(failed.length ? 1 : 0);
