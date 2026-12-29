import { canAddToCart, compareProducts, findProducts } from '../catalog/catalog.ts';
import { formatPrice } from '../utils/format.ts';
import { Modal } from './Modal.tsx';
import { ProductPhoto } from './ProductPhoto.tsx';

interface CompareTrayProps {
  ids: string[];
  max: number;
  onRemove: (id: string) => void;
  onClear: () => void;
  onOpen: () => void;
}

/** The sticky bar listing products picked for comparison. */
export function CompareTray({ ids, max, onRemove, onClear, onOpen }: CompareTrayProps) {
  if (ids.length === 0) return null;
  const products = findProducts(ids);
  return (
    <aside className="compare-tray" aria-label="Products to compare">
      <p className="compare-tray__label">
        Compare <strong>{products.length}</strong>/{max}
      </p>
      <ul className="compare-tray__list">
        {products.map((product) => (
          <li key={product.id} className="compare-tray__item">
            <span>{product.name}</span>
            <button type="button" className="icon-button icon-button--small" onClick={() => onRemove(product.id)} aria-label={`Remove ${product.name} from comparison`}>
              <span aria-hidden="true">×</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="compare-tray__actions">
        <button type="button" className="button button--ghost button--small" onClick={onClear}>Clear</button>
        <button type="button" className="button button--primary button--small" disabled={products.length < 2} onClick={onOpen}>
          {products.length < 2 ? 'Pick one more' : 'Compare now'}
        </button>
      </div>
    </aside>
  );
}

interface CompareDialogProps {
  open: boolean;
  ids: string[];
  onClose: () => void;
  onAddToCart: (id: string) => void;
}

export function CompareDialog({ open, ids, onClose, onAddToCart }: CompareDialogProps) {
  const products = findProducts(ids);
  const comparison = products.length >= 2 ? compareProducts(products) : null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Compare products"
      description="Values come straight from the sample catalog. Rows that differ are highlighted."
    >
      {comparison ? (
        <div className="compare-table-wrap" tabIndex={0} role="region" aria-label="Comparison table, scrolls horizontally">
          {comparison.mixedCategories ? (
            <p className="notice" role="note">These products are from different categories, so some rows do not apply to all of them.</p>
          ) : null}
          <table className="compare-table">
            <caption className="visually-hidden">Specification comparison of {products.map((product) => product.name).join(', ')}</caption>
            <thead>
              <tr>
                <th scope="col"><span className="visually-hidden">Specification</span></th>
                {comparison.products.map((product) => (
                  <th key={product.id} scope="col">
                    <ProductPhoto product={product} decorative className="compare-table__art" />
                    <span className="compare-table__name">{product.name}</span>
                    {product.id === comparison.cheapestId ? <span className="pill pill--accent">Lowest price</span> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map((row) => (
                <tr key={row.key} data-differs={row.differs}>
                  <th scope="row">{row.label}</th>
                  {row.values.map((value, index) => (
                    <td key={comparison.products[index].id}>{value ?? <span className="muted">Not listed</span>}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row"><span className="visually-hidden">Actions</span></th>
                {comparison.products.map((product) => (
                  <td key={product.id}>
                    <button
                      type="button"
                      className="button button--primary button--small"
                      disabled={!canAddToCart(product)}
                      onClick={() => onAddToCart(product.id)}
                    >
                      Add {formatPrice(product.price)}<span className="visually-hidden"> {product.name} to cart</span>
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-inline">Pick at least two products to compare.</p>
      )}
    </Modal>
  );
}
