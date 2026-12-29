import type { ApprovalSetting } from '@tensorpass/aiconnect';
import { TOOL_NAMES } from '../tools/toolDefinitions.ts';

// Tool approval for the assistant. Read-only catalog tools carry readOnlyHint and run without a card; add_to_cart
// always shows an approval card (an explicit "ask" rule, so even "always approve" never skips it).
export const APPROVAL: ApprovalSetting = {
  mode: 'ask',
  rules: [{ tool: TOOL_NAMES.addToCart, effect: 'ask' }],
};
