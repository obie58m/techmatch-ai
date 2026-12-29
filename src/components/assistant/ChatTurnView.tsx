// One question and its answer. The answer is Markdown streamed by AI Connect and rendered with the SDK's own
// AnswerText part (which also applies the SDK's link guard). Tool calls are listed with their status, an approval
// card is drawn for add_to_cart, and products the tools returned are shown as cards from the real catalog.

import { isToolError } from '@tensorpass/aiconnect';
import type { ChatTurn, ToolActivity } from '@tensorpass/aiconnect-react';
import { AnswerText } from '@tensorpass/aiconnect-react/parts';
import { findProducts } from '../../catalog/catalog.ts';
import { productIdsInResult, splitTurnProducts } from '../../tools/answerProducts.ts';
import { TOOL_NAMES } from '../../tools/toolDefinitions.ts';
import type { ProductPickKind } from '../../types/assistant.ts';
import type { Product } from '../../types/product.ts';
import { formatPrice } from '../../utils/format.ts';
import { AvailabilityBadge } from '../AvailabilityBadge.tsx';
import { ProductPhoto } from '../ProductPhoto.tsx';
import { describeToolCall } from './toolLabels.ts';

interface ChatTurnViewProps {
  turn: ChatTurn;
  streaming: boolean;
  isLast: boolean;
  linkAllowed: (href: string) => boolean;
  onRetry: () => void;
  onShowProducts: (ids: string[], label: string, kind: ProductPickKind) => void;
  onOpenCompare: (ids: string[]) => void;
}

function ApprovalPrompt({ activity }: { activity: ToolActivity }) {
  const status = activity.approval?.status;
  const label = describeToolCall(activity.call);
  if (status === 'pending' && activity.decide) {
    const decide = activity.decide;
    return (
      <div className="approval" role="group" aria-label="Approval needed">
        <p className="approval__title"><span aria-hidden="true">🛒</span> The assistant wants to: <strong>{label}</strong></p>
        <p className="approval__note">Simulated demo cart. No order or payment is made.</p>
        <div className="approval__actions">
          <button type="button" className="button button--primary button--small" onClick={() => decide('approve')}>Approve</button>
          <button type="button" className="button button--ghost button--small" onClick={() => decide('decline')}>Decline</button>
        </div>
      </div>
    );
  }
  return null;
}

function statusOf(activity: ToolActivity): { text: string; tone: 'pending' | 'ok' | 'error' | 'muted' } {
  const approval = activity.approval?.status;
  if (approval === 'pending') return { text: 'Waiting for your approval', tone: 'pending' };
  if (approval === 'declined') return { text: 'Declined by you', tone: 'muted' };
  if (approval === 'expired') return { text: 'Approval timed out', tone: 'muted' };
  if (approval === 'blocked') return { text: 'Blocked', tone: 'error' };
  if (activity.result === null) return { text: 'Running…', tone: 'pending' };
  if (isToolError(activity.result)) return { text: 'Failed', tone: 'error' };
  return { text: 'Done', tone: 'ok' };
}

function MiniProduct({ product, kind }: { product: Product; kind: ProductPickKind }) {
  return (
    <li className={`mini-product mini-product--${kind}`}>
      <ProductPhoto product={product} decorative className="mini-product__art" />
      <div className="mini-product__info">
        <p className="mini-product__name">
          {product.name}{' '}
          <span className={`source-tag source-tag--${kind}`}>{kind === 'answer' ? 'In answer' : 'Search match'}</span>
        </p>
        <p className="mini-product__meta">
          <strong>{formatPrice(product.price)}</strong> <AvailabilityBadge value={product.availability} />
        </p>
      </div>
    </li>
  );
}

export function ChatTurnView({ turn, streaming, isLast, linkAllowed, onRetry, onShowProducts, onOpenCompare }: ChatTurnViewProps) {
  const tools = turn.tools.filter((activity) => activity.visible !== false);
  const succeeded = tools.filter((activity) => activity.result !== null && !isToolError(activity.result));
  const productIds = [...new Set(succeeded.flatMap((activity) => productIdsInResult(activity.result as string)))];
  const { named, otherMatches } = splitTurnProducts(turn.answer, productIds);
  const namedProducts = findProducts(named);
  const matchProducts = findProducts(otherMatches);
  const compared = succeeded.findLast((activity) => activity.call.name === TOOL_NAMES.compare);
  const compareIds = compared ? productIdsInResult(compared.result as string) : [];

  return (
    <li className="turn">
      <p className="turn__question"><span className="visually-hidden">You asked: </span>{turn.question}</p>

      {tools.length > 0 ? (
        <ul className="tool-activity" aria-label="Catalog tools used">
          {tools.map((activity) => {
            const status = statusOf(activity);
            return (
              <li key={activity.call.id} className={`tool-activity__item tool-activity__item--${status.tone}`}>
                <span className="tool-activity__label">{describeToolCall(activity.call)}</span>
                <span className="tool-activity__status">{status.text}</span>
                <ApprovalPrompt activity={activity} />
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="turn__answer">
        {turn.answer ? (
          <AnswerText text={turn.answer} streaming={streaming} linkAllowed={linkAllowed} blocked={turn.blocked === 'answer'} />
        ) : streaming ? (
          <p className="typing" aria-label="The assistant is thinking"><span /><span /><span /></p>
        ) : null}
        {turn.blocked === 'question' ? <p className="muted">This question was blocked by AI Connect’s safety guard.</p> : null}
        {turn.stopped ? <p className="muted">Stopped.</p> : null}
      </div>

      {!streaming && (namedProducts.length > 0 || matchProducts.length > 0 || compareIds.length >= 2) ? (
        <div className="turn__products">
          {namedProducts.length > 0 ? (
            <section className="product-group product-group--answer" aria-label="Products named in the answer">
              <div className="product-group__head">
                <p className="product-group__title">In the AI’s answer</p>
                <p className="product-group__caption">Catalog products the assistant named. Read its answer for why.</p>
              </div>
              <ul className="mini-products">
                {namedProducts.map((product) => <MiniProduct key={product.id} product={product} kind="answer" />)}
              </ul>
              <button type="button" className="button button--ghost button--small" onClick={() => onShowProducts(named, turn.question, 'answer')}>
                Show {namedProducts.length === 1 ? 'it' : 'these'} in the catalog
              </button>
            </section>
          ) : null}
          {matchProducts.length > 0 ? (
            <details className="product-group product-group--matches" open={namedProducts.length === 0}>
              <summary className="product-group__head">
                <span className="product-group__title">Other search matches ({matchProducts.length})</span>
                <span className="product-group__caption">Returned by the catalog tools but not named in the answer. Not recommendations.</span>
              </summary>
              <ul className="mini-products">
                {matchProducts.slice(0, 6).map((product) => <MiniProduct key={product.id} product={product} kind="matches" />)}
              </ul>
              <button type="button" className="button button--ghost button--small" onClick={() => onShowProducts(otherMatches, turn.question, 'matches')}>
                Show {matchProducts.length === 1 ? 'it' : `all ${matchProducts.length}`} in the catalog
              </button>
            </details>
          ) : null}
          {compareIds.length >= 2 ? (
            <div className="turn__product-actions">
              <button type="button" className="button button--primary button--small" onClick={() => onOpenCompare(compareIds)}>
                Open comparison table
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {turn.failed && isLast ? (
        <div className="turn__failed" role="alert">
          <p>This answer failed.</p>
          <button type="button" className="button button--ghost button--small" onClick={onRetry}>Try again</button>
        </div>
      ) : null}
    </li>
  );
}
