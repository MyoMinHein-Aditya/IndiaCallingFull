'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useMediaQuery } from '../useMediaQuery';
import { useScrollProgress } from '../useScrollProgress';

/** Must match the media query around the .ic-street rules in globals.css. */
const PINNED_QUERY =
  '(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-width: 1024px) and (pointer: fine)';

/**
 * While pinned, page scrolling slides the street sideways. Elsewhere the
 * viewport is a normal horizontal scroller and this does nothing.
 */
export function useStreetScroll() {
  const pinned = useMediaQuery(PINNED_QUERY);
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const onProgress = useCallback((progress: number) => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;
    const distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
    track.style.transform = `translate3d(${-progress * distance}px, 0, 0)`;
    track.style.setProperty('--street', progress.toFixed(4));
  }, []);

  useScrollProgress(sectionRef, onProgress, pinned);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!pinned || !viewport || !track) return;
    viewport.scrollLeft = 0;
    return () => {
      track.style.removeProperty('transform');
      track.style.removeProperty('--street');
    };
  }, [pinned]);

  return { sectionRef, viewportRef, trackRef };
}
