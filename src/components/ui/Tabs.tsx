'use client';

import React, { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface TabItem {
  id: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  count?: number;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  ariaLabel?: string;
  variant?: 'underline' | 'pills';
  className?: string;
  listClassName?: string;
}

export function Tabs({
  items,
  value,
  defaultValue,
  onChange,
  ariaLabel = 'Tabs',
  variant = 'underline',
  className,
  listClassName,
}: TabsProps) {
  const [internalValue, setInternalValue] = useState<string>(
    defaultValue ?? items.find((item) => !item.disabled)?.id ?? items[0]?.id ?? ''
  );
  const activeId = value !== undefined ? value : internalValue;
  const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const selectTab = (id: string) => {
    if (value === undefined) {
      setInternalValue(id);
    }
    onChange?.(id);
  };

  useEffect(() => {
    const activeEl = tabRefs.current.get(activeId);
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeId]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    const enabledIndices = items
      .map((item, idx) => (item.disabled ? -1 : idx))
      .filter((idx) => idx !== -1);

    if (enabledIndices.length === 0) return;

    const pos = enabledIndices.indexOf(currentIndex);
    let nextIndex: number | undefined;

    if (e.key === 'ArrowRight') {
      nextIndex = enabledIndices[(pos + 1) % enabledIndices.length];
    } else if (e.key === 'ArrowLeft') {
      nextIndex = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
    } else if (e.key === 'Home') {
      nextIndex = enabledIndices[0];
    } else if (e.key === 'End') {
      nextIndex = enabledIndices[enabledIndices.length - 1];
    }

    if (nextIndex !== undefined) {
      e.preventDefault();
      const target = items[nextIndex];
      if (target) {
        selectTab(target.id);
        tabRefs.current.get(target.id)?.focus();
      }
    }
  };

  return (
    <div className={twMerge('w-full', className)}>
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={twMerge(
          clsx(
            'flex items-center flex-nowrap overflow-x-auto no-scrollbar',
            variant === 'underline'
              ? 'gap-1 border-b border-[#E6DFD1]'
              : 'gap-1.5 p-1 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] w-fit max-w-full',
            listClassName
          )
        )}
      >
        {items.map((item, idx) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              ref={(el) => {
                if (el) tabRefs.current.set(item.id, el);
                else tabRefs.current.delete(item.id);
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              disabled={item.disabled}
              onClick={() => !item.disabled && selectTab(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={clsx(
                'relative shrink-0 whitespace-nowrap inline-flex items-center gap-2 font-medium text-xs sm:text-sm transition-colors duration-150 select-none',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-inset',
                'disabled:opacity-45 disabled:pointer-events-none',
                variant === 'underline'
                  ? clsx(
                      'px-3.5 py-2.5 rounded-t-lg',
                      isActive
                        ? 'text-[#17150F] after:content-[""] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#E65C00]'
                        : 'text-[#6E6556] hover:text-[#17150F]'
                    )
                  : clsx(
                      'px-3 py-1.5 rounded-lg',
                      isActive
                        ? 'bg-[#FFFDF8] text-[#17150F] shadow-[0_1px_2px_rgba(23,21,15,0.06)]'
                        : 'text-[#6E6556] hover:text-[#17150F]'
                    )
              )}
            >
              {item.icon && (
                <span
                  className={clsx(
                    'shrink-0 inline-flex items-center',
                    isActive ? 'text-[#E65C00]' : 'text-[#6E6556]'
                  )}
                >
                  {item.icon}
                </span>
              )}
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={clsx(
                    'px-1.5 py-0.5 text-[11px] font-mono rounded-md leading-none',
                    isActive
                      ? 'bg-[#FFF4E8] text-[#C24D00]'
                      : 'bg-[#E6DFD1]/70 text-[#6E6556]'
                  )}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default Tabs;
