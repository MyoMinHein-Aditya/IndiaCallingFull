import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type BadgeVariant = 'neutral' | 'orange' | 'success' | 'error' | 'warning' | 'info';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[#F5F1E8] text-[#544C40] border-[#E6DFD1]',
  orange: 'bg-[#FFF4E8] text-[#C24D00] border-[#FCD9B6]',
  success: 'bg-[#EEF7EF] text-[#0F7240] border-[#C7E8D0]',
  error: 'bg-[#FDF1EF] text-[#A61F1F] border-[#F3C9C2]',
  warning: 'bg-[#FFF7E6] text-[#8F5300] border-[#F2D9A6]',
  info: 'bg-[#EEF3F8] text-[#2F5E8C] border-[#C9D8E8]',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[#6E6556]',
  orange: 'bg-[#E65C00]',
  success: 'bg-[#138A4B]',
  error: 'bg-[#C62828]',
  warning: 'bg-[#B26A00]',
  info: 'bg-[#2F5E8C]',
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-[11px] gap-1',
  md: 'px-2.5 py-1 text-xs gap-1.5',
};

export function Badge({
  variant = 'neutral',
  size = 'sm',
  dot = false,
  icon,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={twMerge(
        clsx(
          'inline-flex items-center font-medium rounded-full border whitespace-nowrap leading-none',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )
      )}
      {...props}
    >
      {dot && (
        <span
          className={clsx('w-1.5 h-1.5 rounded-full shrink-0', DOT_CLASSES[variant])}
          aria-hidden="true"
        />
      )}
      {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

export default Badge;
