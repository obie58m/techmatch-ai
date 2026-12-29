import type { ProductPick } from '../types/assistant.ts';
import type { Product } from '../types/product.ts';
import { pluralize } from '../utils/format.ts';
import { ProductCard } from './ProductCard.tsx';

interface ProductGridProps {
  products: Product[];
  partial: boolean;
  query: string;
  compareIds: string[];
  maxCompare: number;
  onToggleCompare: (id: string) => void;
  onAddToCart: (id: string) => void;
  onShowDetails: (id: string) => void;
  onReset: () => void;
  aiPick: ProductPick | null;
  onClearAiPick: () => void;
}

export function ProductGrid(props: ProductGridProps) {
  const { products, partial, query, compareIds, maxCompare, onToggleCompare, onAddToCart, onShowDetails, onReset, aiPick, onClearAiPick } = props;
  return (
    <section className="results" aria-labelledby="results-title">
      <div className="results__head">
        <h2 id="results-title" className="results__title">
          {aiPick ? (aiPick.kind === 'answer' ? 'Named in the AI answer' : 'AI search matches') : 'Products'}
        </h2>
        <p className="results__count" role="status" aria-live="polite">
          {pluralize(products.length, 'product')}
          {!aiPick && query.trim() ? <> for “{query.trim()}”</> : null}
        </p>
      </div>

      {aiPick ? (
        <div className="notice notice--ai" role="note">
          <span>
            <span aria-hidden="true">✦ </span>
            {aiPick.kind === 'answer'
              ? <>Products the assistant named in its answer to “{aiPick.label}”.</>
              : <>Catalog matches the assistant’s tools found for “{aiPick.label}”. These are search results, not recommendations.</>}
          </span>
          <button type="button" className="button button--ghost button--small" onClick={onClearAiPick}>Back to all products</button>
        </div>
      ) : null}

      {!aiPick && partial && products.length > 0 ? (
        <p className="notice" role="note">No product matched every word, so these are the closest matches.</p>
      ) : null}

      {products.length === 0 ? (
        <div className="empty-state">
          <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true" focusable="false">
            <circle cx="28" cy="28" r="16" fill="none" stroke="currentColor" strokeWidth="4" />
            <path d="m40 40 12 12" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
            <path d="M22 28h12" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <h3>No matching products</h3>
          <p>Nothing in the sample catalog matches this search. Try a higher budget, another category or fewer words.</p>
          <button type="button" className="button button--primary" onClick={onReset}>Clear search and filters</button>
        </div>
      ) : (
        <ul className="product-grid">
          {products.map((product, index) => (
            <li key={product.id}>
              <ProductCard
                product={product}
                priority={index < 4}
                comparing={compareIds.includes(product.id)}
                compareDisabled={compareIds.length >= maxCompare}
                onToggleCompare={onToggleCompare}
                onAddToCart={onAddToCart}
                onShowDetails={onShowDetails}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
