// The TechMatch AI tool definitions: names, descriptions and JSON schemas exactly as the visitor's model sees them.
// The handlers that run them live in productTools.ts.

import type { ToolDefinition } from '@tensorpass/aiconnect';
import { MAX_COMPARE } from '../catalog/catalog.ts';
import { MAX_LINE_QUANTITY } from '../types/cart.ts';
import { CATEGORIES } from '../types/product.ts';
import { PRODUCT_IDS } from './validation.ts';

export const TOOL_NAMES = {
  search: 'search_products',
  budget: 'filter_by_budget',
  details: 'get_product_details',
  compare: 'compare_products',
  addToCart: 'add_to_cart',
} as const;

export type ToolName = (typeof TOOL_NAMES)[keyof typeof TOOL_NAMES];

export const MAX_RESULTS = 10;
export const DEFAULT_RESULTS = 6;

const categoryProperty = {
  type: 'string',
  enum: [...CATEGORIES],
  description: 'Only set this when the visitor named a product type. Leave it out to search every category.',
} as const;

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: TOOL_NAMES.search,
    title: 'Search the catalog',
    description:
      'Search the TechMatch sample catalog by keywords such as use case, feature or product type ("programming", ' +
      '"wireless", "mechanical", "4k"). Returns matching products with their real prices, availability and key specs. ' +
      'With no query it lists products, optionally narrowed by category and price.',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords to match. Leave it out to list products.' },
        category: categoryProperty,
        max_price: { type: 'number', minimum: 0, description: 'Highest price in US dollars. Only set it when the visitor gave a budget; leave it out otherwise (0 is read as no limit).' },
        wireless_only: { type: 'boolean', description: 'Only products that connect without a cable. Default false.' },
        in_stock_only: { type: 'boolean', description: 'Only products available now (not pre-order or out of stock). Default false.' },
        limit: { type: 'integer', minimum: 1, maximum: MAX_RESULTS, description: `How many products to return. Default ${DEFAULT_RESULTS}.` },
      },
    },
  },
  {
    name: TOOL_NAMES.budget,
    title: 'Filter by budget',
    description:
      'List catalog products within a price range, sorted by price. Use it for budgets ("under $1,000") and for ' +
      '"cheapest" or "most expensive" questions.',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {
        max_price: { type: 'number', minimum: 1, description: 'Highest price in US dollars (greater than 0). For "cheapest" questions with no budget use a high value such as 100000.' },
        min_price: { type: 'number', minimum: 0, description: 'Lowest price in US dollars. Default 0.' },
        category: categoryProperty,
        wireless_only: { type: 'boolean', description: 'Only products that connect without a cable. Default false.' },
        in_stock_only: { type: 'boolean', description: 'Only products available now. Default false.' },
        sort: { type: 'string', enum: ['price_asc', 'price_desc'], description: 'Sort order. Default price_asc (cheapest first).' },
      },
      required: ['max_price'],
    },
  },
  {
    name: TOOL_NAMES.details,
    title: 'Get product details',
    description: 'Return the full, verified description and specification table of one catalog product.',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {
        product_id: { type: 'string', enum: [...PRODUCT_IDS], description: 'The product id from search results.' },
      },
      required: ['product_id'],
    },
  },
  {
    name: TOOL_NAMES.compare,
    title: 'Compare products',
    description:
      `Compare 2 to ${MAX_COMPARE} catalog products side by side using their actual specifications and prices. ` +
      'The result also opens the comparison table on the page.',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {
        product_ids: {
          type: 'array',
          items: { type: 'string', enum: [...PRODUCT_IDS] },
          minItems: 2,
          maxItems: MAX_COMPARE,
          description: 'The ids of the products to compare.',
        },
      },
      required: ['product_ids'],
    },
  },
  {
    name: TOOL_NAMES.addToCart,
    title: 'Add to cart (simulated)',
    description:
      'Add a catalog product to the visitor\'s simulated demo cart. No payment or order is made. Call it only when the ' +
      'visitor explicitly asks to add a product to the cart; the visitor must approve each call.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        product_id: { type: 'string', enum: [...PRODUCT_IDS], description: 'The product id to add.' },
        quantity: { type: 'integer', minimum: 1, maximum: MAX_LINE_QUANTITY, description: 'How many. Default 1.' },
      },
      required: ['product_id'],
    },
  },
];
