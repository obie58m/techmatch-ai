import { useCallback, useState } from 'react';
import { MAX_COMPARE } from '../catalog/catalog.ts';

/** The products picked for comparison (at most MAX_COMPARE) and whether the comparison table is open. */
export function useCompareSelection() {
  const [ids, setIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  const toggle = useCallback((id: string) => {
    setIds((current) => {
      if (current.includes(id)) return current.filter((each) => each !== id);
      return current.length >= MAX_COMPARE ? current : [...current, id];
    });
  }, []);

  /** Replaces the selection, e.g. with the products the assistant compared. */
  const select = useCallback((next: string[]) => setIds(next.slice(0, MAX_COMPARE)), []);

  const openWith = useCallback((next: string[]) => {
    select(next);
    setOpen(true);
  }, [select]);

  return {
    ids,
    open,
    toggle,
    select,
    openWith,
    clear: useCallback(() => setIds([]), []),
    show: useCallback(() => setOpen(true), []),
    hide: useCallback(() => setOpen(false), []),
  };
}
