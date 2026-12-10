import React from 'react';
import { clsx } from 'clsx';

/** Wide section heading of the public pages. */
export function SectionTitle({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  return (
    <h2
      id={id}
      className={clsx(
        'font-poster text-[30px] font-semibold leading-[1.08] tracking-tight [font-stretch:125%] sm:text-[42px] lg:text-[48px]',
        className
      )}
    >
      {children}
    </h2>
  );
}
