// Domain types for the TechMatch AI sample catalog. Every listing is fictional sample data.

export const CATEGORIES = ['laptop', 'monitor', 'keyboard', 'headphones', 'mouse'] as const;
export type Category = (typeof CATEGORIES)[number];

export const AVAILABILITIES = ['in_stock', 'low_stock', 'preorder', 'out_of_stock'] as const;
export type Availability = (typeof AVAILABILITIES)[number];

/** One row of a product's technical specification table. */
export interface ProductSpec {
  /** Stable machine key, shared by products of the same category so they can be compared. */
  key: string;
  label: string;
  value: string;
}

/** The product photo: an original AI-generated studio image of a fictional, unbranded device (see README). */
export interface ProductImage {
  /** File name inside public/products/ (WebP, 4:3, 960×720). */
  file: string;
  /** Text alternative for assistive technology. */
  alt: string;
}

export interface Product {
  id: string;
  name: string;
  category: Category;
  brand: string;
  /** Price in US dollars. */
  price: number;
  description: string;
  specs: ProductSpec[];
  useCases: string[];
  /** Extra search terms (e.g. "wireless", "mechanical") that are true for this product. */
  tags: string[];
  /** True when the product connects without a cable (Bluetooth or 2.4 GHz). */
  wireless: boolean;
  image: ProductImage;
  availability: Availability;
}

export type SortOrder = 'relevance' | 'price_asc' | 'price_desc' | 'name';

export interface CatalogQuery {
  text?: string;
  category?: Category | null;
  maxPrice?: number | null;
  inStockOnly?: boolean;
  wirelessOnly?: boolean;
  sort?: SortOrder;
}
