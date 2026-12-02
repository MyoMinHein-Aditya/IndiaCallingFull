import React from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';

/**
 * Anchor styled like <Button>. The shared Button renders a <button>, which must not
 * wrap a link, so marketing CTAs use this instead. Classes mirror src/components/ui/Button.
 */
type Variant = 'primary' | 'outline' | 'ghost';
type Size = 'md' | 'lg';

const VARIANT: Record<Variant, string> = {
  primary:
    'bg-[#0C0D11] text-[#FFFDF8] hover:bg-[#26231E] border border-transparent shadow-[0_1px_2px_rgba(23,21,15,0.10)]',
  outline:
    'bg-[#FFFDF8]/80 text-[#17150F] border border-[#E6DFD1] hover:bg-[#FFFDF8] hover:border-[#D6CCB9]',
  ghost: 'bg-transparent text-[#17150F] border border-transparent hover:bg-[#EDE6D8]/70',
};

const SIZE: Record<Size, string> = {
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-[15px] gap-2.5',
};

export interface LinkButtonProps {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
}

export function LinkButton({
  href,
  variant = 'primary',
  size = 'md',
  className,
  children,
  onClick,
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={clsx(
        'inline-flex items-center justify-center font-medium rounded-[10px] whitespace-nowrap select-none',
        'transition-[color,background-color,border-color,box-shadow,transform] duration-300 ic-spring motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.95]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8]',
        VARIANT[variant],
        SIZE[size],
        className
      )}
    >
      {children}
    </Link>
  );
}

export default LinkButton;
