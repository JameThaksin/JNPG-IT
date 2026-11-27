import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Promotion } from '../api/client';
import { ChevronLeft, ChevronRight, SearchIcon } from './Icons';
import { useSuggest } from './SearchSuggest';

export const SLIDE_INTERVAL_MS = 5000;
const TRANSITION_MS = 650;

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

type Slide = { kind: 'brand' } | { kind: 'promo'; promo: Promotion };

function HeroSearch({ className }: { className: string }) {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const sg = useSuggest(q);
  const submit = (e: FormEvent) => { e.preventDefault(); sg.close(); navigate(`/products?q=${encodeURIComponent(q.trim())}`); };
  return (
    <form className={className} role="search" onSubmit={submit} data-testid="hero-search">
      <label className="hs-field suggest-anchor">
        <SearchIcon size={20} />
        <span className="visually-hidden">ค้นหาสินค้า</span>
        <input type="search" placeholder="ค้นหาอุปกรณ์คู่ใจของคุณ..." value={q} onChange={(e) => setQ(e.target.value)} {...sg.inputProps} />
        {sg.list}
      </label>
      <button className="hs-btn" type="submit">ค้นหา</button>
    </form>
  );
}

/**
 * One full-width carousel: slide 1 is the permanent Brand Hero banner (a site asset, not a DB record, so
 * Promotion CRUD can never remove it); slides 2+ are enabled promotions from MongoDB (images from GridFS).
 * Seamless infinite loop via one clone at each end. Pauses on hover, focus (incl. typing in search) and
 * when the tab is hidden; no autoplay with prefers-reduced-motion.
 */
export default function HeroCarousel() {
  const [promos, setPromos] = useState<Promotion[]>([]);
  const [promoError, setPromoError] = useState(false);
  const slides: Slide[] = [{ kind: 'brand' }, ...promos.map((promo) => ({ kind: 'promo' as const, promo }))];
  const n = slides.length;
  const multi = n > 1;
  const [pos, setPos] = useState(1); // index into [clone(last), ...slides, clone(first)]
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const [stopped, setStopped] = useState(false); // user-controlled pause (WCAG 2.2.2)
  const [hidden, setHidden] = useState(false);
  const reduced = useReducedMotion();
  const touchX = useRef<number | null>(null);
  const busy = useRef(false);

  useEffect(() => { api.promotions().then(setPromos).catch(() => setPromoError(true)); }, []);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const active = ((pos - 1) % n + n) % n;
  const go = useCallback((target: number) => {
    if (!multi || busy.current) return;
    if (reduced) { setAnimate(false); setPos(((target - 1) % n + n) % n + 1); return; }
    busy.current = true;
    setAnimate(true);
    setPos(target);
  }, [multi, n, reduced]);

  // After sliding onto a clone, jump (without animation) to the real slide it mirrors.
  const onTransitionEnd = () => {
    busy.current = false;
    if (pos === n + 1) { setAnimate(false); setPos(1); }
    else if (pos === 0) { setAnimate(false); setPos(n); }
  };
  useEffect(() => {
    if (animate) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    return () => cancelAnimationFrame(id);
  }, [animate]);
  // Safety: if transitionend never fires (e.g. tab hidden mid-slide) release the lock.
  useEffect(() => { const t = window.setTimeout(() => { if (busy.current) onTransitionEnd(); }, TRANSITION_MS + 200); return () => window.clearTimeout(t); });

  useEffect(() => {
    if (!multi || paused || stopped || hidden || reduced) return;
    const t = window.setTimeout(() => go(pos + 1), SLIDE_INTERVAL_MS);
    return () => window.clearTimeout(t);
  }, [multi, paused, stopped, hidden, reduced, pos, go]);

  const track = multi ? [slides[n - 1], ...slides, slides[0]] : slides;
  const offset = multi ? pos : 0;

  const renderSlide = (s: Slide, i: number, isClone: boolean) => {
    const realIndex = multi ? ((i - 1) % n + n) % n : 0;
    const isActive = !isClone && realIndex === active;
    const common = { className: 'hc-slide', role: 'group', 'aria-roledescription': 'slide', 'aria-label': `${realIndex + 1} / ${n}`, 'aria-hidden': !isActive, key: `${i}-${isClone ? 'c' : 'r'}`,
      // inert keeps off-screen slides (and their search box / links) out of the tab order
      ref: (el: HTMLDivElement | null) => { if (el) { if (isActive) el.removeAttribute('inert'); else el.setAttribute('inert', ''); } } } as const;
    if (s.kind === 'brand') {
      return (
        <div {...common} data-slide="brand">
          <img className="banner-image" src="/brand/hero-banner.webp" width={1257} height={430} loading="eager" fetchPriority="high"
            alt="UPGRADE YOUR SETUP. ของแรงไม่ได้มีไว้โชว์ แต่มีไว้ให้คุณแบกทีมได้ทุกตา จบครบที่ JNPG IT" />
        </div>
      );
    }
    const img = <img className="banner-image" src={s.promo.imageUrl} alt={s.promo.alt} loading={isActive ? 'eager' : 'lazy'} width={1257} height={430} />;
    return (
      <div {...common} data-slide="promo">
        {s.promo.linkUrl ? <a href={s.promo.linkUrl} tabIndex={isActive ? 0 : -1}>{img}</a> : img}
      </div>
    );
  };

  return (
    <section className="hero-carousel-wrap" id="promotions" aria-label="แบนเนอร์และโปรโมชั่น">
      <h1 className="visually-hidden">JNPG IT — UPGRADE YOUR SETUP.</h1>
      <div
        className="hero-carousel banner-frame"
        aria-roledescription="carousel"
        data-testid="hero-carousel"
        data-active={active}
        data-count={n}
        data-autoplay={multi && !stopped && !reduced ? 'on' : 'off'}
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false); }}
        onKeyDown={(e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (e.key === 'ArrowLeft') go(pos - 1); if (e.key === 'ArrowRight') go(pos + 1); }}
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(pos + (dx < 0 ? 1 : -1));
          touchX.current = null;
        }}
      >
        <div className="hc-track" onTransitionEnd={(e) => { if (e.target === e.currentTarget) onTransitionEnd(); }}
          style={{ transform: `translate3d(-${offset * 100}%,0,0)`, transition: animate && !reduced ? `transform ${TRANSITION_MS}ms cubic-bezier(.4,0,.2,1)` : 'none' }}>
          {multi
            ? track.map((s, i) => renderSlide(s, i, i === 0 || i === n + 1))
            : renderSlide(slides[0], 0, false)}
        </div>
        {multi && (
          <>
            <button type="button" className="hc-btn hc-prev" aria-label="สไลด์ก่อนหน้า" onClick={() => go(pos - 1)}><ChevronLeft /></button>
            <button type="button" className="hc-btn hc-next" aria-label="สไลด์ถัดไป" onClick={() => go(pos + 1)}><ChevronRight /></button>
            {!reduced && <button type="button" className="hc-btn hc-pause" aria-label={stopped ? 'เล่นสไลด์อัตโนมัติ' : 'หยุดสไลด์อัตโนมัติ'} aria-pressed={stopped} onClick={() => setStopped((v) => !v)} data-testid="hc-pause">
              {stopped ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5v14l12-7z" /></svg> : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>}
            </button>}
            <div className="hc-dots">
              {slides.map((s, i) => (
                <button type="button" key={s.kind === 'brand' ? 'brand' : s.promo.id} aria-label={`ไปยังสไลด์ ${i + 1}`} aria-current={i === active} onClick={() => go(i + 1)} />
              ))}
            </div>
          </>
        )}
        <div className="visually-hidden" aria-live="polite">{`สไลด์ ${active + 1} จาก ${n}`}</div>
      </div>
      {/* Persistent search: outside the slide track, so it never moves with or disappears from any slide. */}
      <HeroSearch className="hero-search-bar" />
      {promoError && <p className="small text-soft mt-2 mb-0" role="status">โหลดโปรโมชั่นไม่สำเร็จ — แสดงเฉพาะแบนเนอร์หลัก</p>}
    </section>
  );
}
