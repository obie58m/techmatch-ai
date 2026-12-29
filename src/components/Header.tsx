import { useEffect, useRef } from 'react';
import type { FormEvent } from 'react';
import { pluralize } from '../utils/format.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface HeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSearchSubmit: () => void;
  cartCount: number;
  onOpenCart: () => void;
  showAssistantToggle: boolean;
  assistantOpen: boolean;
  onToggleAssistant: () => void;
}

export function Header(props: HeaderProps) {
  const { query, onQueryChange, onSearchSubmit, cartCount, onOpenCart, showAssistantToggle, assistantOpen, onToggleAssistant } = props;
  const inputRef = useRef<HTMLInputElement>(null);

  // "/" focuses the search box from anywhere outside a text field.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearchSubmit();
  };

  return (
    <header className="site-header">
      <p className="sample-banner" role="note">
        Portfolio demo · All products, brands and prices are <strong>fictional sample data</strong>. The cart is simulated; nothing can be bought.
      </p>
      <div className="site-header__inner">
        <a className="brand" href="/" aria-label="TechMatch AI home">
          <BrandLogo />
          <span className="brand__name">TechMatch <span className="brand__ai">AI</span></span>
        </a>

        <form className="search" role="search" onSubmit={submit}>
          <label htmlFor="catalog-search" className="visually-hidden">Search the sample catalog</label>
          <svg className="search__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="m20 20-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            id="catalog-search"
            className="search__input"
            type="search"
            value={query}
            placeholder="Try: wireless headphones under $150"
            autoComplete="off"
            onChange={(event) => onQueryChange(event.target.value)}
          />
          <kbd className="search__hint" aria-hidden="true">/</kbd>
        </form>

        <div className="site-header__actions">
          {showAssistantToggle ? (
            <button
              type="button"
              className="button button--accent"
              aria-expanded={assistantOpen}
              aria-controls="assistant"
              onClick={onToggleAssistant}
            >
              <span aria-hidden="true">✦</span> <span className="hide-sm">Ask</span> AI
            </button>
          ) : null}
          <button
            type="button"
            className="button button--ghost cart-button"
            onClick={onOpenCart}
            aria-label={`Open cart, ${pluralize(cartCount, 'item')}`}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
              <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="10" cy="20" r="1.4" fill="currentColor" />
              <circle cx="17" cy="20" r="1.4" fill="currentColor" />
            </svg>
            <span className="hide-sm">Cart</span>
            {cartCount > 0 ? <span className="badge-count" aria-hidden="true">{cartCount}</span> : null}
          </button>
        </div>
      </div>
    </header>
  );
}
