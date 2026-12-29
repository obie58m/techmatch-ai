import { AVAILABILITY_LABELS } from '../data/products.ts';
import type { Availability } from '../types/product.ts';

export function AvailabilityBadge({ value }: { value: Availability }) {
  return <span className={`availability availability--${value}`}>{AVAILABILITY_LABELS[value]}</span>;
}
