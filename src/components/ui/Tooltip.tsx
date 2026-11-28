'use client';

import React, { useEffect, useId, useState } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  content: React.ReactNode;
  placement?: TooltipPlacement;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

const PLACEMENT_CLASSES: Record<TooltipPlacement, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

export function Tooltip({
  content,
  placement = 'top',
  disabled = false,
  children,
  className,
  contentClassName,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (disabled || !content) {
    return <>{children}</>;
  }

  return (
    <span
      className={twMerge('relative inline-flex items-center', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      aria-describedby={open ? tooltipId : undefined}
    >
      {children}
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className={twMerge(
            clsx(
              'absolute z-50 px-2.5 py-1.5 text-xs font-medium text-white bg-[#18181B] rounded-lg shadow-[0_6px_16px_rgba(24,24,27,0.22)] whitespace-nowrap pointer-events-none select-none',
              PLACEMENT_CLASSES[placement],
              contentClassName
            )
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}

export default Tooltip;
