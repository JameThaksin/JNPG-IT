import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Suggestion } from '../api/client';

export const SUGGEST_DEBOUNCE_MS = 250;

/**
 * Autocomplete for any search input (Hero and catalogue). Same backend engine as /products?q=.
 * Debounced, cancels stale requests, keyboard accessible (ArrowUp/Down, Enter, Escape), ARIA combobox.
 */
export function useSuggest(q: string) {
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const navigate = useNavigate();
  const listId = useId();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setItems([]); return; }
    const ctl = new AbortController();
    const t = window.setTimeout(() => {
      api.suggest(term, ctl.signal).then((d) => { setItems(d); setActive(-1); }).catch(() => undefined);
    }, SUGGEST_DEBOUNCE_MS);
    return () => { window.clearTimeout(t); ctl.abort(); };
  }, [q]);

  const go = (s: Suggestion) => { setOpen(false); navigate(`/products/${encodeURIComponent(s.sku)}`); };
  const show = open && items.length > 0;

  const inputProps = {
    role: 'combobox' as const, 'aria-expanded': show, 'aria-controls': listId, 'aria-autocomplete': 'list' as const,
    'aria-activedescendant': show && active >= 0 ? `${listId}-${active}` : undefined, autoComplete: 'off',
    onFocus: () => setOpen(true),
    onBlur: () => window.setTimeout(() => setOpen(false), 150),
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') { setOpen(false); return; }
      if (!show) { if (e.key === 'ArrowDown') setOpen(true); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); go(items[active]); }
    },
    onInput: () => setOpen(true),
  };

  const list = show ? (
    <ul className="suggest-list" id={listId} role="listbox" data-testid="suggest-list">
      {items.map((s, i) => (
        <li key={s.sku} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'active' : ''}
          onMouseDown={(e) => { e.preventDefault(); go(s); }}>
          {s.imageUrl ? <img src={s.imageUrl} alt="" width={36} height={36} loading="lazy" /> : <span className="suggest-noimg" />}
          <span className="suggest-text"><span className="suggest-name">{s.name}</span><span className="suggest-meta">{s.brand} · {s.category}</span></span>
        </li>
      ))}
    </ul>
  ) : null;

  return { inputProps, list, close: () => setOpen(false) };
}
