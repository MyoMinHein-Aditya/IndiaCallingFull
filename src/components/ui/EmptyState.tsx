import React from 'react';
import { Inbox } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={twMerge(
        clsx(
          'flex flex-col items-center justify-center text-center bg-[#FFFDF8] border border-dashed border-[#D6CCB9] rounded-2xl',
          compact ? 'px-5 py-8' : 'px-6 py-12',
          className
        )
      )}
    >
      <div className="w-11 h-11 rounded-full bg-[#F5F1E8] border border-[#E6DFD1] text-[#6E6556] flex items-center justify-center mb-3.5">
        {icon || <Inbox className="w-5 h-5" aria-hidden="true" />}
      </div>
      <h3 className="font-display text-lg text-[#17150F]">{title}</h3>
      {description && (
        <p className="mt-1 text-xs sm:text-sm text-[#6E6556] max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export default EmptyState;
