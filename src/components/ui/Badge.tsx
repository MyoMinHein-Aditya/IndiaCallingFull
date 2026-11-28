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
  neutral: 'bg-[#F4F4F5] text-[#52525B] border-[#E4E4E7]',
  orange: 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]',
  success: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  error: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  warning: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  info: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[#71717A]',
  orange: 'bg-[#EA580C]',
  success: 'bg-[#16A34A]',
  error: 'bg-[#DC2626]',
  warning: 'bg-[#D97706]',
  info: 'bg-[#2563EB]',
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
          'inline-flex items-center font-medium rounded-lg border whitespace-nowrap leading-none',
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
