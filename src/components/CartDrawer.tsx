import { findProduct } from '../catalog/catalog.ts';
import { cartStore, cartTotal } from '../state/cartStore.ts';
import { MAX_LINE_QUANTITY } from '../types/cart.ts';
import type { CartLine } from '../types/cart.ts';
import { formatPrice } from '../utils/format.ts';
import { Modal } from './Modal.tsx';
import { ProductPhoto } from './ProductPhoto.tsx';

interface CartDrawerProps {
  open: boolean;
  lines: readonly CartLine[];
  onClose: () => void;
}

export function CartDrawer({ open, lines, onClose }: CartDrawerProps) {
  const total = cartTotal(lines);
  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="drawer"
      title="Your cart"
      description="Simulated cart for this demo. Nothing is ordered or charged."
      footer={
        lines.length > 0 ? (
          <>
            <p className="cart-total">
              <span>Estimated total</span> <strong>{formatPrice(total)}</strong>
            </p>
            <button type="button" className="button button--primary button--block" disabled aria-describedby="checkout-note">
              Checkout unavailable
            </button>
            <p id="checkout-note" className="fine-print">This is a portfolio demo with sample data. There is no checkout and no payment.</p>
            <button type="button" className="button button--ghost button--small" onClick={() => cartStore.clear()}>Empty cart</button>
          </>
        ) : null
      }
    >
      {lines.length === 0 ? (
        <div className="empty-inline">
          <p><strong>Your cart is empty.</strong></p>
          <p>Add products from the catalog, or ask the assistant to add one for you (it will ask for your approval first).</p>
        </div>
      ) : (
        <ul className="cart-list">
          {lines.map((line) => {
            const product = findProduct(line.productId);
            if (!product) return null;
            return (
              <li key={line.productId} className="cart-line">
                <ProductPhoto product={product} decorative className="cart-line__art" />
                <div className="cart-line__info">
                  <p className="cart-line__name">{product.name}</p>
                  <p className="muted">{formatPrice(product.price)} each</p>
                  <div className="stepper" role="group" aria-label={`Quantity of ${product.name}`}>
                    <button type="button" className="icon-button icon-button--small" onClick={() => cartStore.setQuantity(line.productId, line.quantity - 1)} aria-label={`Decrease quantity of ${product.name}`}>−</button>
                    <span aria-live="polite" aria-atomic="true">{line.quantity}</span>
                    <button type="button" className="icon-button icon-button--small" disabled={line.quantity >= MAX_LINE_QUANTITY} onClick={() => cartStore.setQuantity(line.productId, line.quantity + 1)} aria-label={`Increase quantity of ${product.name}`}>+</button>
                  </div>
                </div>
                <div className="cart-line__end">
                  <strong>{formatPrice(product.price * line.quantity)}</strong>
                  <button type="button" className="link-button" onClick={() => cartStore.remove(line.productId)}>
                    Remove<span className="visually-hidden"> {product.name}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
