import type { ToolCall } from '@tensorpass/aiconnect';
import { findProduct } from '../../catalog/catalog.ts';
import { CATEGORY_LABELS } from '../../data/products.ts';
import { readBudgetArgs, readSearchArgs } from '../../tools/productTools.ts';
import { TOOL_NAMES } from '../../tools/toolDefinitions.ts';
import type { Category } from '../../types/product.ts';
import { formatPrice } from '../../utils/format.ts';

const nameOf = (id: unknown) => (typeof id === 'string' ? findProduct(id)?.name ?? id : 'a product');
const categoryText = (category: Category | null) => (category ? CATEGORY_LABELS[category].plural.toLowerCase() : null);

/** A short, human description of a tool call for the activity list. */
export function describeToolCall(call: ToolCall): string {
  const args = call.arguments ?? {};
  switch (call.name) {
    // Search and budget labels use the tools' own argument readers, so they describe the filters actually applied
    // (placeholders such as max_price 0 are not filters).
    case TOOL_NAMES.search: {
      const parsed = readSearchArgs(args);
      if (!parsed.ok) return 'Searched the catalog (invalid arguments)';
      const { query, category, maxPrice, wirelessOnly, inStockOnly } = parsed.value;
      const parts = [
        query ? `“${query}”` : 'all products',
        category ? `in ${categoryText(category)}` : null,
        maxPrice != null ? `up to ${formatPrice(maxPrice)}` : null,
        wirelessOnly ? 'wireless only' : null,
        inStockOnly ? 'available now' : null,
      ].filter(Boolean);
      return `Searched the catalog: ${parts.join(', ')}`;
    }
    case TOOL_NAMES.budget: {
      const parsed = readBudgetArgs(args);
      if (!parsed.ok) return 'Filtered by budget (invalid arguments)';
      const { minPrice, maxPrice, category, inStockOnly, wirelessOnly, sort } = parsed.value;
      const range = minPrice ? `${formatPrice(minPrice)}–${formatPrice(maxPrice)}` : `up to ${formatPrice(maxPrice)}`;
      const extras = [
        categoryText(category),
        inStockOnly ? 'available now' : null,
        wirelessOnly ? 'wireless' : null,
        sort === 'price_desc' ? 'most expensive first' : 'cheapest first',
      ].filter(Boolean);
      return `Filtered by budget ${range} (${extras.join(', ')})`;
    }
    case TOOL_NAMES.details:
      return `Read the specifications of ${nameOf(args.product_id)}`;
    case TOOL_NAMES.compare:
      return Array.isArray(args.product_ids)
        ? `Compared ${args.product_ids.map(nameOf).join(' vs ')}`
        : 'Compared products';
    case TOOL_NAMES.addToCart: {
      const quantity = typeof args.quantity === 'number' || typeof args.quantity === 'string' ? Number(args.quantity) : 1;
      return `Add ${quantity > 1 ? `${quantity} × ` : ''}${nameOf(args.product_id)} to the cart`;
    }
    default:
      return `Called ${call.name}`;
  }
}
