import React from 'react';
import { Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#EA580C] text-white hover:bg-[#C2410C] border border-transparent shadow-[0_1px_2px_rgba(24,24,27,0.08)]',
  secondary:
    'bg-[#18181B] text-white hover:bg-[#27272A] border border-transparent shadow-[0_1px_2px_rgba(24,24,27,0.08)]',
  outline:
    'bg-white text-[#18181B] border border-[#E4E4E7] hover:bg-[#F4F4F5] hover:border-[#D4D4D8] shadow-[0_1px_2px_rgba(24,24,27,0.03)]',
  ghost:
    'bg-transparent text-[#71717A] border border-transparent hover:text-[#18181B] hover:bg-[#F4F4F5]',
  danger:
    'bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-transparent shadow-[0_1px_2px_rgba(24,24,27,0.08)]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled,
      type = 'button',
      className,
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || loading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={twMerge(
          clsx(
            'inline-flex items-center justify-center font-medium rounded-[10px] transition-colors duration-150 select-none whitespace-nowrap',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] focus-visible:ring-offset-2',
            'disabled:opacity-50 disabled:pointer-events-none',
            VARIANT_CLASSES[variant],
            SIZE_CLASSES[size],
            fullWidth && 'w-full',
            className
          )
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0 inline-flex items-center">{leftIcon}</span>
        )}
        {children}
        {!loading && rightIcon && (
          <span className="shrink-0 inline-flex items-center">{rightIcon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
