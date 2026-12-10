'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Silkscreen } from 'next/font/google';
import { Pause, Play } from 'lucide-react';
import { Container } from './Container';
import { H, JUMP_V, W, freshState, render, step, type GameState } from './game/missedCallEngine';

const pixel = Silkscreen({ weight: ['400', '700'], subsets: ['latin'], display: 'swap', preload: false });

export function MissedCallGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<GameState>(freshState());
  const playingRef = useRef(false);
  const visibleRef = useRef(true);
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [message, setMessage] = useState('');

  const jump = useCallback(() => {
    const s = stateRef.current;
    s.lastInput = s.t;
    if (s.y === 0) s.vy = JUMP_V;
  }, []);

  const paint = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) render(ctx, stateRef.current);
  }, []);

  // initial setup, reduced-motion handling
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    playingRef.current = !mq.matches;
    setPlaying(!mq.matches);
    paint();
    const onChange = () => {
      setReduced(mq.matches);
      if (mq.matches) {
        playingRef.current = false;
        setPlaying(false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [paint]);

  // pause when off-screen
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => {
      visibleRef.current = e.isIntersecting;
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // game loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!playingRef.current || !visibleRef.current) return;
      const s = stateRef.current;
      const { hit, passed } = step(s, dt);
      if (hit) setMessage('Missed one. Shake it off and hop again.');
      if (hit || passed > 0) setScore(s.score);

      paint();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paint]);

  const toggle = () => {
    const next = !playingRef.current;
    playingRef.current = next;
    setPlaying(next);
    if (next) setMessage('');
    else paint();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === ' ' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!playingRef.current) {
        playingRef.current = true;
        setPlaying(true);
      }
      jump();
    }
  };

  const onPointer = () => {
    if (!playingRef.current) {
      playingRef.current = true;
      setPlaying(true);
    }
    jump();
  };

  return (
    <section aria-labelledby="game-title" className={`pb-20 lg:pb-28 ${pixel.className}`}>
      <Container>
        <div className="rounded-[28px] border border-stone-200 bg-ivory-paper p-5 sm:p-10">
          <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
            <h2 id="game-title" className="text-[26px] leading-[1.15] text-ink sm:text-[36px] lg:col-span-7">
              Don&apos;t miss the call.
            </h2>
            <p className="font-sans text-[14px] leading-relaxed text-stone-500 lg:col-span-5">
              Our little robot hops over missed calls. Back at work, IndiaCalling follows up on your leads.
            </p>
          </div>

          <div
            ref={wrapRef}
            tabIndex={0}
            role="group"
            aria-label="Missed call mini game. Press space or the up arrow to jump."
            onKeyDown={onKeyDown}
            className="relative mt-8 overflow-hidden rounded-2xl border-2 border-[#17150F] bg-[#EDE6D8] outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
          >
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              onPointerDown={onPointer}
              aria-hidden="true"
              className="block h-auto w-full cursor-pointer touch-manipulation select-none"
              style={{ imageRendering: 'pixelated', aspectRatio: `${W} / ${H}` }}
            />
            <div className="pointer-events-none absolute left-3 top-2 text-[11px] text-[#17150F] sm:left-4 sm:top-3 sm:text-[14px]">
              Calls answered {String(score).padStart(3, '0')}
            </div>
            {reduced && !playing && (
              <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[10px] text-[#6E6556] sm:text-[12px]">
                Animation is off. Press Play to start.
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={toggle}
              aria-pressed={playing}
              className="inline-flex h-11 items-center gap-2 rounded-[10px] border-2 border-[#17150F] bg-[#FFFDF8] px-4 text-[12px] text-[#17150F] transition-transform duration-200 ic-spring hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
            >
              {playing ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
              {playing ? 'Pause' : 'Play'}
            </button>
            <p className="text-[11px] text-[#6E6556]" role="status">
              {message || 'Space, Up arrow, click or tap to jump'}
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
