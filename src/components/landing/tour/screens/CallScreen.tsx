import React from 'react';
import { ScreenFrame } from './screenParts';

const BARS = [38, 66, 48, 88, 56, 80, 44, 72, 52, 84, 46, 68, 40, 76, 58, 90, 50, 64];

export function CallScreen() {
  return (
    <ScreenFrame title="Call with Rohan Mehta, 01:42">
      <div className="flex h-8 items-end justify-between" aria-hidden="true">
        {BARS.map((height, index) => (
          <span
            key={index}
            className="w-[3px] animate-ic-voice-bar rounded-full bg-logo-saffron"
            style={{ height: `${height}%`, animationDelay: `${index * 85}ms` }}
          />
        ))}
      </div>
      <ol className="mt-2 space-y-1.5 text-[12px] leading-snug sm:text-[13px]">
        <li className="max-w-[88%] rounded-xl bg-ivory-deep px-3 py-1.5">
          Namaste, I&apos;m an AI assistant from Sunrise Academy.
        </li>
        <li className="ml-auto max-w-[78%] rounded-xl border border-stone-200 px-3 py-1.5">
          Haan, weekend batch batayiye.
        </li>
        <li className="max-w-[88%] rounded-xl bg-ivory-deep px-3 py-1.5">
          Saturday 10 AM has seats. Shall I book a visit?
        </li>
      </ol>
    </ScreenFrame>
  );
}
