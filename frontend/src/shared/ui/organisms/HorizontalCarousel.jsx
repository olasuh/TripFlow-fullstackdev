import { Children, useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../../lib/i18n/language';
import './horizontalCarousel.css';

/** One native scroll row. Cards retain their own links/actions and natural tab order. */
export function HorizontalCarousel({ label, children }) {
  const { t } = useLanguage();
  const track = useRef(null);
  const id = useId();
  const items = Children.toArray(children);
  const [edges, setEdges] = useState({ overflow: false, previous: false, next: false });

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const measure = () => {
      const max = Math.max(0, element.scrollWidth - element.clientWidth);
      const next = { overflow: max > 2, previous: element.scrollLeft > 2, next: max - element.scrollLeft > 2 };
      setEdges(old => old.overflow === next.overflow && old.previous === next.previous && old.next === next.next ? old : next);
    };
    measure();
    element.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    for (const child of element.children) observer?.observe(child);
    return () => {
      element.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [children]);

  function move(direction) {
    const element = track.current;
    if (!element || !element.children.length) return;
    const first = element.children[0];
    const second = element.children[1];
    const stride = second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
    const distance = direction * (stride || element.clientWidth);
    if (typeof element.scrollBy === 'function') element.scrollBy({ left: distance, behavior: 'auto' });
    else element.scrollLeft += distance;
  }

  if (!items.length) return null;
  return <div className="tf-carousel min-w-0" data-layout="horizontal-carousel">
    {edges.overflow && <div className="tf-carousel-controls" role="group" aria-label={label}>
      <button type="button" aria-label={`${t('Sebelumnya')} — ${label}`} aria-controls={id} disabled={!edges.previous} onClick={() => move(-1)} className="tf-carousel-arrow"><ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true"/></button>
      <button type="button" aria-label={`${t('Berikutnya')} — ${label}`} aria-controls={id} disabled={!edges.next} onClick={() => move(1)} className="tf-carousel-arrow"><ChevronRight size={18} strokeWidth={1.75} aria-hidden="true"/></button>
    </div>}
    <div id={id} ref={track} role="group" aria-label={label} tabIndex={edges.overflow ? 0 : undefined} className="tf-carousel-track">
      {items.map(child => <div key={child.key} className="tf-carousel-item">{child}</div>)}
    </div>
  </div>;
}
