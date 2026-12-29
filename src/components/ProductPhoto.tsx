// Product photo: an original AI-generated studio image of a fictional, unbranded device, served from public/products.
import type { Product } from '../types/product.ts';
import { productPhotoUrl } from '../utils/productPhoto.ts';

interface ProductPhotoProps {
  product: Pick<Product, 'image'>;
  className?: string;
  /** Decorative (empty alt) when the product name is already next to it. */
  decorative?: boolean;
  /** Load immediately instead of lazily, for images visible on first paint. */
  eager?: boolean;
}

export function ProductPhoto({ product, className, decorative = false, eager = false }: ProductPhotoProps) {
  return (
    <img
      className={className ? `product-photo ${className}` : 'product-photo'}
      src={productPhotoUrl(product.image.file)}
      alt={decorative ? '' : product.image.alt}
      width={960}
      height={720}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
    />
  );
}
