// The local tool source handed to AI Connect's useAiChat. It implements the SDK's ToolSource interface
// (listTools + callTool), so the visitor's model calls these tools in the page through the SDK's conversation loop.
// Every result comes from the sample catalog; a validation failure is returned with the SDK's toolError() so the
// model reads it as a failed call and can correct its arguments.

import { toolError } from '@tensorpass/aiconnect';
import type { ToolSource } from '@tensorpass/aiconnect';
import type { CartStore } from '../state/cartStore.ts';
import { readAddToCart, runBudget, runCompare, runDetails, runSearch } from './productTools.ts';
import type { ToolOutcome } from './productTools.ts';
import { TOOL_DEFINITIONS, TOOL_NAMES } from './toolDefinitions.ts';
import type { ToolName } from './toolDefinitions.ts';

export interface CatalogToolSourceOptions {
  cart: CartStore;
  /** Called after compare_products succeeds, so the page can open its comparison table. */
  onCompare?: (productIds: string[]) => void;
}

type Handler = (args: Record<string, unknown>) => string;

const asResult = (outcome: ToolOutcome): string =>
  outcome.ok ? JSON.stringify(outcome.data) : toolError(outcome.error);

export function createCatalogToolSource({ cart, onCompare }: CatalogToolSourceOptions): ToolSource {
  // One handler per tool name; the Record type makes the compiler flag a tool without a handler.
  const handlers: Record<ToolName, Handler> = {
    [TOOL_NAMES.search]: (args) => asResult(runSearch(args)),
    [TOOL_NAMES.budget]: (args) => asResult(runBudget(args)),
    [TOOL_NAMES.details]: (args) => asResult(runDetails(args)),
    [TOOL_NAMES.compare]: (args) => {
      const outcome = runCompare(args);
      if (outcome.ok) onCompare?.(outcome.productIds);
      return asResult(outcome);
    },
    [TOOL_NAMES.addToCart]: (args) => {
      // The SDK's approval gate has already asked the visitor before this runs (approval mode "ask").
      const request = readAddToCart(args);
      if (!request.ok) return toolError(request.error);
      const { product, quantity } = request.value;
      const change = cart.add(product.id, quantity);
      if (!change.ok) return toolError(change.error);
      return JSON.stringify({
        added: { id: product.id, name: product.name, quantity },
        line_quantity: change.line.quantity,
        note: 'Simulated demo cart only. No order or payment was made.',
      });
    },
  };

  return {
    listTools: async () => TOOL_DEFINITIONS,
    async callTool(name, args) {
      const handler = Object.hasOwn(handlers, name) ? handlers[name as ToolName] : undefined;
      if (!handler) {
        return toolError(`Unknown tool ${name}. Available tools: ${TOOL_DEFINITIONS.map((tool) => tool.name).join(', ')}.`);
      }
      return handler(args ?? {});
    },
  };
}
