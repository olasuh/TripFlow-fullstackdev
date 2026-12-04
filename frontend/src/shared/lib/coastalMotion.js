import { useSyncExternalStore } from 'react';

const query = '(prefers-reduced-motion: reduce)';
const ease = [.2, .75, .25, 1];
const preference = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia(query) : null;
function subscribe(notify) {
  const media = preference();
  if (!media) return () => {};
  if (media.addEventListener) {
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
  }
  if (media.addListener) {
    media.addListener(notify);
    return () => media.removeListener(notify);
  }
  return () => {};
}
const read = () => Boolean(preference()?.matches);
const serverSnapshot = () => true;

// Pure presets are shared across pages; no route keys or layout animations.
export function coastalEntrance(reduced, { duration = .54, delay = 0, distance = 26, opacity = .12 } = {}) {
  const target = distance ? { opacity: 1, y: 0 } : { opacity: 1 };
  const initial = distance ? { opacity, y: distance } : { opacity };
  return { initial: reduced ? false : initial, animate: target,
    transition: reduced ? { duration: 0 } : { duration, delay, ease } };
}
export function useCoastalMotion() {
  const reduced = useSyncExternalStore(subscribe, read, serverSnapshot);
  const enter = options => coastalEntrance(reduced, options);
  const reveal = (options = {}) => {
    const preset = enter({ duration: .72, distance: 34, ...options });
    // Keep content visible and usable in test/older browsers without observers.
    if (reduced || typeof IntersectionObserver !== 'function') return preset;
    const { animate, ...rest } = preset;
    return { ...rest, whileInView: animate, viewport: { once: true, amount: .15 } };
  };
  return { enter, reveal, reduced };
}
