import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Promotion } from '../api/client';
import { ChevronLeft, ChevronRight } from './Icons';

export const SLIDE_INTERVAL_MS = 5000;

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** Hero promotion carousel. Slides come from GET /api/promotions (MongoDB), never from frontend code. */
export default function PromoCarousel() {
  const [slides, setSlides] = useState<Promotion[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const touchX = useRef<number | null>(null);

  useEffect(() => { api.promotions().then(setSlides).catch(() => setFailed(true)); }, []);

  const count = slides?.length ?? 0;
  const go = useCallback((n: number) => setIndex((n + count) % Math.max(count, 1)), [count]);

  useEffect(() => {
    if (count < 2 || paused || reduced) return;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), SLIDE_INTERVAL_MS);
    return () => window.clearInterval(t);
  }, [count, paused, reduced]);

  if (failed) return <div className="promo p-4 text-center text-soft" role="status">โหลดโปรโมชันไม่สำเร็จ</div>;
  if (!slides) return <div className="promo placeholder-glow" aria-busy="true"><div className="placeholder w-100" style={{ aspectRatio: '744/250' }} /></div>;
  if (count === 0) return null;

  const multi = count > 1;
  return (
    <section
      className="promo"
      aria-roledescription="carousel"
      aria-label="โปรโมชัน"
      data-testid="promo-carousel"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onKeyDown={(e) => { if (!multi) return; if (e.key === 'ArrowLeft') go(index - 1); if (e.key === 'ArrowRight') go(index + 1); }}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (!multi || touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      <div className="promo-track" style={{ transform: `translateX(-${index * 100}%)`, transition: reduced ? 'none' : undefined }} aria-live={multi && !paused ? 'off' : 'polite'}>
        {slides.map((s, i) => {
          const img = <img src={s.imageUrl} alt={s.alt} loading={i === 0 ? 'eager' : 'lazy'} width={744} height={250} />;
          return (
            <div className="promo-slide" key={s.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${count}`} aria-hidden={i !== index}>
              {s.linkUrl ? <a href={s.linkUrl} tabIndex={i === index ? 0 : -1}>{img}</a> : img}
            </div>
          );
        })}
      </div>
      <div className="promo-fade" aria-hidden="true" />
      {multi && (
        <>
          <button type="button" className="promo-btn promo-prev" aria-label="สไลด์ก่อนหน้า" onClick={() => go(index - 1)}><ChevronLeft /></button>
          <button type="button" className="promo-btn promo-next" aria-label="สไลด์ถัดไป" onClick={() => go(index + 1)}><ChevronRight /></button>
          <div className="promo-dots">
            {slides.map((s, i) => (
              <button type="button" key={s.id} aria-label={`ไปยังสไลด์ ${i + 1}`} aria-current={i === index} onClick={() => go(i)} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
