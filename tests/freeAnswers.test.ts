// TensorPass free answers: the connection bar's status must agree with the SDK's answeringState(), which is what
// useAiChat().answering (and so the question box) is derived from, including before the first free answer, when
// the gateway has not sent a count yet and free.left is null.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answeringState } from '@tensorpass/aiconnect';
import type { ConnectionState, ProviderSession } from '@tensorpass/aiconnect';
import { freeAnswerMessage, freeAnswerStatus } from '../src/ai/freeAnswerStatus.ts';

const session = {} as ProviderSession; // Never called: only its presence matters to the state.

const beforeFirstAnswer: ConnectionState = { status: 'noWallet', free: { session, left: null } };
const twoLeft: ConnectionState = { status: 'noWallet', free: { session, left: 2 } };
const used: ConnectionState = { status: 'noWallet', free: { left: 0, ended: 'free_used' } };
const refused: ConnectionState = { status: 'noWallet', free: { left: 0, ended: 'free_refused' } };
const busy: ConnectionState = { status: 'noWallet', free: { left: 0, ended: 'free_busy' } };
const noFree: ConnectionState = { status: 'noWallet' };

test('before the first free answer (left null) the SDK answers and the bar says free answers are available', () => {
  assert.notEqual(answeringState(beforeFirstAnswer), null, 'SDK: a question gets an answer');
  const status = freeAnswerStatus(beforeFirstAnswer, true);
  assert.deepEqual(status, { kind: 'available', left: null });
  assert.match(freeAnswerMessage(status!), /free answers/);
  assert.doesNotMatch(freeAnswerMessage(status!), /^Connect your own AI account to chat/);
});

test('a known count is shown with the right plural', () => {
  assert.notEqual(answeringState(twoLeft), null);
  assert.equal(freeAnswerMessage(freeAnswerStatus(twoLeft, true)!), '2 free answers left on this site. Connect your own AI for more.');
  const one: ConnectionState = { status: 'noWallet', free: { session, left: 1 } };
  assert.match(freeAnswerMessage(freeAnswerStatus(one, true)!), /^1 free answer left/);
});

test('ended free answers do not answer, and the bar names the reason', () => {
  for (const [state, pattern] of [[used, /used the free answers/], [refused, /did not offer free answers/], [busy, /busy right now/]] as const) {
    assert.equal(answeringState(state), null, 'SDK: no answer once ended');
    const status = freeAnswerStatus(state, true);
    assert.equal(status?.kind, 'ended');
    assert.match(freeAnswerMessage(status!), pattern);
  }
  const other: ConnectionState = { status: 'noWallet', free: { left: 0, ended: 'free_week_used' } };
  assert.match(freeAnswerMessage(freeAnswerStatus(other, true)!), /ended for now/);
});

test('no free state: a missing site key and a browser the SDK does not offer them to are told apart', () => {
  assert.equal(answeringState(noFree), null);
  assert.deepEqual(freeAnswerStatus(noFree, false), { kind: 'off', cause: 'no_site_key' });
  assert.deepEqual(freeAnswerStatus(noFree, true), { kind: 'off', cause: 'browser' });
  assert.match(freeAnswerMessage({ kind: 'off', cause: 'no_site_key' }), /^Connect your own AI account to chat/);
  assert.match(freeAnswerMessage({ kind: 'off', cause: 'browser' }), /not offered in this browser/);
});

test('an installed but unconnected AI Wallet gets no free answers; connected and other states are left alone', () => {
  const disconnected: ConnectionState = { status: 'disconnected' };
  assert.equal(answeringState(disconnected), null);
  assert.deepEqual(freeAnswerStatus(disconnected, true), { kind: 'wallet_present' });
  assert.equal(freeAnswerStatus(disconnected, false), null);
  const connected: ConnectionState = { status: 'connected', providerName: 'Wallet', session };
  assert.equal(freeAnswerStatus(connected, true), null);
  assert.equal(freeAnswerStatus({ status: 'checking' }, true), null);
});
