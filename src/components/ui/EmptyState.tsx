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
          'flex flex-col items-center justify-center text-center bg-white border border-[#E4E4E7] rounded-2xl',
          compact ? 'px-5 py-8' : 'px-6 py-12',
          className
        )
      )}
    >
      <div className="w-11 h-11 rounded-xl bg-[#F4F4F5] border border-[#E4E4E7] text-[#71717A] flex items-center justify-center mb-3.5">
        {icon || <Inbox className="w-5 h-5" aria-hidden="true" />}
      </div>
      <h3 className="text-sm font-semibold text-[#18181B]">{title}</h3>
      {description && (
        <p className="mt-1 text-xs sm:text-sm text-[#71717A] max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export default EmptyState;
