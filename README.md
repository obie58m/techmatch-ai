# TechMatch AI

An electronics shopping assistant that runs on **the visitor's own AI account** through
[TensorPass AI Connect](https://tensorpass.app/docs). It is an original portfolio project: a polished storefront
with search, filters, comparison and a simulated cart, plus an AI assistant whose recommendations are grounded in
the store's catalog through validated in-page tools.

**[▶ Live demo: techmatch-ai-neon.vercel.app](https://techmatch-ai-neon.vercel.app)** ·
[Source on GitHub](https://github.com/obie58m/techmatch-ai) ·
[Production verification](#production-deployment-and-manual-verification)

To chat with the assistant, connect your own AI account with [AI Wallet](#installation-and-setup). Anonymous TensorPass
free answers were **not** available in the production check (see [Known limitations](#known-limitations)).

> **Sample data notice.** Every product, brand, specification and price in TechMatch AI is fictional. Product
> photos are original **AI-generated images** of unbranded devices (see [Product photos](#product-photos)). The cart
> is simulated: there is no checkout, payment or order.

![TechMatch AI in production: a real conversation over AI Wallet, with catalog tool calls and a comparison](docs/screenshots/live-conversation.png)

*Production, connected through AI Wallet to the project owner's ChatGPT account. The assistant searched the catalog,
compared two laptops and preselected them in the compare tray.*

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [How the TensorPass AI Connect integration works](#how-the-tensorpass-ai-connect-integration-works)
- [Installation and setup](#installation-and-setup)
- [Environment variables](#environment-variables)
- [Example interactions](#example-interactions)
- [Testing](#testing)
- [Production deployment and manual verification](#production-deployment-and-manual-verification)
- [Manual test checklist (real AI conversation)](#manual-test-checklist-real-ai-conversation)
- [Screenshots](#screenshots)
- [Product photos](#product-photos)
- [Known limitations](#known-limitations)
- [AI model assistance disclosure](#ai-model-assistance-disclosure)

## Features

**Storefront (works without AI)**

- A frosted, sticky header with TechMatch AI branding, a pill search box (press <kbd>/</kbd> to focus it) and a cart
  button, under a slim sample-data notice.
- A photo hero with "Ask TechMatch AI" (focuses the docked assistant, or opens the drawer on smaller screens) and
  "Browse products" calls to action.
- Free-text search with synonyms, plurals and typed budgets: "wireless headphones under $150" applies a $150 price
  limit. When nothing matches every word, the closest matches are shown and labelled as such.
- Category tiles with a product photo and count (laptops, monitors, keyboards, headphones, mice). They scroll
  sideways on phones.
- Filters: a budget slider, quick budgets, "Available now", "Wireless only", and sorting.
- Product cards with a studio photo, brand, a two-line description, key specs, price and availability, an on-photo
  compare toggle and a full details dialog with a two-column layout. Phones get a compact two-column grid.
- Side-by-side comparison of 2 to 4 products. Rows that differ are highlighted and the lowest price is marked.
- A simulated cart with quantity steppers that persists in `localStorage`. Checkout is disabled.
- Responsive layouts. Desktop (≥1200 px) has a docked assistant. Tablet and mobile have a slide-over assistant
  drawer and collapsible filters.
- Accessibility: a skip link, labelled controls, `aria-pressed` toggles, native `<dialog>` modals (focus trap,
  Escape, focus return), an inert page behind the mobile drawer, polite live regions, visible focus outlines and
  reduced-motion support.
- Empty, loading and error states: a no-match state with a reset action, connection progress indicators, a typing
  indicator, error boundaries around the catalog and the assistant, and failed-answer retry.

**AI assistant (TensorPass AI Connect)**

- A real connection to the visitor's AI account: AI Wallet (ChatGPT, Claude, Gemini, Grok, OpenRouter or an API
  key, held in the wallet), web account sign-in, or TensorPass free answers when a site key is configured.
- A distinct UI for every SDK connection state: `checking`, `noWallet`, `disconnected`, `connecting`,
  `signingIn` (with **Cancel**), `connected` (provider and model, with **Disconnect** or **Sign out**) and `error`.
- Streaming answers rendered with the SDK's own Markdown part (`AnswerText`), which also applies the SDK's link guard.
- Conversation history, **Stop** while answering, **New chat**, and **Try again** for failed answers.
- Five validated catalog tools that run in the page. Every tool call is shown with its status, described with the
  filters the tool actually applied.
- Product cards under each answer, in two clearly labelled groups:
  - **In the AI's answer**: catalog products the answer names, each tagged "In answer".
  - **Other search matches**: products the tools returned but the answer does not name, tagged "Search match" and
    marked as not recommendations. This group is collapsed when the answer names products.

  Each group has its own **Show in the catalog** action. The catalog grid then states which set it shows. Turns that
  compared products also offer **Open comparison table**.
- `add_to_cart` with **explicit approval**: an approval card with Approve and Decline appears before every call.
- Attribution to TensorPass in the assistant footer and the site footer, using the SDK's `BrandMark`.

## Technology stack

| Area | Choice |
| --- | --- |
| UI | React 19, TypeScript 6 (strict), plain CSS with design tokens |
| Build and lint | Vite 8, ESLint 10 (typescript-eslint, react-hooks, react-refresh) |
| AI | `@tensorpass/aiconnect` 0.1.27, `@tensorpass/aiconnect-react` 0.1.27 |
| Tests | Node's built-in test runner (`node --test`, TypeScript via Node's type stripping) |
| Browser checks | Playwright (Chromium) + axe-core accessibility audits, both dev dependencies |

No UI framework, state library or CSS framework was added. The only additions beyond the Vite starter are the two
AI Connect packages and the `playwright` and `axe-core` dev dependencies used for browser tests.

## Architecture

```
src/
  main.tsx                 AiConnectProvider + SDK styles + app styles
  App.tsx                  Page state: search, category, filters, compare, cart, assistant drawer
  ai/
    client.ts              The single AiConnect client (site key from VITE_TENSORPASS_SITE_KEY)
    assistantTools.ts      The ToolSource instance, built once at module level
    approval.ts            Approval policy: mode "ask" + an "ask" rule for add_to_cart
    systemPrompt.ts        Grounding instructions and suggested questions
    freeAnswerStatus.ts    What the connection bar says about TensorPass free answers (from state.free)
    callback.ts            Return page for web account sign-in (finishSignIn)
  catalog/catalog.ts       Pure search, filtering, sorting and comparison (no React, no SDK)
  data/products.ts         20 fictional products, labels
  tools/
    toolDefinitions.ts     Tool names and definitions (JSON Schema + MCP annotations) the model sees
    validation.ts          Strict argument readers that return model-readable errors
    productTools.ts        Per-tool argument readers and pure handlers
    catalogToolSource.ts   ToolSource for AI Connect: a handler per tool name, toolError on failure
    answerProducts.ts      Product ids in tool results; products named in an answer vs other matches
  state/                   Simulated cart store (useSyncExternalStore) and hooks for the cart and compare selection
  components/              Storefront UI, modal, error boundary
    assistant/             Assistant panel, connection status, chat turns, tool labels
  types/                   Product, cart, filter and assistant types
  utils/                   Formatting, media query hook, product photo URLs
  styles/                  tokens.css (palette, type, spacing, radius, depth) and app.css
public/products/           20 product photos and the hero image (WebP)
tests/                     Unit and integration tests
  browser/                 browser-check.mjs (features, accessibility) and layoutChecks.mjs (page height)
callback.html              Second Vite entry: the sign-in return page
```

Design decisions:

- **One source of truth.** The storefront and the AI tools call the same pure functions in `catalog/catalog.ts`,
  so the assistant can only report what the UI shows.
- **Pure handlers, thin adapter.** Tool handlers return `{ ok, data } | { ok: false, error }`. The adapter in
  `catalogToolSource.ts` converts them to the SDK's `string` results and wraps failures with `toolError()`, so the
  model reads a failed call as a failure and corrects it.
- **Small modules with one job.** Tool schemas, argument readers, handlers and the SDK adapter live in separate
  files. The adapter maps each tool name to a handler in a typed `Record<ToolName, Handler>`, so adding a tool means
  adding a definition and a handler, and the compiler reports a tool without one. The chat's activity labels reuse
  the tools' own argument readers instead of parsing arguments a second time. Shared limits such as `MAX_COMPARE`
  are defined once.
- **No backend.** The tools run in the page, as AI Connect's own in-memory `ToolSource` demo does. There is no
  OpenAI or Anthropic backend and no provider key anywhere.

## How the TensorPass AI Connect integration works

All APIs below were checked against the installed type definitions (`node_modules/@tensorpass/*/dist/*.d.ts`), the
official React quickstart and the AI Connect repository's demo.

1. **Client and provider.** `src/ai/client.ts` creates one `new AiConnect({ siteKey, signInCallback: '/callback.html' })`.
   `main.tsx` wraps the app in `<AiConnectProvider client={aiClient} locale="en">` and imports
   `@tensorpass/aiconnect-react/styles.css`.
2. **Connection.** `ConnectionStatus` reads `useAiConnect().state` and renders every `ConnectionState`. Connecting
   uses the SDK's `<ConnectButton />`, which opens the SDK's connect window: install AI Wallet, approve the site, or
   sign in to a web account. **Disconnect** calls `client.disconnect()`, **Sign out** calls `client.signOut()` for web
   accounts, and **Cancel** during `signingIn` calls `client.cancelSignIn()`. A wallet approval is cancelled in the
   AI Wallet window itself; the SDK has no page-side cancel for it.
3. **Chat.** `AssistantPanel` calls `useAiChat({ system: SYSTEM_PROMPT, tools: assistantTools, approval: APPROVAL })`.
   It renders `turns` (question, `tools` activity and streamed `answer`). It uses `send`, `stop`, `reset`,
   `dropFailedTurn`, `busy`, `error`, `answering` (true for a wallet, a signed-in account or free answers)
   and `linkAllowed`. The connection bar reads free-answer status from `useAiConnect().state.free`
   (`src/ai/freeAnswerStatus.ts`).
4. **Tools.** `createCatalogToolSource()` implements the SDK's `ToolSource` interface (`listTools`, `callTool`). The
   SDK's conversation loop sends the tool definitions to the visitor's model, runs the calls in the page and feeds
   the results back until the model answers in text.
5. **Approval.** The four catalog tools carry `annotations.readOnlyHint: true`, so the SDK runs them without a card.
   `add_to_cart` has `readOnlyHint: false` and an explicit `{ tool: 'add_to_cart', effect: 'ask' }` rule. The SDK
   holds the call and gives its `ToolActivity` an `approval.status` of `pending` and a `decide()` callback. The
   assistant draws its own approval card that calls `decide('approve')` or `decide('decline')`.
6. **Grounding.** The system prompt requires a tool call before any recommendation and forbids invented products,
   specs or prices. Tool results contain only catalog values. Empty results carry an explicit note telling the model
   not to suggest products outside the catalog. The AI search uses strict matching, so a loose partial match
   cannot surface an unrelated product.
7. **Attribution.** The assistant footer shows the SDK's `BrandMark` and "Powered by TensorPass AI Connect". The site
   footer links the docs.

### Tools

| Tool | Arguments (validated) | Returns |
| --- | --- | --- |
| `search_products` | `query?` (≤120 chars), `category?`, `max_price?`, `wireless_only?`, `in_stock_only?`, `limit?` (1–10) | Matching products with real prices, availability, key specs |
| `filter_by_budget` | `max_price` (required), `min_price?` (≤ max), `category?`, `wireless_only?`, `in_stock_only?`, `sort?` | Products in range sorted by price (for "cheapest" questions) |
| `get_product_details` | `product_id` (must exist) | Full description and specification table |
| `compare_products` | `product_ids` (2–4 distinct, existing ids) | Spec-by-spec rows, which differ, cheapest id. Also preselects the products in the page's compare tray |
| `add_to_cart` | `product_id`, `quantity?` (1–5) | Simulated cart line. Refuses out-of-stock items and over-limit quantities. Requires approval |

Validation rejects unknown argument names, wrong types, negative or absurd prices, out-of-range integers, unknown or
duplicate ids, and `min_price > max_price`. A numeric string such as `"150"` is accepted as its number, because
models often send numbers as text.

**Optional arguments.** Some models fill every optional argument with a placeholder. For example, a question about an
espresso machine was sent as `{ query: "espresso machine", category: "laptop", max_price: 0 }`. The tools handle
this as follows:

- `max_price: 0` and `limit: 0` in `search_products` mean "not set". No product is free, so a $0 limit would
  only hide the catalog. Each search result lists such values under `ignored_arguments`.
- `category` or `query` values of `""`, `"any"`, `"all"` or `"none"` mean "not set".
- `filter_by_budget` requires a `max_price` greater than 0.
- Each result includes `applied_filters`, and the chat's activity row shows exactly those filters.
- A real category the model chose is kept and shown, because the tool cannot know it was unintended.
- When nothing matches, the note says either that nothing in the whole catalog matches the keywords, or that
  products match the keywords but not the filters. In the second case the model is told to remove a filter only if
  the visitor did not ask for it.
- The system prompt also tells the model to leave out filters the visitor did not ask for.

## Installation and setup

Requirements: Node.js **22.18 or later** (developed on v26.13.1; the tests run TypeScript with Node's built-in type
stripping) and npm.

```bash
git clone https://github.com/obie58m/techmatch-ai.git
cd techmatch-ai
npm ci                          # or npm install
cp .env.example .env.local      # optional: paste your site key (see below)
npm run dev                     # http://127.0.0.1:5173
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`. If port 5173 is already in use,
Vite picks the next free port and prints it.

To try the AI assistant you need **one** of the following:

- **AI Wallet** with an AI account connected: Chrome, Edge, Brave or Opera via the
  [Chrome Web Store](https://chromewebstore.google.com/detail/ai-wallet/gkmgamdkmlidbjfmheeghkcjdofdafge), Firefox via
  [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/ai-wallet/), or the TensorPass app on iOS and
  Android. This works without a site key.
- **A site key** (below), which enables TensorPass free answers (3 per visitor per 24 hours) and "Sign in with
  TensorPass". OpenRouter sign-in is offered either way.

### Manual step: get a TensorPass site key

I did not create a key or any credential for this project. Pick one of these options:

1. `npx @tensorpass/aiconnect site-key <your-domain>` opens a TensorPass sign-in in your browser, creates the key
   and prints it.
2. Or sign in at <https://plan.tensorpass.app/sites> and create a key for your domain.

The key starts with `tpk_`. It is **public**: it grants no access by itself and works on `http://localhost` and
`http://127.0.0.1` at any port. Put it in `.env.local`, which is git-ignored by the `*.local` rule:

```dotenv
VITE_TENSORPASS_SITE_KEY=tpk_your_key_here
```

Restart `npm run dev` after editing `.env.local`. For a production build, set the same variable in the host's
environment. Optionally, publish `tensorpass-key=<key>` at `https://<domain>/.well-known/tensorpass-site.txt`
so TensorPass can verify the domain.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_TENSORPASS_SITE_KEY` | No (recommended) | Public TensorPass site key (`tpk_…`). Without it the SDK logs a console warning, AI Wallet still works, and free answers and TensorPass sign-in are unavailable. The assistant shows a setup note, and a warning if the value does not start with `tpk_`. |

No secret, API key or token is used or stored by this project.

## Example interactions

Click a suggestion in the assistant or type your own question. The answers below depend on the visitor's model.
The tool results they rely on are fixed by the catalog and covered by the automated tests.

| Question | Tools the model is expected to use | Grounded data it receives |
| --- | --- | --- |
| Recommend a laptop for programming under $1,000. | `search_products` or `filter_by_budget` (laptop, ≤ $1,000) | Arcwell Air 14 ($849), Verdant Labs Codebook 15 ($979, low stock), Orbis Lite 13 ($529). Orbis Flip 14 is out of stock |
| Compare two monitors for software development. | `search_products`, then `compare_products` | e.g. Pixelan Crisp 27 4K ($429, 4K 60 Hz, USB-C 90 W) vs Pixelan Canvas 34 Ultrawide ($649, 3440×1440 100 Hz) |
| Find wireless headphones under $150. | `filter_by_budget` (headphones, ≤ $150, wireless) | Sonaro Buds Air ($89), Sonaro Arc ANC ($129). The wired Lumora Reference W1 is excluded |
| Recommend a keyboard for a software engineer. | `search_products` (keyboard) | Keyvale K75 Pro ($159), Keyvale Split Ergo ($229), … |
| Show me the cheapest available laptop. | `filter_by_budget` (laptop, in stock, price ascending) | Orbis Lite 13 ($529). The cheaper Orbis Flip 14 ($449) is out of stock |
| Add the Sonaro Arc ANC to my cart. | `add_to_cart` → approval card | Added only after you click **Approve** |

The storefront search box handles the same budget phrasing without AI. For example,
`wireless headphones under $150` shows exactly the two products above.

## Testing

Every test runs from a standalone clone. There is no dependency on the TensorPass repository or any external path.

```bash
npm run lint            # ESLint
npm run build           # tsc -b (app + tests, strict) and vite build
npm test                # unit + SDK integration tests (node --test, no extra dependencies)

npx playwright install chromium   # once per machine, for the browser tests
npm run test:browser    # browser + accessibility checks (starts its own dev server)
npm run test:all        # all of the above in order
```

`test:browser` starts its own Vite server on a free port with an **empty env folder**, so a personal `.env.local`
site key is never used. It runs headless Chromium through the project's own `playwright` dev dependency and audits
key states with `axe-core`. It writes screenshots to a temporary folder. Run `UPDATE_SCREENSHOTS=1 npm run
test:browser` (Bash), or set `$env:UPDATE_SCREENSHOTS=1` first in PowerShell, to refresh `docs/screenshots`.

### Actual results (29 December 2026, Windows 11, Node v26.13.1)

| Command | Result |
| --- | --- |
| `npm run lint` | Passed, 0 problems |
| `npm run build` | Passed. Vite warns that the `main` chunk (≈615 kB) and the SDK's lazily loaded pdf.js chunks exceed 500 kB (see limitations) |
| `npm test` | **41 / 41 passed** (7 files) |
| `npm run test:browser` | **176 / 176 checks passed**: 52 feature and accessibility checks, including 7 axe-core audits with no WCAG 2.1 A/AA violations of any severity (Chromium; desktop 1440×900, tablet 900×1100, mobile 390×844), and 124 layout checks at 1920×944, 1440×900, 1280×800, 900×1100, 768×1024 and 390×844 |
| `git diff --check` | No whitespace errors |
| Clean clone | `git clone` of commit `1943990` into an empty folder outside the TensorPass directory, then `npm ci` and `npm run test:all`: passed there too (41 / 41 unit tests, 176 / 176 browser checks) |

What the automated tests cover:

- **Catalog** (`tests/catalog.test.ts`): data completeness, consistent spec keys, search ranking, synonyms and
  plurals, no-match and partial-match behaviour, budget, category, wireless and availability filters, typed budgets,
  sorting, and comparison values, differences, cheapest product and mixed categories.
- **Tools** (`tests/tools.test.ts`): definitions and annotations, every validation rule, no-match notes, the
  cheapest-available-laptop case, the `ToolSource` contract with the SDK's `toolError`/`isToolError`, the compare
  callback, and `add_to_cart` refusals that leave the cart unchanged.
- **Optional arguments and answer cards** (`tests/optionalArgs.test.ts`): the espresso machine regression
  (placeholder `category` and `max_price: 0`), placeholder values, accurate no-match notes, activity labels
  without "$0", and the split between products named in an answer and other search matches.
- **SDK tool loop** (`tests/sdkToolLoop.test.ts`): the SDK's real `runConversation` drives our `ToolSource` with a
  **scripted stand-in model**. This checks that the SDK offers the five tools, runs them and returns results and
  validation errors to the model. It is *not* a real AI conversation.
- **Approval policy** (`tests/approval.test.ts`): the SDK's own `decideApproval` confirms the four read-only tools
  run without a card, and `add_to_cart` always asks, even when its kind was approved for the chat.
- **Free answers** (`tests/freeAnswers.test.ts`): the connection bar's free-answer status agrees with the SDK's
  `answeringState()` (what `useAiChat().answering` uses) for every free state: available before the first answer
  (`left` null), a known count, ended (used, busy, refused), none (no site key, or a browser the SDK does not offer
  them to) and an installed but unconnected AI Wallet.
- **Cart** (`tests/cart.test.ts`): add, merge, quantity, remove, limits, out-of-stock refusal, persistence and
  corrupt-storage handling.
- **Browser** (`tests/browser/browser-check.mjs`): rendering, search, no-match state, category and filters,
  sorting, compare dialog (values, Escape, focus return), cart drawer, details dialog, keyboard navigation (skip
  link, <kbd>/</kbd>, Tab order, Enter on chips, focus outline), the no-wallet connection state, disabled
  suggestions, attribution, no horizontal overflow on tablet and mobile, the collapsible filters, the mobile
  assistant drawer (dialog role, inert page, focus in, Escape, focus return), and axe-core audits of the home page,
  compare dialog, cart, details dialog, tablet, mobile catalog and mobile assistant drawer.
- **Layout** (`tests/browser/layoutChecks.mjs`, run by `test:browser`): at six viewport sizes, DOM geometry and
  scroll measurements check that the page ends at the footer with no blank space below it. The states checked are the
  full catalog, two products, no matches, a 4-product compare tray, the compare dialog and cart drawer after closing,
  a reset, and live resizing across breakpoints. At the very bottom of the page the footer meets the viewport, the
  tray rests above the footer without covering a product, and the docked assistant fills the viewport. Mid-page, the
  tray floats at the viewport's bottom. A long conversation is **mocked**: static markup with the same elements and
  classes as a real turn (hidden labels, tool activity, an approval card, product groups, a typing indicator) is
  inserted into the log. The checks then confirm the document height does not change and the log scrolls on its
  own. This tests layout only, not a real AI conversation or the SDK's approval flow.

### Resolved layout bug: blank space below the footer

**Symptom (seen in production).** The page sometimes scrolled far past the footer into empty space, and the floating
compare tray and docked assistant ended up well above the bottom of the viewport. It was most visible after a
conversation, with a filtered catalog and products in the compare tray.

**Root cause (reproduced and measured in Chromium).**

- Each chat turn has a hidden "You asked:" label for screen readers (`.visually-hidden`, which is absolutely
  positioned). The scrolling chat log was not their containing block; the sticky assistant panel was. So the log did
  not clip them, and every turn below the panel's bottom edge added to the document's scrollable height. With a long
  conversation the page grew from 1,720 px to 7,129 px. This affected the docked assistant (1200 px and wider).
- Separately, the compare tray sat after the footer in the page, adding a 68–152 px band below it.

**Fix (commit 1943990).** `.assistant__log` has `position: relative`, so the log contains and clips its own labels.
The compare tray now comes before the footer: it still floats at the viewport's bottom while scrolling and comes to
rest above the footer. `.app__page` uses `min-height: 100dvh` with a `100vh` fallback. No `overflow: hidden`,
negative margins or fixed heights were used.

**Regression coverage.** The 124 layout checks in `tests/browser/layoutChecks.mjs` (above) cover it. With the fix
temporarily reverted, they fail: the mocked conversation adds about 5,000 px below the footer, and the tray cases add
68–108 px. With the fix, they all pass.

**Real AI conversations** cannot be automated, because they need AI Wallet and a person's AI account. The project
owner verified them manually: AI Wallet connection, real conversations, product recommendations, budget filtering,
product comparison, and cart approval and rejection. The checklist below repeats that verification.

## Production deployment and manual verification

| | |
| --- | --- |
| Live URL | <https://techmatch-ai-neon.vercel.app> |
| Host | Vercel (static Vite build), production environment |
| Deployed commit | `1943990` (fix: prevent chat overflow and correct footer layout) |
| Site key | `VITE_TENSORPASS_SITE_KEY` is set in Vercel's Production environment. It is a public `tpk_` key and is not stored in this repository |
| Sign-in return page | `/callback.html` responds with 200 |

How the deployed commit was confirmed: the production stylesheet (`assets/main-D3uQHnKe.css`) has the same
content hash as a local `npm run build` of `1943990`, and the production script contains the free-answer status
messages and the compare tray placement from the latest commits.

**Manual verification in production** by the project owner (29 December 2026, desktop Chrome, AI Wallet connected
to the owner's ChatGPT account). Screenshots are in [Screenshots](#screenshots).

| Check | Result | Evidence |
| --- | --- | --- |
| AI Wallet connection | Passed: "Connected to ChatGPT", with **Disconnect** offered | `live-conversation.png` |
| Real conversation with catalog tools | Passed: the catalog search and comparison tools ran ("Done"), and the answer cited catalog prices | `live-conversation.png` |
| Product comparison | Passed: the compare tray was preselected and the comparison dialog showed catalog values, with the lowest price marked | `live-conversation.png`, `live-comparison.png` |
| Cart addition approved | Passed: after **Approve**, the tool row shows "Done", the cart count is 1 and the assistant confirms a simulated addition | `live-cart-approval.png` |
| Cart addition declined | Passed: the tool row shows "Declined by you", the cart is unchanged and the assistant says the product was not added | `live-cart-declined.png` |
| Anonymous free answers (incognito, no AI Wallet, no account) | **Not available.** The bar read "TensorPass did not offer free answers to this browser session", which is the SDK's `free_refused` state, and the question box stayed disabled | `live-free-answers-unavailable.png` |

Disconnecting and reconnecting AI Wallet is part of the checklist below, but it was not recorded in this production
pass. The answers' wording comes from the visitor's model and varies between runs.

## Manual test checklist (real AI conversation)

Prerequisites: AI Wallet installed with an AI account, **or** `VITE_TENSORPASS_SITE_KEY` set (for free answers or
TensorPass sign-in). Run `npm run dev` and open <http://127.0.0.1:5173>.

0. **Product cards.** After an answer, check that products the answer names appear under **In the AI's answer**, and
   that other tool results appear under the collapsed **Other search matches**. Ask "Do you sell an espresso
   machine?". The activity row must not show "$0", and the answer must say the catalog has no such product.
1. **Connection states.**
   - The status reads "Looking for AI Wallet…", then either "AI Wallet found…" or "Connect your own AI account…".
   - Click **Connect your AI** and approve in the wallet window. The status shows "Waiting for your approval…",
     then "Connected to *Provider* · *model*".
   - Decline in the wallet window. The status shows a clear message or error and offers to connect again.
2. **Streaming and grounding.** Ask "Recommend a laptop for programming under $1,000."
   - Tool rows appear (e.g. "Filtered by budget up to $1,000 …" → **Done**) and the answer streams.
   - Every product named exists in the catalog with the same price. Orbis Flip 14 is never offered as available.
   - Product cards appear under the answer. **Show all N in the catalog** filters the grid to them.
3. **Comparison.** Ask "Compare two monitors for software development." `compare_products` runs, the compare tray
   preselects both monitors, and **Open comparison table** shows the same values the model cites.
4. **No match.** Ask "Do you sell gaming consoles?" The model says the catalog has none and suggests nothing outside it.
5. **Other examples.** "Find wireless headphones under $150" → Sonaro Buds Air and Sonaro Arc ANC only.
   "Show me the cheapest available laptop" → Orbis Lite 13 ($529).
6. **Approval.** Ask "Add the Sonaro Arc ANC to my cart."
   - An approval card appears and the cart does not change yet.
   - Click **Decline**. The row shows "Declined by you" and the cart is unchanged.
   - Ask again and click **Approve**. The cart count increases and the model confirms the simulated addition.
7. **Stop, history, new chat.** Press **Stop** during an answer ("Stopped." appears). Earlier turns stay visible.
   **New chat** clears the conversation.
8. **Errors.** Disconnect from inside AI Wallet or turn off networking mid-answer. An error message appears and
   **Try again** resends the question.
9. **Disconnect.** Click **Disconnect**, or **Sign out** for a web account. The status returns to the
   connect prompt and the question box is disabled.
10. **Web account cancel** (optional, without AI Wallet). Start a sign-in from the connect window, then click
    **Cancel** in the status bar while it reads "Finishing sign-in…".
11. **Mobile.** Below 1200 px, open the assistant with **Ask AI** and repeat step 2 in the drawer.

### Free answers (no AI Wallet, no account)

How the SDK (0.1.27) decides, from its source: with a site key, a visitor whose state is `noWallet` gets
`state.free = { session, left }`. `left` is `null` until the gateway sends a count, and the session already
answers, so `useAiChat().answering` is true before the first question. Nothing is requested from the gateway until
the first question. The SDK gives **no** free answers when:

- the browser reports automation (`navigator.webdriver`, headless Chrome) or lacks Web Crypto;
- AI Wallet is installed but not connected (the state is `disconnected`, not `noWallet`);
- an earlier refusal is kept in `localStorage` (`aiconnect:free-answers`) until the gateway's `retry-after`, or for an
  hour: `free_used` (3 answers in 24 hours, counted by the gateway), `free_busy` or `free_refused`.

The gateway also checks that the key is used from its own domain. The connection bar names each case, and its
`data-free` attribute (`available`, `ended`, `off-browser`, `off-no_site_key`, `wallet_present`) helps when checking
production. To check production by hand:

1. Close **every** incognito window, then open a new one. Incognito shares `localStorage` across its windows until
   they are all closed. In `chrome://extensions`, make sure AI Wallet is not allowed in incognito.
2. Open the production URL and the assistant. The bar should read "Ask a question now: TensorPass gives a few free
   answers…", and the question box and suggestions should be enabled.
3. If it does not, in DevTools run `localStorage.getItem('aiconnect:free-answers')` (a kept refusal shows `ended`
   and `until`), `navigator.webdriver` (must be `false`) and `!!crypto.subtle` (must be `true`).
4. Ask one question by typing or clicking. In the Network tab, check `plan.tensorpass.app/_plan/free/challenge`,
   `/_plan/free/pass` and `/_plan/free/chat`: their status, the `error.code` of a refusal, and the
   `x-tensorpass-free-left` header of an answer.
5. At <https://plan.tensorpass.app/sites>, check that the key's domain is exactly the production host. A Vercel preview
   URL is a different domain.

**Production result (29 December 2026).** In a Chrome incognito window with no AI Wallet and no account, TensorPass
refused free answers (`free_refused`). The connection bar said so, and the question box stayed disabled. Free
answers have **not** been seen to succeed in production. The cause has not been confirmed. The SDK keeps a refusal
for up to an hour, and the gateway also refuses a key used from a domain other than its own. The diagnostic steps
above can tell these apart.

## Screenshots

**Production** (<https://techmatch-ai-neon.vercel.app>), captured by hand by the project owner on 29 December 2026:

| | |
| --- | --- |
| A real conversation over AI Wallet (ChatGPT): catalog search and comparison tool calls, the comparison in the answer, and both laptops preselected in the compare tray | ![Live conversation](docs/screenshots/live-conversation.png) |
| The comparison dialog for those two laptops, with catalog values and the lowest price marked | ![Live comparison](docs/screenshots/live-comparison.png) |
| Cart addition **after approval**: the tool row reads "Done", the cart shows 1 and the assistant confirms a simulated addition | ![Cart addition approved](docs/screenshots/live-cart-approval.png) |
| Cart addition **declined**: the tool row reads "Declined by you" and the cart is unchanged | ![Cart addition declined](docs/screenshots/live-cart-declined.png) |
| Incognito with no AI Wallet or account: TensorPass did not offer free answers, so the question box is disabled | ![Free answers unavailable](docs/screenshots/live-free-answers-unavailable.png) |

**Automated** (local dev server with no site key, so the assistant shows the setup note; generated by
`npm run test:browser`):

| | |
| --- | --- |
| Desktop with docked assistant | ![Desktop](docs/screenshots/desktop.png) |
| Comparison dialog | ![Compare](docs/screenshots/compare.png) |
| Cart drawer | ![Cart](docs/screenshots/cart.png) |
| Tablet | ![Tablet](docs/screenshots/tablet.png) |
| Mobile catalog and filters | ![Mobile](docs/screenshots/mobile.png) |
| Mobile assistant drawer (not connected) | ![Mobile assistant](docs/screenshots/mobile-assistant.png) |

`UPDATE_SCREENSHOTS=1 npm run test:browser` regenerates the automated screenshots. The production screenshots were
taken by hand, because automated runs have no AI Wallet.

## Product photos

The 20 product photos and the hero image in `public/products/` are **AI-generated**. They were created with Figma's
AI image generation (model `gpt-image-2.5-flare`) from text prompts describing each fictional product: unbranded
studio shots on a light grey backdrop, with no logos, text or people. They do not show any real product. The PNGs were
converted to WebP (products 960×720, hero 1600×900, about 470 kB in total) with the browser's own encoder, and each
`<img>` has a fixed size and lazy loading except the cards visible on first paint.

`tests/catalog.test.ts` checks that every product has alt text and a matching `public/products/<id>.webp` file.

## Known limitations

- **Anonymous free answers did not work in production.** TensorPass refused them for a Chrome incognito session
  (`free_refused`), so a visitor without AI Wallet or a TensorPass account cannot chat. The app reports this and
  keeps the question box disabled, rather than letting a question fail. The cause (a kept refusal, the key's domain
  or a gateway decision) has not been confirmed; see [Free answers](#free-answers-no-ai-wallet-no-account).
- **Real AI conversations are verified manually only**, because automated browsers have no AI Wallet or AI account.
  The automated suite covers the integration with type checks, SDK-level tests using a scripted stand-in model, and
  the SDK's own approval decision function.
- The chat's product cards are matched by a product's **full catalog name** in the answer. If a model shortens a name
  (e.g. "the Codebook"), that product is listed under **Other search matches** rather than **In the AI's answer**.
- If a model sends a real but unintended category (as in the espresso machine case), the tool cannot tell. It
  applies the category, shows it in the activity row and reports accurately whether anything matches without it.
- The automated accessibility audit (axe-core) catches only rule-detectable issues. Screen reader testing was not
  done.
- The catalog is fictional and local. Prices, stock and specs are sample values and never change.
- The cart is simulated and stored in `localStorage`. There is no checkout, payment, order or account.
- Search is keyword-based (synonyms, plurals, prefix matching). Fuzzy matching such as typo tolerance is not
  implemented.
- Answer quality depends on the visitor's model. The prompt and tools ground it, but a model can still phrase
  things imperfectly. Tool results are always correct catalog data.
- Wallet approval cannot be cancelled from the page. The SDK only exposes `cancelSignIn()` for web account
  sign-ins. The visitor closes or declines the wallet window instead.
- Product photos are AI-generated. Small details (port layouts, key counts) may not match each fictional
  specification exactly. The spec table is the source of truth.
- Bundle size: the SDK includes attachment support (pdf.js), so Vite warns about large chunks. pdf.js is loaded
  lazily, and the assistant does not enable attachments.
- Installed SDK version is 0.1.27. The AI Connect repository's README describes 0.1.28, and npm's latest is 0.1.30.
  Only APIs present in the installed 0.1.27 type definitions are used. The newer versions' free-answer code has no
  change relevant to the limitation above, so the dependency was not upgraded.
- Layout checks run in Chromium only. Safari and Firefox were not tested automatically.

## AI model assistance disclosure

- **Claude Opus 5.5** (Anthropic), working as a coding agent in Claude Code, assisted with the design and
  implementation. It studied the TensorPass documentation and the installed SDK, and wrote the application code,
  catalog data, styles, tests and this README. It also investigated the free-answer and layout issues, and ran lint,
  build, unit tests and browser checks. The automated results above are from those runs.
- **GPT-6.2** (OpenAI) assisted with project planning, AI Connect integration guidance, Claude Code prompt
  preparation, test-case design, bug investigation guidance, review of the source code and reported test results,
  production deployment troubleshooting, and publication preparation.
- **Product images.** The 20 product photos and the hero image are AI-generated with Figma's AI image generation
  (model `gpt-image-2.5-flare`); see [Product photos](#product-photos).
- **Production screenshots.** The assistant's answers in the production screenshots were generated at run time by
  the project owner's own ChatGPT account through AI Wallet, as any visitor's would be. They are not development
  assistance.

The project owner directed the work, did the manual production verification and is responsible for the result. All
product data is fictional.
