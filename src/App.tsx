import { useCallback, useMemo, useState } from 'react';
import { findProduct, findProducts, MAX_COMPARE, queryCatalog } from './catalog/catalog.ts';
import { AssistantPanel } from './components/assistant/AssistantPanel.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CategoryNav } from './components/CategoryNav.tsx';
import { CompareDialog, CompareTray } from './components/CompareView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FilterPanel } from './components/FilterPanel.tsx';
import { Header } from './components/Header.tsx';
import { ProductDetailDialog } from './components/ProductDetailDialog.tsx';
import { ProductGrid } from './components/ProductGrid.tsx';
import { cartCount, cartStore } from './state/cartStore.ts';
import { useCart } from './state/useCart.ts';
import { useCompareSelection } from './state/useCompareSelection.ts';
import type { ProductPick, ProductPickKind } from './types/assistant.ts';
import { DEFAULT_FILTERS } from './types/filters.ts';
import type { Filters } from './types/filters.ts';
import type { Category } from './types/product.ts';
import { productPhotoUrl } from './utils/productPhoto.ts';
import { useMediaQuery } from './utils/useMediaQuery.ts';

export default function App() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [aiPick, setAiPick] = useState<ProductPick | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const docked = useMediaQuery('(min-width: 1200px)');
  const lines = useCart();
  const compare = useCompareSelection();

  const result = useMemo(
    () => queryCatalog({ text: query, category, ...filters }),
    [query, category, filters],
  );

  const shown = aiPick ? findProducts(aiPick.ids) : result.products;

  const resetAll = () => {
    setQuery('');
    setCategory(null);
    setFilters(DEFAULT_FILTERS);
    setAiPick(null);
  };

  const addToCart = (id: string) => {
    const change = cartStore.add(id, 1);
    const name = findProduct(id)?.name ?? 'Product';
    setAnnouncement(change.ok ? `${name} added to cart.` : change.error);
  };

  const showFromAssistant = useCallback((ids: string[], label: string, kind: ProductPickKind) => {
    setAiPick({ ids, label, kind });
    if (!docked) setAssistantOpen(false);
    document.getElementById('results-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [docked]);

  // Hero call to action: open the drawer on small screens; on wide screens the assistant is docked, so move focus there.
  const askAssistant = () => {
    if (!docked) {
      setAssistantOpen(true);
      return;
    }
    const target = document.querySelector<HTMLElement>('#assistant textarea:not(:disabled), #assistant .connection button');
    target?.focus();
  };

  const drawerOpen = !docked && assistantOpen;

  return (
    <div className="app" data-assistant-docked={docked}>
      <a className="skip-link" href="#main">Skip to products</a>
      <div className="app__page" inert={drawerOpen}>
        <Header
          query={query}
          onQueryChange={(value) => {
            setQuery(value);
            setAiPick(null);
          }}
          onSearchSubmit={() => document.getElementById('results-title')?.scrollIntoView({ behavior: 'smooth' })}
          cartCount={cartCount(lines)}
          onOpenCart={() => setCartOpen(true)}
          showAssistantToggle={!docked}
          assistantOpen={assistantOpen}
          onToggleAssistant={() => setAssistantOpen((value) => !value)}
        />

        <main id="main" className="layout" tabIndex={-1}>
          <section className="hero" aria-labelledby="hero-title">
            <div className="hero__content">
              <p className="hero__eyebrow"><span aria-hidden="true">✦</span> AI shopping assistant · runs on your own AI</p>
              <h1 id="hero-title" className="hero__title">Tech that matches how you work.</h1>
              <p className="hero__lead">
                Browse, filter and compare laptops, monitors, keyboards, headphones and mice, or ask TechMatch AI. It runs
                on <em>your</em> AI account through TensorPass AI Connect and answers from this catalog only.
              </p>
              <div className="hero__actions">
                <button type="button" className="button button--primary button--large" onClick={askAssistant}>
                  <span aria-hidden="true">✦</span> Ask TechMatch AI
                </button>
                <a className="button button--ghost button--large" href="#catalog">Browse products</a>
              </div>
              <ul className="hero__facts" aria-label="Highlights">
                <li><strong>20</strong> sample devices</li>
                <li><strong>5</strong> categories</li>
                <li><strong>Side-by-side</strong> comparison</li>
              </ul>
            </div>
            <img
              className="hero__image"
              src={productPhotoUrl('hero-desk.webp')}
              alt=""
              width={1600}
              height={900}
              fetchPriority="high"
              decoding="async"
            />
          </section>

          <CategoryNav
            value={category}
            onChange={(next) => {
              setCategory(next);
              setAiPick(null);
            }}
          />

          <div className="catalog" id="catalog">
            <FilterPanel
              filters={filters}
              onChange={(next) => {
                setFilters(next);
                setAiPick(null);
              }}
              onReset={() => setFilters(DEFAULT_FILTERS)}
              expanded={filtersExpanded}
              onToggleExpanded={() => setFiltersExpanded((value) => !value)}
            />
            <ErrorBoundary area="the product catalog">
              <ProductGrid
                products={shown}
                partial={result.partial}
                query={query}
                compareIds={compare.ids}
                maxCompare={MAX_COMPARE}
                onToggleCompare={compare.toggle}
                onAddToCart={addToCart}
                onShowDetails={setDetailId}
                onReset={resetAll}
                aiPick={aiPick}
                onClearAiPick={() => setAiPick(null)}
              />
            </ErrorBoundary>
          </div>
        </main>

        {/* Before the footer: the sticky tray floats at the viewport's bottom while scrolling and comes to rest above the
            footer, instead of adding its own band of page below it. */}
        <CompareTray ids={compare.ids} max={MAX_COMPARE} onRemove={compare.toggle} onClear={compare.clear} onOpen={compare.show} />

        <footer className="site-footer">
          <p>
            TechMatch AI is a portfolio project. Every product, brand, specification and price is fictional sample data;
            product photos are original AI-generated images of unbranded devices. AI features use{' '}
            <a href="https://tensorpass.app/docs" target="_blank" rel="noreferrer">TensorPass AI Connect</a>.
          </p>
        </footer>
      </div>

      {drawerOpen ? <div className="scrim" aria-hidden="true" onClick={() => setAssistantOpen(false)} /> : null}

      <ErrorBoundary area="the assistant">
        <AssistantPanel
          docked={docked}
          open={assistantOpen}
          onClose={() => setAssistantOpen(false)}
          onShowProducts={showFromAssistant}
          onOpenCompare={compare.openWith}
          onToolCompare={compare.select}
        />
      </ErrorBoundary>

      <CompareDialog open={compare.open} ids={compare.ids} onClose={compare.hide} onAddToCart={addToCart} />
      <CartDrawer open={cartOpen} lines={lines} onClose={() => setCartOpen(false)} />
      <ProductDetailDialog productId={detailId} onClose={() => setDetailId(null)} onAddToCart={addToCart} />

      <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
    </div>
  );
}
