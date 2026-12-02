import React from 'react';
import { Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger';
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
  // Primary action: the logo's black, quiet and architectural
  primary:
    'bg-[#0C0D11] text-[#FFFDF8] hover:bg-[#26231E] border border-transparent shadow-[0_1px_2px_rgba(23,21,15,0.10)]',
  // Saffron accent: reserve for the single most important action on a surface
  accent:
    'bg-[#E65C00] text-white hover:bg-[#C24D00] border border-transparent shadow-[0_1px_2px_rgba(23,21,15,0.10)]',
  secondary:
    'bg-[#EDE6D8] text-[#17150F] hover:bg-[#E3DACA] border border-transparent',
  outline:
    'bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] hover:bg-[#F5F1E8] hover:border-[#D6CCB9]',
  ghost:
    'bg-transparent text-[#6E6556] border border-transparent hover:text-[#17150F] hover:bg-[#EDE6D8]/60',
  danger:
    'bg-[#C62828] text-white hover:bg-[#A61F1F] border border-transparent shadow-[0_1px_2px_rgba(23,21,15,0.10)]',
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
            'inline-flex items-center justify-center font-medium rounded-[10px] transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-calm select-none whitespace-nowrap',
            'motion-safe:active:scale-[0.985]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2',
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
