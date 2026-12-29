// What the connection bar says about TensorPass's free answers while no AI Wallet or web account answers the page.
// It reads only the SDK's ConnectionState (state.free), the same value useAiChat().answering is derived from, so the
// message always matches whether the question box is enabled:
//   - free.session present (left may still be null before the first answer) → free answers can answer now;
//   - free.ended → the gateway or the page ended them (used, busy or refused), so only a connected account answers;
//   - no free at all → the page has no site key, or the SDK offers none in this browser (automation, no Web Crypto).

import type { ConnectionState, WalletFailureCode } from '@tensorpass/aiconnect';
import { pluralize } from '../utils/format.ts';

export type FreeAnswerStatus =
  | { kind: 'available'; left: number | null }
  | { kind: 'ended'; reason: WalletFailureCode }
  | { kind: 'off'; cause: 'no_site_key' | 'browser' }
  /** AI Wallet is installed but not connected: the SDK then waits for the wallet and gives no free answers. */
  | { kind: 'wallet_present' };

/** The free-answer status for the connection states without a connected account; null for every other state. */
export function freeAnswerStatus(state: ConnectionState, siteKeyConfigured: boolean): FreeAnswerStatus | null {
  if (state.status === 'disconnected') {
    return siteKeyConfigured ? { kind: 'wallet_present' } : null;
  }
  if (state.status !== 'noWallet') return null;
  const free = state.free;
  if (free?.session) return { kind: 'available', left: free.left };
  if (free?.ended) return { kind: 'ended', reason: free.ended };
  return { kind: 'off', cause: siteKeyConfigured ? 'browser' : 'no_site_key' };
}

const ENDED_MESSAGES: Partial<Record<WalletFailureCode, string>> = {
  free_used: 'You have used the free answers for this site (3 in 24 hours). Connect your own AI account to keep asking.',
  free_busy: 'TensorPass free answers are busy right now. Try again later, or connect your own AI account.',
  free_refused: 'TensorPass did not offer free answers to this browser session. Connect your own AI account to ask.',
};

export function freeAnswerMessage(status: FreeAnswerStatus): string {
  switch (status.kind) {
    case 'available':
      return status.left === null
        ? 'Ask a question now: TensorPass gives a few free answers on this site, with no sign-in. Or connect your own AI.'
        : `${pluralize(status.left, 'free answer')} left on this site. Connect your own AI for more.`;
    case 'ended':
      return ENDED_MESSAGES[status.reason] ?? 'Free answers have ended for now. Connect your own AI account to keep asking.';
    case 'off':
      return status.cause === 'browser'
        ? 'Free answers are not offered in this browser (it reports automation or lacks Web Crypto). Connect your own AI account to chat.'
        : 'Connect your own AI account to chat: install AI Wallet or sign in.';
    case 'wallet_present':
      return 'AI Wallet found. Connect it to answer with your own AI account. (Free answers are only for visitors without AI Wallet.)';
  }
}
