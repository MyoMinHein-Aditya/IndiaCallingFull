'use client';

import React, { useId, useState } from 'react';

/**
 * Interactive island for the compliance section.
 * Windows mirror the server rules:
 *  - telecomCompliance.validateDispatchSchedule: every dispatch held to 09:00 to 21:00 IST
 *  - complianceService.validateCategoryTimeWindow: per-category windows, holiday and Sunday rules
 *  - complianceService.checkCallingEligibility: consent and DLT checks for promotional calls
 */
type Category = {
  id: string;
  label: string;
  start: number; // hour, IST
  end: number;
  rules: string[];
};

const PLATFORM = { start: 9, end: 21 };

const CATEGORIES: Category[] = [
  {
    id: 'promotional',
    label: 'Promotional',
    start: 10,
    end: 19,
    rules: [
      'Needs recorded consent for the number',
      'Needs DLT registration on the workspace',
      'Blocked on Sundays unless the workspace allows them',
      'Blocked on Republic Day, Independence Day and Gandhi Jayanti',
    ],
  },
  {
    id: 'service-explicit',
    label: 'Service, explicit consent',
    start: 9,
    end: 20,
    rules: ['Blocked on the three national holidays', 'Suppression list always applies'],
  },
  {
    id: 'service-implicit',
    label: 'Service, implicit consent',
    start: 8,
    end: 21,
    rules: ['Blocked on the three national holidays', 'Suppression list always applies'],
  },
  {
    id: 'transactional',
    label: 'Transactional',
    start: 0,
    end: 24,
    rules: ['Not restricted by the holiday rule', 'Suppression list always applies'],
  },
];

function hh(h: number) {
  return `${String(h).padStart(2, '0')}:00`;
}

export function CallingWindowExplorer() {
  const [activeId, setActiveId] = useState(CATEGORIES[0].id);
  const groupId = useId();
  const active = CATEGORIES.find((c) => c.id === activeId) ?? CATEGORIES[0];
  const effStart = Math.max(active.start, PLATFORM.start);
  const effEnd = Math.min(active.end, PLATFORM.end);
  const pct = (h: number) => `${(h / 24) * 100}%`;

  return (
    <div className="rounded-[22px] border border-[#E6DFD1] bg-[#FFFDF8] p-5 sm:p-7">
      <p id={`${groupId}-label`} className="text-[13px] font-medium text-[#17150F]">
        Choose a calling category
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${groupId}-label`}
        className="mt-3 flex flex-wrap gap-2"
        onKeyDown={(e) => {
          if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
          e.preventDefault();
          const idx = CATEGORIES.findIndex((c) => c.id === activeId);
          const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
          const next = CATEGORIES[(idx + step + CATEGORIES.length) % CATEGORIES.length];
          setActiveId(next.id);
          (e.currentTarget.querySelector(`[data-id="${next.id}"]`) as HTMLElement | null)?.focus();
        }}
      >
        {CATEGORIES.map((c) => {
          const on = c.id === activeId;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-id={c.id}
              onClick={() => setActiveId(c.id)}
              className={`h-9 rounded-full border px-3.5 text-[13px] transition-colors duration-200 ease-calm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 ${
                on
                  ? 'border-[#0C0D11] bg-[#0C0D11] text-[#FFFDF8]'
                  : 'border-[#E6DFD1] bg-[#FAF7F0] text-[#544C40] hover:border-[#D6CCB9] hover:text-[#17150F]'
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      <div className="mt-7">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <p className="text-[12px] text-[#6E6556]">Calls can be placed</p>
          <p className="font-display text-2xl sm:text-3xl text-[#17150F] tabular-nums" aria-live="polite">
            {hh(effStart)} to {hh(effEnd)} IST
          </p>
        </div>

        <div className="relative mt-4 h-10" aria-hidden="true">
          <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#E6DFD1]" />
          {/* category window */}
          <div
            className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-[#EDE6D8] transition-[left,width] duration-300 ease-calm"
            style={{ left: pct(active.start), width: pct(active.end - active.start) }}
          />
          {/* effective window */}
          <div
            className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full bg-[#17150F] transition-[left,width] duration-300 ease-calm"
            style={{ left: pct(effStart), width: pct(effEnd - effStart) }}
          />
          <div
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FFFDF8] bg-[#FF6A00] transition-[left] duration-300 ease-calm"
            style={{ left: pct(effStart) }}
          />
        </div>
        <div className="relative mt-1 h-4 text-[11px] text-[#A3998A] tabular-nums" aria-hidden="true">
          {[0, 6, 12, 18, 24].map((h) => (
            <span
              key={h}
              className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
              style={{ left: pct(h) }}
            >
              {hh(h)}
            </span>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-[#6E6556]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full bg-[#EDE6D8]" aria-hidden="true" />
            Category window {hh(active.start)} to {hh(active.end)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full bg-[#17150F]" aria-hidden="true" />
            Inside the platform window of 09:00 to 21:00
          </span>
        </div>
      </div>

      <ul className="mt-6 space-y-2 border-t border-[#E6DFD1] pt-5 text-[13px] text-[#3E3830]">
        {active.rules.map((r) => (
          <li key={r} className="flex gap-2.5">
            <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[#E65C00]" aria-hidden="true" />
            {r}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default CallingWindowExplorer;
