'use client';

import React, { useState } from 'react';
import { CalendarCheck, Clock, FileText, IndianRupee, Languages, Lock, type LucideIcon } from 'lucide-react';

/**
 * "Always on" stage: a friendly original mascot with six product facts around it.
 * The mascot is a real button; each press shows the next line in an aria-live bubble.
 * Animation classes come from LandingStyles and are disabled under prefers-reduced-motion.
 */

const LINES = [
  "Hi! I'm here whenever a lead replies.",
  'Namaste! Shall I follow up on that lead?',
  "I'll keep every call inside the calling window.",
  'Transcript saved. Recording saved. All tidy.',
  'Ready when you are. Say the word.',
];

type Chip = { icon: LucideIcon; text: string };

function Mascot() {
  return (
    <svg viewBox="0 0 240 300" className="h-auto w-[210px] sm:w-[240px] overflow-visible" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ms-white" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E6DFD1" />
        </linearGradient>
        <filter id="ms-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse cx="120" cy="292" rx="52" ry="6" fill="#000" opacity="0.35" />
      <g className="ic-mascot-float">
        {/* antenna */}
        <line x1="120" y1="30" x2="120" y2="54" stroke="#CFC4B0" strokeWidth="4" strokeLinecap="round" />
        <circle className="ic-orb-glow" cx="120" cy="22" r="9" fill="#FF6A00" />
        <circle cx="120" cy="22" r="9" fill="#FF6A00" filter="url(#ms-glow)" />
        <circle cx="117" cy="19" r="2.5" fill="#FFD2A8" />

        {/* body */}
        <rect x="72" y="158" width="96" height="104" rx="40" fill="url(#ms-white)" stroke="#CFC4B0" />
        <circle cx="120" cy="208" r="9" fill="#1B1814" />
        <circle cx="120" cy="208" r="4" fill="#FF6A00" filter="url(#ms-glow)" />

        {/* left arm and laptop */}
        <path d="M80 190 Q56 196 52 224" stroke="#CFC4B0" strokeWidth="21" strokeLinecap="round" fill="none" />
        <path d="M80 190 Q56 196 52 224" stroke="#F4EFE5" strokeWidth="18" strokeLinecap="round" fill="none" />
        <rect x="22" y="206" width="44" height="28" rx="5" fill="#2A2621" />
        <rect x="27" y="211" width="34" height="18" rx="3" fill="#14120F" />
        <g fill="#FF8A3D">
          <rect x="33" y="220" width="3" height="5" rx="1.5" />
          <rect x="39" y="216" width="3" height="9" rx="1.5" />
          <rect x="45" y="218" width="3" height="7" rx="1.5" />
          <rect x="51" y="221" width="3" height="4" rx="1.5" />
        </g>
        <rect x="16" y="234" width="56" height="6" rx="3" fill="#3A342C" />

        {/* raised arm, pointing up */}
        <g className="ic-arm-up">
          <path d="M162 190 Q206 190 222 158" stroke="#CFC4B0" strokeWidth="21" strokeLinecap="round" fill="none" />
          <path d="M162 190 Q206 190 222 158" stroke="#F4EFE5" strokeWidth="18" strokeLinecap="round" fill="none" />
          <rect x="218" y="126" width="8" height="34" rx="4" fill="#F4EFE5" stroke="#CFC4B0" />
          <circle cx="222" cy="160" r="11" fill="#F4EFE5" stroke="#CFC4B0" />
        </g>

        {/* headphones: band, cups, mic */}
        <path d="M46 108 C40 28 200 28 194 108" stroke="#2A2621" strokeWidth="7" fill="none" strokeLinecap="round" />
        {/* head */}
        <rect x="44" y="52" width="152" height="112" rx="46" fill="url(#ms-white)" stroke="#CFC4B0" />
        <ellipse cx="82" cy="68" rx="22" ry="7" fill="#fff" opacity="0.75" transform="rotate(-18 82 68)" />
        <rect x="26" y="92" width="26" height="48" rx="13" fill="#2A2621" />
        <rect x="188" y="92" width="26" height="48" rx="13" fill="#2A2621" />
        <circle cx="39" cy="116" r="5" fill="#FF6A00" />
        <circle cx="201" cy="116" r="5" fill="#FF6A00" />
        <path d="M38 138 C38 176 66 176 90 170" stroke="#2A2621" strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="93" cy="170" r="6" fill="#2A2621" />

        {/* visor face */}
        <rect x="62" y="72" width="116" height="76" rx="32" fill="#1B1814" />
        <path d="M78 82 Q120 74 162 82" stroke="#fff" strokeOpacity="0.08" strokeWidth="5" strokeLinecap="round" fill="none" />
        <g className="ic-eyes" filter="url(#ms-glow)" stroke="#FF8A3D" strokeWidth="6" strokeLinecap="round" fill="none">
          <path d="M86 108 q10 -14 20 0" />
          <path d="M134 108 q10 -14 20 0" />
        </g>
        <path d="M104 124 Q120 140 136 124" stroke="#FF8A3D" strokeWidth="6" strokeLinecap="round" fill="none" filter="url(#ms-glow)" />
        <circle cx="76" cy="126" r="5" fill="#FF6A00" opacity="0.35" />
        <circle cx="164" cy="126" r="5" fill="#FF6A00" opacity="0.35" />
      </g>
    </svg>
  );
}

export function AlwaysOnStage({ indicCount }: { indicCount: number }) {
  const [i, setI] = useState(0);

  const chips: Chip[] = [
    { icon: Languages, text: `${indicCount} Indian languages to choose from` },
    { icon: Clock, text: 'Calls only go out inside your calling window' },
    { icon: FileText, text: 'A transcript and recording for every call' },
    { icon: IndianRupee, text: 'Billed per started minute, in rupees' },
    { icon: Lock, text: 'Your data stays in your own workspace' },
    { icon: CalendarCheck, text: 'Follow-ups and appointments land on the lead' },
  ];

  // Desktop geometry (viewBox 1000 x 520): chip centres at y 72, 260, 448
  const ys = [72, 260, 448];
  const paths = [
    ...ys.map((y, k) => `M292 ${y} C 360 ${y}, 380 ${[190, 260, 330][k]}, 412 ${[222, 260, 298][k]}`),
    ...ys.map((y, k) => `M708 ${y} C 640 ${y}, 620 ${[190, 260, 330][k]}, 588 ${[222, 260, 298][k]}`),
  ];
  const slot = (k: number) => {
    const col = k % 2; // 0 left, 1 right
    const row = Math.floor(k / 2);
    return { col, row };
  };
  // order chips left-top, right-top, left-mid, right-mid, ...
  const place = chips.map((c, k) => ({ ...c, ...slot(k) }));

  return (
    <section aria-labelledby="always-title" className="pb-20 lg:pb-28">
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <div
          className="relative overflow-hidden rounded-[28px] border border-[#2A2621] px-5 py-14 sm:px-10 lg:py-16"
          style={{
            backgroundColor: '#14120F',
            backgroundImage:
              'radial-gradient(620px 380px at 50% 62%, rgba(255,106,0,0.30), transparent 70%), radial-gradient(900px 300px at 50% 0%, rgba(255,253,248,0.05), transparent 70%)',
          }}
        >
          <div className="relative mx-auto max-w-2xl text-center">
            <p className="text-[13px] text-[#CFC4B0]">Always on</p>
            <h2 id="always-title" className="mt-3 font-display text-[34px] leading-[1.08] text-[#FFFDF8] sm:text-[46px]">
              Ready the moment a lead replies.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#CFC4B0]">
              Your agent is warmed up, polite and keeping to the rules while it works. Say hello to our little
              assistant.
            </p>
          </div>

          <div className="relative mx-auto mt-10 max-w-[1000px] lg:mt-6 lg:h-[520px]">
            {/* dotted connectors, desktop only */}
            <svg
              viewBox="0 0 1000 520"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
              aria-hidden="true"
              focusable="false"
            >
              {paths.map((d, k) => (
                <path
                  key={k}
                  d={d}
                  className="ic-flow"
                  fill="none"
                  stroke="#FF8A3D"
                  strokeOpacity="0.75"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>

            {/* mascot */}
            <div className="relative z-10 mx-auto mt-16 flex w-fit flex-col items-center lg:absolute lg:left-1/2 lg:top-1/2 lg:mt-0 lg:-translate-x-1/2 lg:-translate-y-1/2">
              <div
                role="status"
                aria-live="polite"
                className="absolute -top-14 left-1/2 w-[250px] -translate-x-1/2 text-center lg:-top-12"
              >
                <span
                  key={i}
                  className="ic-bubble relative inline-block rounded-2xl bg-[#FFFDF8] px-4 py-2 text-[13px] leading-snug text-[#17150F] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]"
                >
                  {LINES[i]}
                  <span
                    className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#FFFDF8]"
                    aria-hidden="true"
                  />
                </span>
              </div>
              <button
                type="button"
                onClick={() => setI((v) => (v + 1) % LINES.length)}
                aria-label="IndiaCalling assistant. Press to hear another message."
                className="ic-mascot-btn rounded-[48px] p-2 outline-none transition-transform duration-300 ic-spring motion-safe:hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-[#FF8A3D] focus-visible:ring-offset-4 focus-visible:ring-offset-[#14120F]"
              >
                <Mascot />
              </button>
            </div>

            {/* chips */}
            <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:mt-0 lg:block">
              {place.map((c, k) => {
                const Icon = c.icon;
                const side = c.col === 0 ? 'lg:left-0' : 'lg:right-0';
                const top = ['lg:top-[40px]', 'lg:top-[228px]', 'lg:top-[416px]'][c.row];
                return (
                  <li
                    key={c.text}
                    className={`ic-chip flex items-center gap-3 rounded-[20px] border border-[#FFFDF8]/15 bg-[#FFFDF8]/[0.06] px-4 py-3.5 text-[13.5px] leading-snug text-[#F5F1E8] backdrop-blur-sm lg:absolute lg:w-[29%] ${side} ${top}`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF6A00]/15 text-[#FF8A3D]">
                      <Icon className="h-[18px] w-[18px]" aria-hidden={true} />
                    </span>
                    {c.text}
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="relative mt-8 text-center text-[11px] text-[#A3998A]">
            Illustration. The assistant is a cartoon, and its messages are friendly examples.
          </p>
        </div>
      </div>
    </section>
  );
}

export default AlwaysOnStage;
