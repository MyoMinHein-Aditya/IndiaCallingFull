'use client';

import { useEffect, type RefObject } from 'react';

/** Height of the sticky site header, which pinned stages sit under. */
const HEADER_HEIGHT = 64;

/**
 * Scroll range of a tall section whose first child is a sticky stage:
 * `start` is the scrollY where pinning begins, `travel` is how far it stays pinned.
 */
export function measureScroll(section: HTMLElement) {
  const stage = section.firstElementChild as HTMLElement;
  return {
    start: section.getBoundingClientRect().top + window.scrollY - HEADER_HEIGHT,
    travel: section.offsetHeight - stage.offsetHeight,
  };
}

/**
 * Reports how far the page has scrolled through a pinned section, from 0 to 1,
 * at most once per frame. `onProgress` must be stable (wrap it in useCallback).
 * Scrolling itself is never intercepted.
 */
export function useScrollProgress(
  sectionRef: RefObject<HTMLElement | null>,
  onProgress: (progress: number) => void,
  enabled: boolean
) {
  useEffect(() => {
    const section = sectionRef.current;
    if (!enabled || !section) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { start, travel } = measureScroll(section);
      const progress = travel > 0 ? (window.scrollY - start) / travel : 0;
      onProgress(Math.min(1, Math.max(0, progress)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [sectionRef, onProgress, enabled]);
}
