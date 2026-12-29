// The assistant's connection bar, driven by AI Connect's ConnectionState. Every state the SDK reports has its own
// message and action: connect (the SDK's ConnectButton opens its connect window), cancel a web sign-in,
// disconnect from AI Wallet or sign out of a web account.

import { useState } from 'react';
import { ConnectButton, useAiConnect } from '@tensorpass/aiconnect-react';
import { siteKey } from '../../ai/client.ts';
import { freeAnswerMessage, freeAnswerStatus } from '../../ai/freeAnswerStatus.ts';

export function ConnectionStatus() {
  const { state, client } = useAiConnect();
  const [leaving, setLeaving] = useState(false);

  const leave = async () => {
    setLeaving(true);
    try {
      // A web account (OpenRouter / TensorPass plan) signs out; an AI Wallet connection disconnects.
      await (state.status === 'connected' && state.account ? client.signOut() : client.disconnect());
    } finally {
      setLeaving(false);
    }
  };

  // TensorPass's free answers (noWallet) and an installed but unconnected AI Wallet (disconnected).
  const free = freeAnswerStatus(state, Boolean(siteKey));

  switch (state.status) {
    case 'checking':
      return (
        <div className="connection connection--pending" role="status">
          <span className="spinner" aria-hidden="true" /> Looking for AI Wallet…
        </div>
      );
    case 'connecting':
      return (
        <div className="connection connection--pending" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Waiting for your approval in the AI Wallet window. Close or decline it there to cancel.</span>
        </div>
      );
    case 'signingIn':
      return (
        <div className="connection connection--pending" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Finishing sign-in in the popup window…</span>
          <button type="button" className="button button--ghost button--small" onClick={() => client.cancelSignIn()}>Cancel</button>
        </div>
      );
    case 'connected':
      return (
        <div className="connection connection--ok" role="status">
          <span className="dot dot--ok" aria-hidden="true" />
          <span className="connection__text">
            Connected to <strong>{state.providerName}</strong>
            {state.model ? <span className="connection__model"> · {state.model}</span> : null}
          </span>
          <button type="button" className="button button--ghost button--small" onClick={leave} disabled={leaving}>
            {leaving ? 'Disconnecting…' : state.account ? 'Sign out' : 'Disconnect'}
          </button>
        </div>
      );
    case 'error':
      return (
        <div className="connection connection--error" role="alert">
          <span className="connection__text"><strong>Connection failed.</strong> {state.message}</span>
          <ConnectButton className="aic-connect-host" />
        </div>
      );
    case 'noWallet':
      return (
        <div className="connection" role="status" data-free={free?.kind === 'off' ? `off-${free.cause}` : free?.kind}>
          <span className="connection__text">
            {state.signInFailure ? <><strong>Sign-in {state.signInFailure.reason}.</strong> {state.signInFailure.message} </> : null}
            {free ? freeAnswerMessage(free) : null}
          </span>
          <ConnectButton className="aic-connect-host" />
        </div>
      );
    case 'disconnected':
      return (
        <div className="connection" role="status">
          <span className="connection__text">
            {free ? freeAnswerMessage(free) : 'AI Wallet found. Connect it to answer with your own AI account.'}
          </span>
          <ConnectButton className="aic-connect-host" />
        </div>
      );
  }
}
