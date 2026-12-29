// Layout regression checks (run by browser-check.mjs): the page must end at the footer, with no trailing blank
// space below it, in every catalog, comparison, dialog and assistant state and at every viewport size. Measured
// with DOM geometry and scroll positions, not screenshots.
//
// The bug these guard against: absolutely positioned .visually-hidden labels inside the assistant's scrolling log
// escaped the log (their containing block was the sticky panel, not the scroller) and extended the document's
// scrollable height by the height of the whole conversation, so the page scrolled far past the footer and the
// sticky assistant and compare tray stopped well above the viewport's bottom. The compare tray also used to sit
// after the footer, adding its own band of page below it.
//
// AI states are MOCKED here: the checks insert static conversation markup (the same elements and class names
// ChatTurnView renders: questions with hidden labels, tool activity, a pending approval, product groups, a typing
// indicator) into the log. No AI account answers in this browser, so this tests layout only, not a real AI
// conversation, streaming or the SDK's approval flow.

export const LAYOUT_VIEWPORTS = [
  { width: 1920, height: 944 },
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 900, height: 1100 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
];

const TOLERANCE = 1; // px: sub-pixel rounding only

/** Document and element geometry, in page coordinates (top/bottom) and viewport coordinates (vTop/vBottom). */
function measure(page) {
  return page.evaluate(() => {
    const box = (element) => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { top: rect.top + scrollY, bottom: rect.bottom + scrollY, vTop: rect.top, vBottom: rect.bottom, height: rect.height };
    };
    const cards = document.querySelectorAll('.product-grid > li');
    return {
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight,
      scrollY,
      app: box(document.querySelector('.app')),
      footer: box(document.querySelector('.site-footer')),
      tray: box(document.querySelector('.compare-tray')),
      assistant: box(document.getElementById('assistant')),
      docked: document.getElementById('assistant')?.dataset.docked === 'true',
      lastCard: box(cards[cards.length - 1] ?? null),
    };
  });
}

const scrollToY = (page, y) =>
  page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);

const waitForCards = (page, count) =>
  page.waitForFunction((n) => document.querySelectorAll('.product-grid > li').length === n, count);

/** Static markup for one mocked assistant turn: see the note at the top of this file. */
const MOCK_TURN = (index) => `
  <p class="turn__question"><span class="visually-hidden">You asked: </span>Mocked question ${index}</p>
  <ul class="tool-activity" aria-label="Catalog tools used">
    <li class="tool-activity__item tool-activity__item--done"><span class="tool-activity__label">Searched the catalog</span><span class="tool-activity__status">Done</span></li>
  </ul>
  <div class="turn__answer">
    <p>${'Mocked answer text for layout measurement only. '.repeat(8)}</p>
    <div class="approval" role="group" aria-label="Approval needed">
      <p class="approval__title">The assistant wants to: <strong>add a product to the cart</strong></p>
      <p class="approval__note">Mocked approval card.</p>
    </div>
    <details class="product-group product-group--matches" open>
      <summary class="product-group__head"><span class="product-group__title">Other search matches (2)</span></summary>
      <ul class="mini-products"><li class="mini-product"><span class="visually-hidden">Mocked match</span>Mocked product</li></ul>
    </details>
    <p class="typing" aria-label="The assistant is thinking"><span></span><span></span><span></span></p>
  </div>`;

export async function runLayoutChecks({ browser, base, check, shots }) {
  for (const viewport of LAYOUT_VIEWPORTS) {
    const size = `${viewport.width}x${viewport.height}`;
    const mobile = viewport.width < 640;
    const page = await browser.newPage({ viewport, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
    await page.goto(base, { waitUntil: 'networkidle' });
    await waitForCards(page, 20);

    /** The page ends at the footer, and nothing (not even the assistant's log) makes the document taller. */
    const endsAtFooter = async (state) => {
      const g = await measure(page);
      const trailing = g.scrollHeight - g.footer.bottom;
      check(`layout ${size} ${state}: no space below the footer`, Math.abs(trailing) <= TOLERANCE,
        `trailing ${trailing.toFixed(1)}px, scrollHeight ${g.scrollHeight}, app ${g.app.bottom.toFixed(0)}`);
      return g;
    };

    /** At the very bottom: the footer meets the viewport's bottom, the tray rests above it, the docked assistant fills the viewport. */
    const bottomIsClean = async (state, screenshot) => {
      await scrollToY(page, 1e7);
      const g = await measure(page);
      const problems = [];
      if (Math.abs(g.scrollY + g.innerHeight - g.scrollHeight) > TOLERANCE) problems.push(`not at end: ${g.scrollY}+${g.innerHeight}≠${g.scrollHeight}`);
      if (Math.abs(g.footer.vBottom - g.innerHeight) > TOLERANCE) problems.push(`footer bottom ${g.footer.vBottom.toFixed(1)} ≠ viewport ${g.innerHeight}`);
      if (g.tray && g.tray.vBottom > g.footer.vTop + TOLERANCE) problems.push(`tray (bottom ${g.tray.vBottom.toFixed(1)}) is not above the footer (top ${g.footer.vTop.toFixed(1)})`);
      if (g.tray && g.lastCard && g.lastCard.vBottom > g.tray.vTop + TOLERANCE) problems.push('tray covers the last product');
      if (g.docked && (Math.abs(g.assistant.vTop) > TOLERANCE || Math.abs(g.assistant.vBottom - g.innerHeight) > TOLERANCE)) {
        problems.push(`docked assistant at ${g.assistant.vTop.toFixed(1)}–${g.assistant.vBottom.toFixed(1)}`);
      }
      check(`layout ${size} ${state}: bottom of page is clean`, problems.length === 0, problems.join('; '));
      if (screenshot) await page.screenshot({ path: `${shots}/layout-${size}-${screenshot}.png` });
      await scrollToY(page, 0);
    };

    // A. All 20 products.
    const all = await endsAtFooter('all 20 products');
    check(`layout ${size}: page is at least as tall as the viewport`, all.scrollHeight >= all.innerHeight - TOLERANCE);
    await bottomIsClean('all 20 products');

    // F. Four products in the compare tray; mid-page the tray floats at the viewport's bottom.
    const compareButtons = page.locator('.product-card__compare');
    for (let index = 0; index < 4; index += 1) await compareButtons.nth(index).click();
    check(`layout ${size}: compare tray holds 4`, (await page.locator('.compare-tray__item').count()) === 4);
    await scrollToY(page, Math.round(all.scrollHeight / 2));
    const middle = await measure(page);
    check(`layout ${size} tray mid-page: floats at the viewport's bottom`,
      middle.tray.vBottom <= middle.innerHeight + TOLERANCE && middle.tray.vBottom >= middle.innerHeight - 40,
      `tray ${middle.tray.vTop.toFixed(0)}–${middle.tray.vBottom.toFixed(0)} in ${middle.innerHeight}`);
    if (middle.docked) {
      check(`layout ${size} mid-page: docked assistant fills the viewport`,
        Math.abs(middle.assistant.vTop) <= TOLERANCE && Math.abs(middle.assistant.vBottom - middle.innerHeight) <= TOLERANCE);
    }
    await scrollToY(page, 0);
    await endsAtFooter('all products + tray');
    await bottomIsClean('all products + tray');

    // B. Two products (with the tray).
    await page.fill('#catalog-search', 'wireless headphones under $150');
    await waitForCards(page, 2);
    await endsAtFooter('2 products + tray');
    await bottomIsClean('2 products + tray', 'two-products-bottom');

    // D/E/I/J (mocked). A long conversation with hidden labels, approvals, product groups and a typing indicator.
    const before = await measure(page);
    await page.evaluate((turns) => {
      const log = document.querySelector('.assistant__log');
      for (const html of turns) {
        const item = document.createElement('li');
        item.className = 'turn';
        item.dataset.layoutMock = '';
        item.innerHTML = html;
        log.append(item);
      }
    }, Array.from({ length: 12 }, (_, index) => MOCK_TURN(index + 1)));
    const withChat = await endsAtFooter('long mocked conversation');
    check(`layout ${size} mocked conversation: document height unchanged`,
      Math.abs(withChat.scrollHeight - before.scrollHeight) <= TOLERANCE, `${before.scrollHeight} → ${withChat.scrollHeight}`);
    const independent = await page.evaluate(() => {
      const log = document.querySelector('.assistant__log');
      const pageY = window.scrollY;
      log.scrollTop = log.scrollHeight;
      return { scrolls: log.scrollHeight > log.clientHeight, logMoved: log.scrollTop > 0, pageStill: window.scrollY === pageY };
    });
    check(`layout ${size} mocked conversation: log scrolls on its own`,
      independent.scrolls && independent.logMoved && independent.pageStill, JSON.stringify(independent));
    await bottomIsClean('long mocked conversation', 'mocked-chat-bottom');
    await page.evaluate(() => document.querySelectorAll('[data-layout-mock]').forEach((node) => node.remove()));

    // G. Compare dialog opened and closed.
    await page.getByRole('button', { name: 'Compare now' }).click();
    await page.getByRole('dialog', { name: 'Compare products' }).waitFor();
    await page.keyboard.press('Escape');
    await endsAtFooter('after compare dialog');

    // H. Cart drawer opened and closed.
    await page.locator('.product-grid > li').first().getByRole('button', { name: /^Add to cart/ }).click();
    await page.getByRole('button', { name: /^Open cart/ }).click();
    await page.getByRole('dialog', { name: 'Your cart' }).waitFor();
    await page.keyboard.press('Escape');
    await endsAtFooter('after cart drawer');

    // C. No matching products.
    await page.fill('#catalog-search', 'zzzz no such product');
    await page.getByRole('heading', { name: 'No matching products' }).waitFor();
    await endsAtFooter('no matches');
    await bottomIsClean('no matches');

    // K. Back to the full catalog.
    await page.fill('#catalog-search', '');
    await waitForCards(page, 20);
    await endsAtFooter('reset to 20');
    await bottomIsClean('reset to 20');
    await page.close();
  }

  // L. One page resized across every breakpoint, with two products and a tray.
  const page = await browser.newPage({ viewport: LAYOUT_VIEWPORTS[0] });
  await page.goto(base, { waitUntil: 'networkidle' });
  await waitForCards(page, 20);
  await page.locator('.product-card__compare').nth(0).click();
  await page.locator('.product-card__compare').nth(1).click();
  await page.fill('#catalog-search', 'wireless headphones under $150');
  await waitForCards(page, 2);
  for (const viewport of [...LAYOUT_VIEWPORTS, LAYOUT_VIEWPORTS[1]]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(150);
    await scrollToY(page, 1e7);
    const g = await measure(page);
    check(`layout resize → ${viewport.width}x${viewport.height}: page ends at the footer`,
      Math.abs(g.scrollHeight - g.footer.bottom) <= TOLERANCE && Math.abs(g.footer.vBottom - g.innerHeight) <= TOLERANCE,
      `scrollHeight ${g.scrollHeight}, footer bottom ${g.footer.bottom.toFixed(1)}`);
  }
  await page.close();
}
