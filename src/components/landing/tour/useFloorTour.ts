'use client';

import { useCallback, useRef, useState } from 'react';
import { FLOORS } from '../content/floors';
import { useMediaQuery } from '../useMediaQuery';
import { measureScroll, useScrollProgress } from '../useScrollProgress';

/** Must match the media query around the .ic-tour rules in globals.css. */
const TOUR_QUERY = '(scripting: enabled) and (prefers-reduced-motion: no-preference)';

/** Scroll steps after the hero: one per floor. */
const STEPS = FLOORS.length;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** -1 is the hero view and 0..5 are floors. Each stop holds briefly before moving on. */
function focusFromProgress(progress: number) {
  const position = progress * STEPS;
  const step = Math.floor(position);
  const between = clamp((position - step - 0.2) / 0.6);
  return Math.min(STEPS - 1, step - 1 + between);
}

export function useFloorTour() {
  const enabled = useMediaQuery(TOUR_QUERY);
  const sectionRef = useRef<HTMLElement>(null);
  const warmRef = useRef<HTMLDivElement>(null);
  const duskRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef(-1);
  const [activeIndex, setActiveIndex] = useState(-1);

  const onProgress = useCallback((progress: number) => {
    const focus = focusFromProgress(progress);
    focusRef.current = focus;
    // The sky: morning plaster, warm afternoon, then dusk.
    if (warmRef.current) warmRef.current.style.opacity = String(clamp((focus - 1) / 2.5));
    if (duskRef.current) duskRef.current.style.opacity = String(clamp((focus - 3.5) / 1.5));
    setActiveIndex(Math.round(focus));
  }, []);

  useScrollProgress(sectionRef, onProgress, enabled);

  const jumpTo = useCallback(
    (index: number) => {
      const section = sectionRef.current;
      if (!enabled || !section) return;
      const { start, travel } = measureScroll(section);
      window.scrollTo({ top: start + (travel * (index + 1)) / STEPS, behavior: 'smooth' });
    },
    [enabled]
  );

  return { enabled, sectionRef, warmRef, duskRef, focusRef, activeIndex, jumpTo };
}
