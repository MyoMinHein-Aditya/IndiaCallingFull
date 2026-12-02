'use client';

import React, { useId } from 'react';
import { clsx } from 'clsx';

/** Calm section heading used at the top of each studio panel. */
export function StudioSectionHeader({
  step,
  title,
  helper,
  aside,
}: {
  step: number;
  title: string;
  helper: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-5 mb-6 border-b border-[#E6DFD1]">
      <div className="min-w-0">
        <p className="text-xs text-[#A3998A] tabular-nums">Step {step}</p>
        <h2 className="font-display text-xl sm:text-[22px] leading-tight text-[#17150F] mt-0.5">{title}</h2>
        <p className="text-sm text-[#6E6556] mt-1.5 max-w-2xl leading-relaxed">{helper}</p>
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </div>
  );
}

/** Small group heading inside a section; separated by a hairline from the previous group. */
export function StudioGroup({
  title,
  helper,
  action,
  children,
  first = false,
}: {
  title: string;
  helper?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  first?: boolean;
}) {
  return (
    <section className={clsx('space-y-4', !first && 'pt-7 mt-7 border-t border-[#E6DFD1]')}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#17150F]">{title}</h3>
          {helper && <p className="text-xs text-[#6E6556] mt-0.5 leading-relaxed max-w-2xl">{helper}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** Accessible on/off switch row with a label and helper text. */
export function ToggleRow({
  label,
  helper,
  checked,
  onChange,
  trailing,
}: {
  label: string;
  helper?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  trailing?: React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <label htmlFor={id} className="text-sm font-medium text-[#17150F] cursor-pointer">
            {label}
          </label>
          {trailing}
        </div>
        {helper && (
          <p id={`${id}-help`} className="text-xs text-[#6E6556] mt-0.5 leading-relaxed">
            {helper}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={helper ? `${id}-help` : undefined}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-200 ease-calm mt-0.5',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2',
          checked ? 'bg-[#17150F] border-[#17150F]' : 'bg-[#EDE6D8] border-[#D6CCB9]'
        )}
      >
        <span className="sr-only">{label}</span>
        <span
          aria-hidden="true"
          className={clsx(
            'inline-block h-3.5 w-3.5 rounded-full bg-[#FFFDF8] shadow-sm transition-transform duration-200 ease-calm',
            checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
          )}
        />
      </button>
    </div>
  );
}

/** Segmented control (radio group) for two to four mutually exclusive options. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  size = 'md',
}: {
  label: string;
  value: T;
  onChange: (next: T) => void;
  options: Array<{ value: T; label: string }>;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex items-center gap-0.5 p-0.5 rounded-[10px] bg-[#F1ECE1] border border-[#E6DFD1]"
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={clsx(
              'rounded-lg font-medium transition-colors duration-200 ease-calm whitespace-nowrap',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
              selected
                ? 'bg-[#FFFDF8] text-[#17150F] shadow-[0_1px_2px_rgba(23,21,15,0.08)] border border-[#E6DFD1]'
                : 'text-[#6E6556] hover:text-[#17150F] border border-transparent'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** A pressable chip used for multi-select lists (languages, days). */
export function Chip({
  selected,
  onClick,
  children,
  ariaLabel,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={ariaLabel}
      onClick={onClick}
      className={clsx(
        'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors duration-200 ease-calm',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-1',
        selected
          ? 'bg-[#17150F] text-[#FFFDF8] border-[#17150F]'
          : 'bg-[#FFFDF8] text-[#6E6556] border-[#E6DFD1] hover:text-[#17150F] hover:border-[#D6CCB9]'
      )}
    >
      {children}
    </button>
  );
}

/** Labelled range slider with a live value readout. */
export function RangeField({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
  scale,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  scale?: [string, string, string?];
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label htmlFor={id} className="text-xs font-medium text-[#17150F]">
          {label}
        </label>
        <span className="text-xs font-medium text-[#17150F] tabular-nums">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#E65C00]"
      />
      {scale && (
        <div className="flex justify-between text-[11px] text-[#A3998A] mt-1">
          <span>{scale[0]}</span>
          {scale[2] && <span>{scale[2]}</span>}
          <span>{scale[1]}</span>
        </div>
      )}
    </div>
  );
}

/** Inline notice used for success / error / warning / info messages. */
export function Notice({
  tone,
  children,
  action,
}: {
  tone: 'success' | 'error' | 'warning' | 'info';
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const tones = {
    success: 'bg-[#EEF7EF] border-[#C7E8D0] text-[#0F7240]',
    error: 'bg-[#FDF1F0] border-[#F2C9C5] text-[#A61F1F]',
    warning: 'bg-[#FDF6EA] border-[#EFD9B4] text-[#8A5200]',
    info: 'bg-[#FAF7F0] border-[#E6DFD1] text-[#2F5E8C]',
  } as const;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={clsx(
        'px-4 py-3 rounded-xl border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 leading-relaxed',
        tones[tone]
      )}
    >
      <div className="min-w-0">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
