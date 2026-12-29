// Integration of the catalog ToolSource with AI Connect's own tool loop (runConversation from @tensorpass/aiconnect).
// The model here is a SCRIPTED STAND-IN ProviderSession, not a real AI: it proves the SDK offers our tool
// definitions, runs our tools, and feeds their results (and validation errors) back to the model. A real AI Wallet
// conversation must be verified manually (see README, "Manual test checklist").

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finalAnswer, isToolError, runConversation } from '@tensorpass/aiconnect';
import type { ChatMessage, ChatRequest, ChatResponse, ProviderSession, ToolCall } from '@tensorpass/aiconnect';
import { createCartStore } from '../src/state/cartStore.ts';
import { createCatalogToolSource } from '../src/tools/catalogToolSource.ts';

type Step = (request: ChatRequest) => { text?: string; calls?: ToolCall[] };

function scriptedSession(steps: Step[]): ProviderSession & { requests: ChatRequest[] } {
  const requests: ChatRequest[] = [];
  return {
    providerId: 'scripted-test',
    model: 'scripted-stand-in',
    requests,
    async chat(request): Promise<ChatResponse> {
      requests.push(request);
      const step = steps[requests.length - 1];
      assert.ok(step, `unexpected request #${requests.length}`);
      const { text = '', calls } = step(request);
      if (text) request.onText?.(text);
      return {
        message: { role: 'assistant', content: text, ...(calls ? { toolCalls: calls } : {}) },
        finishReason: calls ? 'toolCalls' : 'stop',
        model: 'scripted-stand-in',
      };
    },
  };
}

const lastToolResult = (request: ChatRequest) => {
  const message = request.messages.at(-1) as ChatMessage & { content: unknown };
  assert.equal(message.role, 'tool');
  return typeof message.content === 'string' ? message.content : JSON.stringify(message.content);
};

test('the SDK loop offers our tools, runs filter_by_budget and returns the grounded result to the model', async () => {
  const session = scriptedSession([
    (request) => {
      assert.deepEqual(request.tools?.map((tool) => tool.name), [
        'search_products', 'filter_by_budget', 'get_product_details', 'compare_products', 'add_to_cart',
      ]);
      return { calls: [{ id: 'call_1', name: 'filter_by_budget', arguments: { max_price: 1000, category: 'laptop', in_stock_only: true } }] };
    },
    (request) => {
      const result = JSON.parse(lastToolResult(request));
      const names = result.products.map((product: { name: string }) => product.name);
      assert.ok(names.includes('Verdant Labs Codebook 15'));
      assert.ok(!names.includes('Orbis Flip 14'), 'out-of-stock laptop excluded');
      return { text: `I recommend the ${names.at(-1)}.` };
    },
  ]);

  const toolCalls: string[] = [];
  const messages = await runConversation({
    session,
    messages: [{ role: 'user', content: 'Recommend a laptop for programming under $1,000.' }],
    tools: createCatalogToolSource({ cart: createCartStore() }),
    onToolCall: (call) => toolCalls.push(call.name),
  });
  assert.deepEqual(toolCalls, ['filter_by_budget']);
  assert.match(finalAnswer(messages)?.content ?? '', /I recommend the/);
});

test('an invalid tool call reaches the model as a tool error it can correct', async () => {
  const session = scriptedSession([
    () => ({ calls: [{ id: 'call_1', name: 'compare_products', arguments: { product_ids: ['mon-pixelan-crisp-27'] } }] }),
    (request) => {
      const result = lastToolResult(request);
      assert.ok(isToolError(result));
      assert.match(result, /2 to 4 product ids/);
      return { calls: [{ id: 'call_2', name: 'compare_products', arguments: { product_ids: ['mon-pixelan-crisp-27', 'mon-pixelan-canvas-34'] } }] };
    },
    (request) => {
      const result = JSON.parse(lastToolResult(request));
      assert.equal(result.cheapest_id, 'mon-pixelan-crisp-27');
      return { text: 'The Crisp 27 is cheaper.' };
    },
  ]);
  const messages = await runConversation({
    session,
    messages: [{ role: 'user', content: 'Compare two monitors for software development.' }],
    tools: createCatalogToolSource({ cart: createCartStore() }),
  });
  assert.equal(finalAnswer(messages)?.content, 'The Crisp 27 is cheaper.');
});
