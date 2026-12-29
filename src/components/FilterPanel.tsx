import { useId } from 'react';
import { priceBounds } from '../catalog/catalog.ts';
import type { Filters } from '../types/filters.ts';
import type { SortOrder } from '../types/product.ts';
import { formatPrice } from '../utils/format.ts';

interface FilterPanelProps {
  filters: Filters;
  onChange: (filters: Filters) => void;
  onReset: () => void;
  expanded: boolean;
  onToggleExpanded: () => void;
}

const SLIDER_MAX = Math.ceil(priceBounds().max / 50) * 50;
const QUICK_BUDGETS = [100, 150, 500, 1000];

export function FilterPanel({ filters, onChange, onReset, expanded, onToggleExpanded }: FilterPanelProps) {
  const id = useId();
  const update = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const budget = filters.maxPrice ?? SLIDER_MAX;

  return (
    <section className="filters" aria-labelledby={`${id}-title`}>
      <div className="filters__head">
        <h2 id={`${id}-title`} className="filters__title">Filters</h2>
        <button
          type="button"
          className="button button--ghost button--small filters__toggle"
          aria-expanded={expanded}
          aria-controls={`${id}-body`}
          onClick={onToggleExpanded}
        >
          {expanded ? 'Hide filters' : 'Show filters'}
        </button>
      </div>

      <div id={`${id}-body`} className="filters__body" data-expanded={expanded}>
        <fieldset className="filters__group">
          <legend>Budget</legend>
          <label htmlFor={`${id}-budget`} className="filters__budget-label">
            Up to <strong>{filters.maxPrice == null ? 'any price' : formatPrice(budget)}</strong>
          </label>
          <input
            id={`${id}-budget`}
            className="range"
            type="range"
            min={0}
            max={SLIDER_MAX}
            step={25}
            value={budget}
            aria-valuetext={filters.maxPrice == null ? 'Any price' : formatPrice(budget)}
            onChange={(event) => {
              const value = Number(event.target.value);
              update({ maxPrice: value >= SLIDER_MAX ? null : value });
            }}
          />
          <div className="filters__quick" role="group" aria-label="Quick budgets">
            {QUICK_BUDGETS.map((value) => (
              <button
                key={value}
                type="button"
                className="chip chip--small"
                aria-pressed={filters.maxPrice === value}
                onClick={() => update({ maxPrice: filters.maxPrice === value ? null : value })}
              >
                ≤ {formatPrice(value)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="filters__group">
          <legend>Availability &amp; features</legend>
          <label className="checkbox">
            <input type="checkbox" checked={filters.inStockOnly} onChange={(event) => update({ inStockOnly: event.target.checked })} />
            Available now
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={filters.wirelessOnly} onChange={(event) => update({ wirelessOnly: event.target.checked })} />
            Wireless only
          </label>
        </fieldset>

        <div className="filters__group">
          <label htmlFor={`${id}-sort`} className="filters__label">Sort by</label>
          <select id={`${id}-sort`} className="select" value={filters.sort} onChange={(event) => update({ sort: event.target.value as SortOrder })}>
            <option value="relevance">Best match</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="name">Name</option>
          </select>
        </div>

        <button type="button" className="button button--ghost button--small" onClick={onReset}>Reset filters</button>
      </div>
    </section>
  );
}
