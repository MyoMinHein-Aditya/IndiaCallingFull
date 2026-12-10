import React from 'react';

/** Building blocks of the sample product screens. All content in them is made-up sample data. */

export function ScreenFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3 sm:mt-5 sm:p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-semibold text-ink">{title}</p>
        <p className="shrink-0 text-[11px] text-stone-500">Sample data</p>
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

export function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-stone-200 py-1 text-[12px] last:border-0 sm:py-1.5 sm:text-[13px]">
      <dt className="text-stone-500">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  );
}
