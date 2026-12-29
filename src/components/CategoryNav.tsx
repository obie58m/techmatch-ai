import { CATEGORY_LABELS, PRODUCTS } from '../data/products.ts';
import { CATEGORIES } from '../types/product.ts';
import type { Category } from '../types/product.ts';
import { productPhotoUrl } from '../utils/productPhoto.ts';

interface CategoryNavProps {
  value: Category | null;
  onChange: (category: Category | null) => void;
}

/** The product whose photo represents each category tile. */
const COVER: Record<Category, string> = {
  laptop: 'lap-arcwell-air-14.webp',
  monitor: 'mon-pixelan-crisp-27.webp',
  keyboard: 'kb-keyvale-k75-pro.webp',
  headphones: 'hp-sonaro-arc-anc.webp',
  mouse: 'mouse-tracera-flow-ergo.webp',
};

const OPTIONS: { id: Category | null; label: string; count: number; cover: string | null }[] = [
  { id: null, label: 'All products', count: PRODUCTS.length, cover: null },
  ...CATEGORIES.map((category) => ({
    id: category,
    label: CATEGORY_LABELS[category].plural,
    count: PRODUCTS.filter((product) => product.category === category).length,
    cover: COVER[category],
  })),
];

export function CategoryNav({ value, onChange }: CategoryNavProps) {
  return (
    <nav className="category-nav" aria-label="Product categories">
      <ul className="category-nav__list">
        {OPTIONS.map((option) => (
          <li key={option.label}>
            <button type="button" className="category-tile" aria-pressed={value === option.id} onClick={() => onChange(option.id)}>
              <span className="category-tile__media" aria-hidden="true">
                {option.cover ? (
                  <img src={productPhotoUrl(option.cover)} alt="" width={960} height={720} loading="lazy" decoding="async" />
                ) : (
                  <svg viewBox="0 0 24 24" width="28" height="28" focusable="false">
                    <rect x="3" y="3" width="7.5" height="7.5" rx="2" fill="currentColor" />
                    <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" fill="currentColor" opacity=".55" />
                    <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" fill="currentColor" opacity=".55" />
                    <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" fill="currentColor" />
                  </svg>
                )}
              </span>
              <span className="category-tile__label">{option.label}</span> <span className="category-tile__count">{option.count}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
