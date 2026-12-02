'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Silkscreen } from 'next/font/google';
import { Pause, Play } from 'lucide-react';

const pixel = Silkscreen({ weight: ['400', '700'], subsets: ['latin'], display: 'swap', preload: false });

/* ---------------------------------------------------------------------------
   Tiny original pixel game. Logical canvas 240 x 80, scaled up with
   image-rendering: pixelated. A mini-robot hops over "missed call" phones.
--------------------------------------------------------------------------- */

const W = 240;
const H = 80;
const GROUND = 66;
const SPEED = 60;
const GRAVITY = 600;
const JUMP_V = 190;
const PX = 28; // player x
const PW = 11;
const PH = 12;
const OW = 7;
const OH = 8;

const PALETTE: Record<string, string> = {
  w: '#FFFDF8',
  k: '#17150F',
  o: '#FF6A00',
  g: '#D6CCB9',
  r: '#C62828',
};

const ROBOT_TOP = [
  '.....o.....',
  '.....k.....',
  '.wwwwwwwww.',
  '.wkkkkkkkw.',
  '.wkokkkokw.',
  '.wkkoookkw.',
  '.wwwwwwwww.',
  '..wwwwwww..',
  '..wwwowww..',
  '..wwwwwww..',
];
const ROBOT_LEGS_A = ['..ww...ww..', '..kk...kk..'];
const ROBOT_LEGS_B = ['...ww.ww...', '...kk.kk...'];
const ROBOT_JUMP = ['..ww...ww..', '..kk...kk..'];

const PHONE = [
  '.kkkkk.',
  'kwwwwwk',
  'kwrwrwk',
  'kwwrwwk',
  'kwrwrwk',
  'kwwwwwk',
  'kkkkkkk',
  '.kkokk.',
];

function drawSprite(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number) {
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < rows[j].length; i++) {
      const c = rows[j][i];
      if (c === '.') continue;
      ctx.fillStyle = PALETTE[c] ?? '#000';
      ctx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1);
    }
  }
}

interface GameState {
  y: number; // height above ground
  vy: number;
  obstacles: number[]; // x positions
  nextSpawn: number;
  score: number;
  t: number;
  flash: number;
  lastInput: number;
}

function freshState(): GameState {
  return { y: 0, vy: 0, obstacles: [150], nextSpawn: 260, score: 0, t: 0, flash: 0, lastInput: -99 };
}

function render(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#EDE6D8';
  ctx.fillRect(0, 0, W, H);
  // far hills
  ctx.fillStyle = '#E3D8C5';
  for (let x = 0; x < W; x += 2) {
    const h = 6 + Math.round(4 * Math.sin((x + s.t * 8) / 18));
    ctx.fillRect(x, GROUND - h - 8, 2, h);
  }
  // sun
  ctx.fillStyle = '#FF6A00';
  ctx.fillRect(196, 14, 8, 8);
  ctx.fillRect(194, 16, 12, 4);
  ctx.fillRect(198, 12, 4, 12);
  // ground
  ctx.fillStyle = '#17150F';
  ctx.fillRect(0, GROUND, W, 1);
  ctx.fillStyle = '#A3998A';
  const off = Math.floor(s.t * SPEED) % 16;
  for (let x = -off; x < W; x += 16) ctx.fillRect(x + 4, GROUND + 4, 5, 1);
  for (let x = -off; x < W; x += 16) ctx.fillRect(x + 11, GROUND + 9, 2, 1);
  // obstacles
  for (const ox of s.obstacles) drawSprite(ctx, PHONE, ox, GROUND - OH);
  // player
  const py = GROUND - PH - s.y;
  drawSprite(ctx, ROBOT_TOP, PX, py);
  const legs = s.y > 0 ? ROBOT_JUMP : Math.floor(s.t * 8) % 2 === 0 ? ROBOT_LEGS_A : ROBOT_LEGS_B;
  drawSprite(ctx, legs, PX, py + ROBOT_TOP.length);
  if (s.flash > 0) {
    ctx.fillStyle = 'rgba(198,40,40,0.18)';
    ctx.fillRect(0, 0, W, H);
  }
}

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
      s.t += dt;
      if (s.flash > 0) s.flash -= dt;

      // autopilot: takes over when nobody has pressed anything for a few seconds
      if (s.t - s.lastInput > 4 && s.y === 0) {
        const next = s.obstacles.find((x) => x + OW > PX);
        if (next !== undefined && next - (PX + PW) <= 14 && next - (PX + PW) > -2) s.vy = JUMP_V;
      }

      if (s.y > 0 || s.vy > 0) {
        s.vy -= GRAVITY * dt;
        s.y = Math.max(0, s.y + s.vy * dt);
        if (s.y === 0) s.vy = 0;
      }

      for (let i = 0; i < s.obstacles.length; i++) s.obstacles[i] -= SPEED * dt;
      s.nextSpawn -= SPEED * dt;
      if (s.nextSpawn <= 0) {
        s.obstacles.push(W + 4);
        s.nextSpawn = 100 + Math.random() * 70;
      }

      for (const ox of s.obstacles) {
        // collision
        if (ox < PX + PW - 2 && ox + OW > PX + 2 && s.y < OH - 1) {
          s.obstacles = s.obstacles.filter((o) => o !== ox);
          s.score = 0;
          s.flash = 0.35;
          setScore(0);
          setMessage('Missed one. Shake it off and hop again.');
          break;
        }
      }
      const passed = s.obstacles.filter((o) => o + OW < PX).length;
      s.obstacles = s.obstacles.filter((o) => o + OW >= PX);
      if (passed > 0) {
        s.score += passed;
        setScore(s.score);
      }

      render(canvasRef.current!.getContext('2d')!, s);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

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
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <div className="rounded-[28px] border border-[#E6DFD1] bg-[#FFFDF8] p-5 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="text-[12px] text-[#6E6556]">Tiny game break</p>
              <h2 id="game-title" className="mt-3 text-[26px] leading-[1.15] text-[#17150F] sm:text-[36px]">
                Don&apos;t miss the call.
              </h2>
            </div>
            <p
              className="text-[14px] leading-relaxed text-[#6E6556] lg:col-span-5"
              style={{ fontFamily: 'var(--font-inter), Inter, sans-serif' }}
            >
              Our little robot hops over missed calls so you do not have to. IndiaCalling answers and follows up
              for real, any time your calling window is open.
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
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border-2 border-[#17150F] bg-[#FFFDF8] px-4 text-[12px] text-[#17150F] transition-transform duration-200 ic-spring hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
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
      </div>
    </section>
  );
}

export default MissedCallGame;
