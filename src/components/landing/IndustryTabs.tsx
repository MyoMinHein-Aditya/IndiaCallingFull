'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import { LinkButton } from './LinkButton';
import { SCENES } from './IndustryScenes';

/**
 * Industry explorer inside a sticky scroll stage. Scroll progress (or the Expand/Collapse button)
 * drives one CSS variable, --p, which the active scene reads (floors separate / render wipes in).
 * Tabs follow the WAI-ARIA tabs pattern; there is no auto-advance.
 * Reduced motion: no sticky stage, scene shown fully expanded and rendered.
 */

const INDUSTRIES = [
  {
    id: 'real-estate',
    label: 'Real estate',
    desc: 'Qualifies enquiries, answers property questions and books site visits for your team.',
    points: ['Asks budget and area', 'Follows up on new enquiries', 'Books site visits'],
  },
  {
    id: 'education',
    label: 'Education',
    desc: 'Answers admission questions and follows up with families in their language, then books counselling.',
    points: ['Answers course questions', 'Follows up on enquiries', 'Books counselling visits'],
  },
  {
    id: 'healthcare',
    label: 'Healthcare',
    desc: 'Confirms appointments, answers common questions and hands over to your staff when needed.',
    points: ['Confirms appointments', 'Answers common questions', 'Hands over to a human'],
  },
  {
    id: 'finance',
    label: 'Financial services',
    desc: 'Checks consent first, reaches leads inside the calling window and passes interested people to your team.',
    points: ['Checks consent and DND', 'Qualifies interest', 'Hands leads to your team'],
  },
  {
    id: 'retail',
    label: 'Retail',
    desc: 'Follows up on enquiries, answers product questions and records the outcome of every call.',
    points: ['Answers product questions', 'Follows up on enquiries', 'Records every outcome'],
  },
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export function IndustryTabs() {
  const [i, setI] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const uid = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const cur = useRef(0);
  const target = useRef(0);
  const override = useRef<number | null>(null);
  const reduced = useRef(false);
  const raf = useRef(0);
  const expandedRef = useRef(false);
  const N = INDUSTRIES.length;
  const ind = INDUSTRIES[i];
  const scene = SCENES[ind.id];

  const paint = useCallback(() => {
    panelRef.current?.style.setProperty('--p', ease(clamp(cur.current)).toFixed(4));
    const ex = cur.current > 0.5;
    if (ex !== expandedRef.current) {
      expandedRef.current = ex;
      setExpanded(ex);
    }
  }, []);

  const tick = useCallback(() => {
    const t = override.current ?? target.current;
    const d = t - cur.current;
    if (reduced.current || Math.abs(d) < 0.002) {
      cur.current = t;
      paint();
      raf.current = 0;
      return;
    }
    cur.current += d * 0.14;
    paint();
    raf.current = requestAnimationFrame(tick);
  }, [paint]);

  const schedule = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => {
    reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced.current) {
      target.current = 1;
      cur.current = 1;
      paint();
      return;
    }
    const onScroll = () => {
      override.current = null;
      const wrap = wrapRef.current;
      const stage = stageRef.current;
      if (!wrap || !stage) return;
      const r = wrap.getBoundingClientRect();
      const total = r.height - stage.offsetHeight;
      target.current = total > 0 ? clamp((72 - r.top) / (total * 0.85)) : 0;
      schedule();
    };
    paint();
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [paint, schedule]);

  const toggle = () => {
    override.current = cur.current > 0.5 ? 0 : 1;
    schedule();
  };

  const select = (n: number, focus = false) => {
    const k = (n + N) % N;
    override.current = null;
    setI(k);
    if (focus) tabRefs.current[k]?.focus();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') select(i + 1, true);
    else if (e.key === 'ArrowLeft') select(i - 1, true);
    else if (e.key === 'Home') select(0, true);
    else if (e.key === 'End') select(N - 1, true);
    else return;
    e.preventDefault();
  };

  const arrowBtn =
    'flex h-11 w-11 items-center justify-center rounded-full border border-[#E6DFD1] bg-[#FFFDF8] transition-transform duration-300 ic-spring hover:-translate-y-0.5 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]';

  return (
    <div ref={wrapRef} className="ic-ind-scroll relative h-[175vh] lg:h-[225vh]">
      <div ref={stageRef} className="ic-ind-stage sticky top-[72px] pb-4">
        <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
          <div
            role="tablist"
            aria-label="Industries"
            onKeyDown={onKey}
            className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
          >
            {INDUSTRIES.map((t, k) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[k] = el;
                }}
                role="tab"
                type="button"
                id={`${uid}-tab-${k}`}
                aria-selected={k === i}
                aria-controls={`${uid}-panel`}
                tabIndex={k === i ? 0 : -1}
                onClick={() => select(k)}
                className={`h-10 shrink-0 rounded-full border px-4 text-[14px] transition-[background-color,color,border-color,transform] duration-300 ic-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8] motion-safe:active:scale-95 ${
                  k === i
                    ? 'border-[#0C0D11] bg-[#0C0D11] text-[#FFFDF8]'
                    : 'border-[#E6DFD1] bg-[#FFFDF8] text-[#544C40] hover:border-[#D6CCB9] hover:text-[#17150F]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div
            ref={panelRef}
            role="tabpanel"
            id={`${uid}-panel`}
            aria-labelledby={`${uid}-tab-${i}`}
            tabIndex={0}
            style={{ ['--p' as string]: 0 }}
            className="mt-5 grid gap-5 rounded-[28px] outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8] lg:grid-cols-12 lg:items-center lg:gap-8"
          >
            {/* scene */}
            <div className="lg:col-span-7">
              <div
                className="relative mx-auto w-full overflow-hidden rounded-[28px] border border-[#E6DFD1] bg-[#F4EEE3]"
                style={{ aspectRatio: '560 / 400', maxWidth: 'min(100%, calc((100svh - 240px) * 1.4))' }}
              >
                <svg
                  key={ind.id}
                  viewBox="0 0 560 400"
                  className="block h-full w-full"
                  role="img"
                  aria-label={`${ind.label} scene: ${ind.id === 'education' ? 'a classroom drawn in line work, rendered as you scroll' : 'a building whose floors separate as you scroll'}`}
                >
                  {scene.art}
                </svg>
                {scene.chips.map((c) => (
                  <span
                    key={`${ind.id}-${c.text}`}
                    aria-hidden="true"
                    className="ic-bob pointer-events-none absolute whitespace-nowrap rounded-full border border-[#E6DFD1] bg-[#FFFDF8]/95 px-2.5 py-1 text-[10px] text-[#17150F] shadow-sm sm:px-3 sm:py-1.5 sm:text-[12px]"
                    style={{
                      left: `${c.left}%`,
                      top: `${c.top}%`,
                      opacity: `clamp(0, (var(--p) - ${c.at}) * 6, 1)`,
                    }}
                  >
                    <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#00C853] align-middle" />
                    {c.text}
                  </span>
                ))}
                <span className="absolute inset-x-0 bottom-1.5 text-center text-[10px] text-[#6E6556]">
                  Illustration with sample activity
                </span>
              </div>

              <div className="mx-auto mt-3 flex max-w-[560px] items-center gap-3 lg:max-w-none">
                <button
                  type="button"
                  onClick={toggle}
                  className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-[#E6DFD1] bg-[#FFFDF8] px-3.5 text-[13px] text-[#17150F] transition-transform duration-300 ic-spring hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                >
                  {expanded ? (
                    <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {expanded ? 'Collapse' : 'Expand'}
                </button>
                <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-[#E6DFD1]" aria-hidden="true">
                  <span
                    className="block h-full origin-left rounded-full bg-[#FF6A00]"
                    style={{ transform: 'scaleX(var(--p))' }}
                  />
                </span>
              </div>
            </div>

            {/* details */}
            <div className="lg:col-span-5">
              <p className="text-[13px] text-[#6E6556] tabular-nums">
                {i + 1} of {N}
              </p>
              <h3 key={`h-${ind.id}`} className="ic-bubble mt-1 font-display text-[32px] leading-[1.08] sm:text-[44px]">
                {ind.label}
              </h3>
              <p className="mt-3 text-[14px] leading-relaxed text-[#6E6556] sm:text-[15px]">{ind.desc}</p>
              <span className="mt-4 inline-block rounded-full border border-[#FCD9B6] bg-[#FFF4E8] px-3 py-1 text-[12px] font-medium text-[#C24D00]">
                Consent and calling window checked
              </span>
              <ul className="mt-4 hidden space-y-2.5 text-[14px] text-[#3E3830] sm:block">
                {ind.points.map((p) => (
                  <li key={p} className="flex gap-2.5">
                    <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#E65C00]" aria-hidden="true" />
                    {p}
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-8">
                <LinkButton href="/register" size="lg" className="!rounded-full">
                  Create workspace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
                <button type="button" onClick={() => select(i - 1)} aria-label="Previous industry" className={arrowBtn}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => select(i + 1)} aria-label="Next industry" className={arrowBtn}>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default IndustryTabs;
