import { canAddToCart, findProduct } from '../catalog/catalog.ts';
import { CATEGORY_LABELS } from '../data/products.ts';
import { formatPrice } from '../utils/format.ts';
import { AvailabilityBadge } from './AvailabilityBadge.tsx';
import { Modal } from './Modal.tsx';
import { ProductPhoto } from './ProductPhoto.tsx';

interface ProductDetailDialogProps {
  productId: string | null;
  onClose: () => void;
  onAddToCart: (id: string) => void;
}

export function ProductDetailDialog({ productId, onClose, onAddToCart }: ProductDetailDialogProps) {
  const product = productId ? findProduct(productId) : undefined;
  return (
    <Modal open={Boolean(product)} onClose={onClose} title={product?.name ?? 'Product details'} description={product ? `${product.brand} · ${CATEGORY_LABELS[product.category].singular} · sample listing` : undefined}>
      {product ? (
        <div className="detail">
          <div className="detail__media">
            <ProductPhoto product={product} className="detail__art" eager />
          </div>
          <div className="detail__info">
            <div className="detail__summary">
              <p className="detail__price">{formatPrice(product.price)}</p>
              <AvailabilityBadge value={product.availability} />
            </div>
            <p>{product.description}</p>
            <h3 className="detail__heading">Specifications</h3>
            <dl className="spec-table">
              {product.specs.map((row) => (
                <div key={row.key} className="spec-table__row">
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
              <div className="spec-table__row">
                <dt>Wireless</dt>
                <dd>{product.wireless ? 'Yes' : 'No'}</dd>
              </div>
            </dl>
            <h3 className="detail__heading">Good for</h3>
            <ul className="tag-list">
              {product.useCases.map((useCase) => <li key={useCase}>{useCase}</li>)}
            </ul>
            <button type="button" className="button button--primary button--large" disabled={!canAddToCart(product)} onClick={() => onAddToCart(product.id)}>
              {canAddToCart(product) ? 'Add to cart' : 'Out of stock'}
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
