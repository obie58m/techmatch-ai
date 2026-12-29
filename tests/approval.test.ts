// The assistant's approval policy, checked with the SDK's own decision function: read-only catalog tools run with
// no card, and add_to_cart always asks the visitor, even after "always approve in this chat".

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { approvalPolicyOf, decideApproval } from '@tensorpass/aiconnect';
import { APPROVAL } from '../src/ai/approval.ts';
import { TOOL_DEFINITIONS } from '../src/tools/toolDefinitions.ts';

const policy = approvalPolicyOf(APPROVAL);
const decide = (name: string, approvedKinds: ReadonlySet<string> = new Set()) =>
  decideApproval({
    call: { id: 'call_1', name, arguments: {} },
    tool: TOOL_DEFINITIONS.find((tool) => tool.name === name),
    policy,
    approvedKinds,
  });

test('read-only catalog tools run without an approval card', () => {
  for (const name of ['search_products', 'filter_by_budget', 'get_product_details', 'compare_products']) {
    assert.equal(decide(name).verdict, 'run', name);
  }
});

test('add_to_cart always asks the visitor', () => {
  assert.equal(decide('add_to_cart').verdict, 'ask');
  assert.equal(decide('add_to_cart', new Set(['add_to_cart'])).verdict, 'ask', 'an approved kind does not skip the rule');
});
