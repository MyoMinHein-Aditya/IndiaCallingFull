'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { LinkButton } from './LinkButton';

/**
 * Hero product gallery: seven real mini screens stacked in 3D depth.
 * Scroll progress through a sticky section (or keys, drag, buttons, dots) moves the stack.
 * Transforms are written directly to the card elements inside a rAF loop.
 * Reduced motion: the section is a normal height and navigation jumps without animation.
 */

const BARS = [38, 66, 48, 88, 56, 80, 44, 72, 52, 84, 46, 68];
function Wave({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-end gap-[3px] ${className}`} aria-hidden="true">
      {BARS.map((h, i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-[#FF6A00] animate-ic-voice-bar"
          style={{ height: `${h}%`, animationDelay: `${i * 85}ms` }}
        />
      ))}
    </span>
  );
}

function Pill({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'ok' | 'orange' | 'warn' }) {
  const t = {
    neutral: 'bg-[#F5F1E8] text-[#544C40] border-[#E6DFD1]',
    ok: 'bg-[#EEF7EF] text-[#0F7240] border-[#C7E8D0]',
    orange: 'bg-[#FFF4E8] text-[#C24D00] border-[#FCD9B6]',
    warn: 'bg-[#FFF7E6] text-[#8F5300] border-[#F2D9A6]',
  }[tone];
  return <span className={`rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${t}`}>{children}</span>;
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[#E6DFD1]/80 py-2.5 text-[14px] last:border-0">
      <dt className="text-[#6E6556]">{k}</dt>
      <dd className="text-right font-medium text-[#17150F]">{v}</dd>
    </div>
  );
}

type Slide = { label: string; title: string; body: React.ReactNode };

function buildSlides(voice: string, model: string): Slide[] {
  return [
    {
      label: 'Agents',
      title: 'Agent',
      body: (
        <>
          <div className="flex items-center justify-between">
            <p className="font-display text-[26px] leading-tight">Admissions follow-up</p>
            <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#138A4B]">
              <span className="h-2 w-2 rounded-full bg-[#00C853]" />
              Ready
            </span>
          </div>
          <dl className="mt-4">
            <Row k="Languages" v="Hindi, English" />
            <Row k="Voice" v={voice} />
            <Row k="Model" v={model} />
            <Row k="Direction" v="Outbound" />
          </dl>
        </>
      ),
    },
    {
      label: 'Calls',
      title: 'Live call',
      body: (
        <>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[18px] font-semibold">Rohan Mehta</p>
              <p className="text-[13px] text-[#6E6556] tabular-nums">+91 98XXXXXX21</p>
            </div>
            <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#C24D00]">
              <span className="h-2 w-2 rounded-full bg-[#FF6A00]" />
              Live
            </span>
          </div>
          <div className="mt-6 flex h-[110px] items-end justify-center rounded-2xl bg-[#FAF7F0] px-6 pb-5 pt-4">
            <Wave className="h-full w-full justify-between" />
          </div>
          <p className="mt-4 text-center font-display text-[34px] tabular-nums">01:42</p>
        </>
      ),
    },
    {
      label: 'Calls',
      title: 'Transcript',
      body: (
        <>
          <ol className="space-y-2.5 text-[14px] leading-snug">
            <li className="max-w-[86%] rounded-2xl rounded-tl-md bg-[#F5F1E8] px-3.5 py-2.5">
              Namaste, I&apos;m an AI assistant from Sunrise Academy.
            </li>
            <li className="ml-auto max-w-[78%] rounded-2xl rounded-tr-md border border-[#E6DFD1] px-3.5 py-2.5">
              Haan, weekend batch batayiye.
            </li>
            <li className="max-w-[86%] rounded-2xl rounded-tl-md bg-[#F5F1E8] px-3.5 py-2.5">
              Saturday 10 AM has seats. Shall I book a visit?
            </li>
          </ol>
          <p className="mt-4 flex items-center gap-2 text-[13px] text-[#6E6556]">
            <CheckCircle2 className="h-4 w-4 text-[#138A4B]" aria-hidden="true" />
            Recording saved
          </p>
        </>
      ),
    },
    {
      label: 'Compliance',
      title: 'Calling window',
      body: (
        <>
          <div className="flex items-baseline justify-between">
            <p className="font-display text-[30px] tabular-nums">10:00 to 19:00</p>
            <Pill tone="ok">Eligible</Pill>
          </div>
          <div className="relative mt-4 h-3 rounded-full bg-[#EDE6D8]" aria-hidden="true">
            <span className="absolute inset-y-0 rounded-full bg-[#17150F]" style={{ left: '41.6%', width: '37.5%' }} />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-[#A3998A] tabular-nums" aria-hidden="true">
            <span>00:00</span>
            <span>12:00</span>
            <span>24:00</span>
          </div>
          <dl className="mt-3">
            <Row k="Suppression list" v="Not listed" />
            <Row k="Consent" v="Granted" />
            <Row k="DLT" v="Registered" />
          </dl>
        </>
      ),
    },
    {
      label: 'Leads',
      title: 'Leads',
      body: (
        <ul className="divide-y divide-[#E6DFD1]/80 text-[14px]">
          {[
            ['Rohan Mehta', 'Interested', 'orange'],
            ['Priya Nair', 'Follow up', 'warn'],
            ['Amit Shah', 'No answer', 'neutral'],
            ['Sana Khan', 'Booked', 'ok'],
          ].map(([n, s, t]) => (
            <li key={n} className="flex items-center justify-between py-3">
              <span className="font-medium">{n}</span>
              <Pill tone={t as 'ok'}>{s}</Pill>
            </li>
          ))}
        </ul>
      ),
    },
    {
      label: 'Calendar',
      title: 'Appointments',
      body: (
        <ul className="space-y-3">
          {[
            ['Sat', '10:00', 'Counselling visit', 'Rohan Mehta'],
            ['Mon', '11:30', 'Site visit', 'Priya Nair'],
            ['Tue', '16:00', 'Demo call', 'Sana Khan'],
          ].map(([d, t, what, who]) => (
            <li key={who} className="flex items-center gap-4 rounded-2xl border border-[#E6DFD1] bg-[#FAF7F0] px-4 py-3">
              <span className="w-12 text-center">
                <span className="block text-[12px] text-[#6E6556]">{d}</span>
                <span className="block text-[15px] font-semibold tabular-nums">{t}</span>
              </span>
              <span>
                <span className="block text-[14px] font-medium">{what}</span>
                <span className="block text-[12px] text-[#6E6556]">{who}</span>
              </span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      label: 'Billing',
      title: 'Billing',
      body: (
        <>
          <p className="font-display text-[30px]">Per minute, in INR</p>
          <dl className="mt-4">
            <Row k="Call length" v="61 seconds" />
            <Row k="Billed" v="2 minutes" />
            <Row k="Tax on invoice" v="CGST 9%, SGST 9%" />
          </dl>
          <p className="mt-3 text-[13px] text-[#6E6556]">Every started minute counts.</p>
        </>
      ),
    },
  ];
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const W = 520;
const H = 340;

export function CardGallery({ voice, model }: { voice: string; model: string }) {
  const slides = React.useMemo(() => buildSlides(voice, model), [voice, model]);
  const N = slides.length;
  const sectionRef = useRef<HTMLElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const curRef = useRef(0);
  const targetRef = useRef(0);
  const reducedRef = useRef(false);
  const rafRef = useRef(0);
  const dragX = useRef<number | null>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);

  const draw = useCallback(
    (cur: number) => {
      for (let i = 0; i < N; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const pos = i - cur;
        let tf: string;
        let op: number;
        if (pos >= 0) {
          tf = `translate3d(0, ${(-pos * 46).toFixed(1)}px, ${(-pos * 80).toFixed(1)}px)`;
          op = pos <= 2.2 ? 1 : clamp(3.2 - pos);
        } else {
          const q = clamp(-pos);
          tf = `translate3d(0, ${(q * 70).toFixed(1)}px, ${(q * 320).toFixed(1)}px) rotateX(${(-q * 10).toFixed(1)}deg)`;
          op = clamp(1 - (q - 0.4) * 1.8);
        }
        el.style.transform = tf;
        el.style.opacity = op.toFixed(3);
        el.style.visibility = op <= 0.01 ? 'hidden' : 'visible';
        const shade = el.querySelector('[data-shade]') as HTMLElement | null;
        if (shade) shade.style.opacity = String(clamp(Math.max(0, pos) * 0.08, 0, 0.4));
      }
      const a = clamp(Math.round(cur), 0, N - 1);
      if (a !== activeRef.current) {
        activeRef.current = a;
        setActive(a);
      }
    },
    [N]
  );

  const tick = useCallback(() => {
    const d = targetRef.current - curRef.current;
    if (reducedRef.current || Math.abs(d) < 0.002) {
      curRef.current = targetRef.current;
      draw(curRef.current);
      rafRef.current = 0;
      return;
    }
    curRef.current += d * 0.16;
    draw(curRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }, [draw]);

  const schedule = useCallback(() => {
    if (!rafRef.current) rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const goTo = useCallback(
    (i: number) => {
      const idx = clamp(i, 0, N - 1);
      const section = sectionRef.current;
      if (!reducedRef.current && section) {
        const r = section.getBoundingClientRect();
        const total = r.height - window.innerHeight;
        if (total > 0) {
          window.scrollTo({ top: window.scrollY + r.top + total * 0.9 * (idx / (N - 1)), behavior: 'smooth' });
          return;
        }
      }
      targetRef.current = idx;
      schedule();
    },
    [N, schedule]
  );

  useEffect(() => {
    const section = sectionRef.current;
    const stack = stackRef.current;
    if (!section || !stack) return;
    reducedRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fit = () => stack.style.setProperty('--cs', String(stack.clientWidth / W));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stack);

    const onScroll = () => {
      if (reducedRef.current) return;
      const r = section.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      targetRef.current = total > 0 ? clamp(-r.top / (total * 0.9)) * (N - 1) : 0;
      schedule();
    };
    draw(0);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [N, draw, schedule]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const a = activeRef.current;
    if ((e.key === 'ArrowRight' || e.key === 'ArrowDown') && a < N - 1) {
      e.preventDefault();
      goTo(a + 1);
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && a > 0) {
      e.preventDefault();
      goTo(a - 1);
    }
  };

  const cur = slides[active];

  return (
    <section ref={sectionRef} aria-labelledby="hero-title" className="ic-hero-scroll relative h-[270vh] lg:h-[330vh]">
      <div className="ic-hero-stage sticky top-0 flex h-[100svh] flex-col items-center overflow-hidden pt-[72px]">
        {/* headline */}
        <div className="px-5 text-center">
          <h1
            id="hero-title"
            className="font-display text-[32px] font-normal leading-[1.08] tracking-[-0.02em] text-[#17150F] sm:text-[48px] lg:text-[56px] animate-ic-fade-up"
          >
            Voice agents for Indian businesses.
          </h1>
          <div className="mt-4 flex items-center justify-center gap-5 animate-ic-fade-up" style={{ animationDelay: '90ms' }}>
            <LinkButton href="/register" size="lg" className="!rounded-full">
              Create workspace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </LinkButton>
            <Link
              href="/login"
              className="rounded-md text-[14px] text-[#6E6556] underline decoration-[#D6CCB9] underline-offset-4 transition-colors hover:text-[#17150F] hover:decoration-[#E65C00]"
            >
              Sign in
            </Link>
          </div>
        </div>

        {/* gallery */}
        <div
          className="relative mt-5 flex min-h-0 w-full flex-1 flex-col items-center outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8] rounded-2xl"
          tabIndex={0}
          role="group"
          aria-roledescription="carousel"
          aria-label="Product screens. Use arrow keys to move between them."
          onKeyDown={onKeyDown}
        >
          <div className="text-center" role="status" aria-live="polite">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[#A3998A]">{cur.label}</p>
            <p className="mt-1 text-[18px] font-semibold text-[#17150F] sm:text-[20px]">{cur.title}</p>
          </div>

          {/* stack */}
          <div
            className="relative mt-4 w-[min(86vw,520px,calc(40svh*1.53))] touch-pan-y [--cs:0.6] sm:[--cs:0.9]"
            style={{ aspectRatio: `${W} / ${H}`, perspective: '1400px', marginTop: 'clamp(110px, 18svh, 150px)' }}
            ref={stackRef}
            onPointerDown={(e) => {
              dragX.current = e.clientX;
            }}
            onPointerUp={(e) => {
              if (dragX.current === null) return;
              const dx = e.clientX - dragX.current;
              dragX.current = null;
              if (Math.abs(dx) > 50) goTo(activeRef.current + (dx < 0 ? 1 : -1));
            }}
            onPointerCancel={() => {
              dragX.current = null;
            }}
          >
            <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d', transform: 'rotateX(8deg)' }}>
              {slides.map((s, i) => (
                <div
                  key={s.title}
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  className="absolute inset-0"
                  style={{ transformStyle: 'preserve-3d', willChange: 'transform, opacity' }}
                  aria-hidden={i !== active}
                >
                  <div
                    className={`ic-gcard group absolute inset-0 overflow-hidden rounded-[26px] border border-[#E6DFD1] bg-[#FFFDF8] shadow-[0_24px_50px_-24px_rgba(60,45,20,0.35)] transition-transform duration-300 ease-calm ${
                      i === active ? 'hover:-translate-y-1.5' : ''
                    }`}
                  >
                    <div className="absolute left-0 top-0 origin-top-left p-7 text-[#17150F]" style={{ width: W, height: H, transform: 'scale(var(--cs))' }}>
                      {s.body}
                    </div>
                    <span data-shade className="pointer-events-none absolute inset-0 bg-[#17150F] opacity-0" />
                  </div>
                </div>
              ))}
            </div>
            <div
              className="pointer-events-none absolute -bottom-8 left-1/2 h-8 w-[78%] -translate-x-1/2 rounded-full bg-[#3C2D14]/25 blur-xl"
              aria-hidden="true"
            />
          </div>

          {/* controls */}
          <div className="relative z-10 mt-10 flex items-center gap-4">
            <button
              type="button"
              onClick={() => goTo(active - 1)}
              disabled={active === 0}
              aria-label="Previous screen"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DFD1] bg-[#FFFDF8] text-[#17150F] transition-transform duration-300 ic-spring hover:-translate-y-0.5 active:scale-90 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-[12px] text-[#6E6556] tabular-nums">
              {active + 1} / {N}
            </span>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              disabled={active === N - 1}
              aria-label="Next screen"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DFD1] bg-[#FFFDF8] text-[#17150F] transition-transform duration-300 ic-spring hover:-translate-y-0.5 active:scale-90 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 text-[11px] text-[#A3998A]">Sample data</p>
        </div>

        {/* dotted progress, right edge */}
        <ol className="absolute right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center sm:right-6" aria-label="Screens">
          {slides.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show ${s.title}`}
                aria-current={i === active}
                className="group flex h-5 w-5 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
              >
                <span
                  className={`block rounded-full transition-[height,background-color] duration-300 ease-calm ${
                    i === active ? 'h-3.5 w-1.5 bg-[#FF6A00]' : 'h-1.5 w-1.5 bg-[#CFC4B0] group-hover:bg-[#A3998A]'
                  }`}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default CardGallery;
