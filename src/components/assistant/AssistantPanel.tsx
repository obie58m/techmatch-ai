// The TechMatch AI assistant. It runs on the visitor's own AI account through TensorPass AI Connect: useAiChat
// holds the conversation, streams answers from AI Wallet (or a web account / free answers) and runs the catalog
// tools in the page through the SDK's tool loop, with approval for add_to_cart.

import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { BrandMark, useAiChat } from '@tensorpass/aiconnect-react';
import { PartsProvider } from '@tensorpass/aiconnect-react/parts';
import { APPROVAL } from '../../ai/approval.ts';
import { assistantTools, onToolCompare } from '../../ai/assistantTools.ts';
import { siteKey, siteKeyLooksValid } from '../../ai/client.ts';
import { SUGGESTED_QUESTIONS, SYSTEM_PROMPT } from '../../ai/systemPrompt.ts';
import type { ProductPickKind } from '../../types/assistant.ts';
import { pluralize } from '../../utils/format.ts';
import { ChatTurnView } from './ChatTurnView.tsx';
import { ConnectionStatus } from './ConnectionStatus.tsx';

interface AssistantPanelProps {
  docked: boolean;
  open: boolean;
  onClose: () => void;
  onShowProducts: (ids: string[], label: string, kind: ProductPickKind) => void;
  onOpenCompare: (ids: string[]) => void;
  /** Called when the model's compare_products call succeeds: the page pre-selects those products for comparison. */
  onToolCompare: (ids: string[]) => void;
}

export function AssistantPanel({ docked, open, onClose, onShowProducts, onOpenCompare, onToolCompare: onToolCompareProp }: AssistantPanelProps) {
  useEffect(() => onToolCompare(onToolCompareProp), [onToolCompareProp]);

  const chat = useAiChat({ system: SYSTEM_PROMPT, tools: assistantTools, approval: APPROVAL });
  const { turns, send, stop, reset, dropFailedTurn, busy, error, answering, free, linkAllowed } = chat;

  const [question, setQuestion] = useState('');
  const logRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const canAsk = answering && !busy;

  // Keep the newest content in view while an answer streams.
  const lastAnswerLength = turns.at(-1)?.answer.length ?? 0;
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [turns.length, lastAnswerLength, busy]);

  // On small screens the assistant is a modal drawer: focus moves into it when it opens (the question box, or the
  // close button while the box is disabled) and returns to the control that opened it when it closes.
  useEffect(() => {
    if (docked || !open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const input = inputRef.current;
    (input && !input.disabled ? input : closeRef.current)?.focus();
    return () => opener?.focus();
  }, [docked, open]);

  const ask = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !canAsk) return;
    void send(trimmed);
    setQuestion('');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(question);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      ask(question);
    }
  };

  const retry = () => {
    const failed = turns.at(-1);
    if (!failed) return;
    dropFailedTurn();
    void send(failed.question);
  };

  const hidden = !docked && !open;

  return (
    <aside
      id="assistant"
      className="assistant"
      data-docked={docked}
      data-open={open}
      aria-labelledby="assistant-title"
      role={docked ? 'complementary' : 'dialog'}
      aria-modal={!docked && open ? true : undefined}
      inert={hidden}
      onKeyDown={(event) => {
        if (!docked && event.key === 'Escape') onClose();
      }}
    >
      <header className="assistant__header">
        <div className="assistant__heading">
          <span className="assistant__spark" aria-hidden="true">✦</span>
          <div>
            <h2 id="assistant-title" className="assistant__title">TechMatch AI</h2>
            <p className="assistant__subtitle">Grounded in the sample catalog</p>
          </div>
        </div>
        <div className="assistant__header-actions">
          {turns.length > 0 && !busy ? (
            <button type="button" className="button button--ghost button--small" onClick={reset}>New chat</button>
          ) : null}
          {!docked ? (
            <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="Close assistant">
              <span aria-hidden="true">×</span>
            </button>
          ) : null}
        </div>
      </header>

      <ConnectionStatus />

      {!siteKey ? (
        <p className="assistant__note">
          No site key configured. AI Wallet still works; free answers and “Sign in with TensorPass” need
          <code> VITE_TENSORPASS_SITE_KEY</code> in <code>.env.local</code> (see README).
        </p>
      ) : !siteKeyLooksValid ? (
        <p className="assistant__note assistant__note--warn" role="alert">
          The configured site key does not start with <code>tpk_</code>. Check <code>.env.local</code>.
        </p>
      ) : null}

      <PartsProvider locale="en" className="assistant__parts">
        {/* Focusable so keyboard users can scroll the conversation (WCAG 2.1.1). */}
        <ol ref={logRef} className="assistant__log" aria-label="Conversation" tabIndex={0}>
          {turns.length === 0 ? (
            <li className="assistant__welcome">
              <p className="assistant__welcome-title">Find the right gear, fast.</p>
              <p>
                Ask in plain words. I search the TechMatch sample catalog with real tools and only recommend products it
                contains, with their actual prices and specs.
              </p>
              <ul className="suggestions" aria-label="Example questions">
                {SUGGESTED_QUESTIONS.map((suggestion) => (
                  <li key={suggestion}>
                    <button type="button" className="suggestion" disabled={!canAsk} onClick={() => ask(suggestion)}>
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
              {!answering ? <p className="muted">Connect an AI account above to use these.</p> : null}
            </li>
          ) : (
            turns.map((turn, index) => (
              <ChatTurnView
                key={index}
                turn={turn}
                isLast={index === turns.length - 1}
                streaming={busy && index === turns.length - 1}
                linkAllowed={linkAllowed}
                onRetry={retry}
                onShowProducts={onShowProducts}
                onOpenCompare={onOpenCompare}
              />
            ))
          )}
        </ol>
      </PartsProvider>

      <p className="visually-hidden" role="status" aria-live="polite">
        {busy ? 'The assistant is answering.' : turns.length > 0 ? 'The answer is ready.' : ''}
      </p>

      {error ? (
        <div className="assistant__error" role="alert">
          <p>{error}</p>
        </div>
      ) : null}

      {free && free.left && free.left > 0 ? (
        <p className="assistant__free">{pluralize(free.left, 'free answer')} left on this site</p>
      ) : null}

      <form className="composer" onSubmit={submit}>
        <label htmlFor="assistant-input" className="visually-hidden">Ask TechMatch AI</label>
        <textarea
          ref={inputRef}
          id="assistant-input"
          className="composer__input"
          rows={2}
          value={question}
          disabled={!answering && !busy}
          placeholder={answering ? 'Ask about laptops, monitors, keyboards…' : 'Connect your AI account to ask'}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {busy ? (
          <button type="button" className="button button--ghost" onClick={() => stop()}>Stop</button>
        ) : (
          <button type="submit" className="button button--primary" disabled={!canAsk || !question.trim()}>Send</button>
        )}
      </form>

      <footer className="assistant__footer">
        <BrandMark className="assistant__brandmark" />
        <p>
          Powered by <a href="https://tensorpass.app" target="_blank" rel="noreferrer">TensorPass AI Connect</a>. Answers run
          on your own AI account via AI Wallet; this site never sees your credentials.
        </p>
      </footer>
    </aside>
  );
}
