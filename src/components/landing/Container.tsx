import React from 'react';
import { clsx } from 'clsx';

/** Page-width column shared by the public sections. */
export function Container({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={clsx('mx-auto w-full max-w-[1240px] px-5 sm:px-8', className)}>{children}</div>;
}
