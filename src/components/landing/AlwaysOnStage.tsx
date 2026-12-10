'use client';

import React, { useState } from 'react';
import { CalendarCheck, Clock, FileText, IndianRupee, Languages, Lock, type LucideIcon } from 'lucide-react';
import { Container } from './Container';
import { SectionTitle } from './SectionTitle';
import { INDIAN_LANGUAGE_COUNT } from './content/siteFacts';
import { Mascot } from './mascot/Mascot';

/**
 * "Always on" stage: a friendly original mascot with six product facts around it.
 * The mascot is a real button; each press shows the next line in an aria-live bubble.
 * Animation classes live in globals.css and are disabled under prefers-reduced-motion.
 */

const LINES = [
  "Hi! Give me your list and I'll work through it.",
  'Namaste! Shall I follow up on that lead?',
  "I'll keep every call inside the calling window.",
  'Transcript saved. All tidy.',
  'Ready when you are. Say the word.',
];

type Chip = { icon: LucideIcon; text: string };

const CHIPS: Chip[] = [
  { icon: Languages, text: `${INDIAN_LANGUAGE_COUNT} Indian languages` },
  { icon: Clock, text: 'Inside your calling window' },
  { icon: FileText, text: 'Call history and transcripts' },
  { icon: IndianRupee, text: 'Billed per minute, in INR' },
  { icon: Lock, text: 'Your own private workspace' },
  { icon: CalendarCheck, text: 'Follow-ups on your leads' },
];

export function AlwaysOnStage() {
  const [i, setI] = useState(0);

  // Desktop geometry (viewBox 1000 x 520): chip centres at y 72, 260, 448
  const ys = [72, 260, 448];
  const paths = [
    ...ys.map((y, k) => `M292 ${y} C 360 ${y}, 380 ${[190, 260, 330][k]}, 412 ${[222, 260, 298][k]}`),
    ...ys.map((y, k) => `M708 ${y} C 640 ${y}, 620 ${[190, 260, 330][k]}, 588 ${[222, 260, 298][k]}`),
  ];
  // order chips left-top, right-top, left-mid, right-mid, ...
  const place = CHIPS.map((c, k) => ({ ...c, col: k % 2, row: Math.floor(k / 2) }));

  return (
    <section aria-labelledby="always-title" className="py-20 lg:py-28">
      <Container>
        <div
          className="relative overflow-hidden rounded-[28px] bg-dusk-deep px-5 py-14 sm:px-10 lg:py-16"
          style={{ backgroundImage: 'radial-gradient(620px 380px at 50% 62%, rgba(255,106,0,0.28), transparent 70%)' }}
        >
          <div className="relative max-w-xl">
            <SectionTitle id="always-title" className="text-ivory-paper">
              Meet your calling assistant.
            </SectionTitle>
            <p className="mt-4 text-[15px] leading-relaxed text-stone-300">Press it to hear what it has to say.</p>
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
                className="ic-mascot-btn rounded-[48px] p-2 outline-none transition-transform duration-300 ic-spring motion-safe:hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-[#FF8A3D] focus-visible:ring-offset-4 focus-visible:ring-offset-dusk-deep"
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
      </Container>
    </section>
  );
}
