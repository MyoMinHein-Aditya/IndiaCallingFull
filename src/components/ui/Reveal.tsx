'use client';

import React, { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';

export interface RevealProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

/**
 * Progressive-enhancement scroll reveal container.
 * Uses IntersectionObserver to animate elements gently into place via
 * compositor properties (opacity + transform) while keeping SSR / reduced-motion readable.
 */
export function Reveal({ children, delayMs = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }

    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    // Already above or inside viewport on initial load -> keep visible without flash
    if (rect.top < window.innerHeight * 0.92) {
      setVisible(true);
      return;
    }

    setArmed(true);
    setVisible(false);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    observer.observe(el);

    // Failsafe ensure content never remains hidden
    const fallbackTimer = setTimeout(() => setVisible(true), 1200);

    return () => {
      observer.disconnect();
      clearTimeout(fallbackTimer);
    };
  }, []);

  return (
    <div
      ref={ref}
      style={armed && delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={clsx(
        armed && 'motion-safe:transition-[opacity,transform] motion-safe:duration-500 motion-safe:ease-out',
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3',
        className
      )}
    >
      {children}
    </div>
  );
}

export default Reveal;
