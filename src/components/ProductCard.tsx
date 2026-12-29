import { canAddToCart } from '../catalog/catalog.ts';
import { CATEGORY_LABELS } from '../data/products.ts';
import type { Product } from '../types/product.ts';
import { formatPrice } from '../utils/format.ts';
import { AvailabilityBadge } from './AvailabilityBadge.tsx';
import { ProductPhoto } from './ProductPhoto.tsx';

interface ProductCardProps {
  product: Product;
  comparing: boolean;
  compareDisabled: boolean;
  /** Load the photo eagerly (cards visible on first paint). */
  priority?: boolean;
  onToggleCompare: (id: string) => void;
  onAddToCart: (id: string) => void;
  onShowDetails: (id: string) => void;
}

export function ProductCard(props: ProductCardProps) {
  const { product, comparing, compareDisabled, priority = false, onToggleCompare, onAddToCart, onShowDetails } = props;
  const headingId = `product-${product.id}-name`;
  const buyable = canAddToCart(product);
  return (
    <article className="product-card" aria-labelledby={headingId} data-comparing={comparing}>
      <div className="product-card__media">
        <ProductPhoto product={product} decorative eager={priority} />
        <span className="product-card__sample">Sample</span>
        <button
          type="button"
          className="product-card__compare"
          aria-pressed={comparing}
          disabled={!comparing && compareDisabled}
          title={!comparing && compareDisabled ? 'You can compare up to 4 products' : undefined}
          onClick={() => onToggleCompare(product.id)}
        >
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false">
            {comparing
              ? <path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              : <path d="M7 3v14M13 3v14M3 7h4M13 13h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
          </svg>
          <span className="product-card__compare-text">{comparing ? 'Comparing' : 'Compare'}</span>
          <span className="visually-hidden"> {product.name}</span>
        </button>
      </div>

      <div className="product-card__body">
        <p className="product-card__meta">
          {product.brand} · {CATEGORY_LABELS[product.category].singular}
        </p>
        <h3 id={headingId} className="product-card__name">{product.name}</h3>
        <p className="product-card__desc">{product.description}</p>
        <dl className="spec-list">
          {product.specs.slice(0, 3).map((row) => (
            <div key={row.key} className="spec-list__row">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="product-card__footer">
        <div className="product-card__row">
          <p className="product-card__price">{formatPrice(product.price)}</p>
          <AvailabilityBadge value={product.availability} />
        </div>
        <div className="product-card__actions">
          <button type="button" className="button button--primary" disabled={!buyable} onClick={() => onAddToCart(product.id)}>
            {buyable ? 'Add to cart' : 'Unavailable'}<span className="visually-hidden"> {product.name}</span>
          </button>
          <button type="button" className="button button--ghost" onClick={() => onShowDetails(product.id)}>
            Details<span className="visually-hidden"> for {product.name}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
