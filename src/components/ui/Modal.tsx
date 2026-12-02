'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  ariaLabel?: string;
  size?: ModalSize;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  showCloseButton?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-6xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  ariaLabel,
  size = 'md',
  closeOnBackdropClick = true,
  closeOnEscape = true,
  showCloseButton = true,
  footer,
  children,
  className,
  contentClassName,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // Sync controlled `open` prop with native top-layer <dialog>
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native `closedby` attribute support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open || !closeOnBackdropClick) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [open, closeOnBackdropClick]);

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (!closeOnEscape) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    onClose();
  };

  const handleNativeClose = () => {
    if (open) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({
        closedby: closeOnBackdropClick ? 'any' : 'closerequest',
      } as Record<string, string>)}
      aria-labelledby={title ? titleId : undefined}
      aria-label={!title ? ariaLabel : undefined}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      onClose={handleNativeClose}
      className={twMerge(
        clsx(
          'm-auto w-[calc(100vw-2rem)] p-0 rounded-2xl bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] shadow-[0_20px_50px_-12px_rgba(23,21,15,0.22)]',
          'overflow-hidden',
          SIZE_CLASSES[size],
          className
        )
      )}
    >
      {open && (
        <div className="flex flex-col max-h-[calc(100dvh-2rem)]">
          {(title || showCloseButton) && (
            <div className="px-5 py-4 border-b border-[#E6DFD1] flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                {title && (
                  <h1
                    id={titleId}
                    className="text-base sm:text-lg font-semibold text-[#17150F] tracking-tight leading-snug"
                  >
                    {title}
                  </h1>
                )}
                {description && (
                  <p
                    id={descriptionId}
                    className="mt-1 text-xs sm:text-sm text-[#6E6556] leading-relaxed"
                  >
                    {description}
                  </p>
                )}
              </div>
              {showCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="p-1.5 rounded-lg text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] transition-colors shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <div className={twMerge('p-5 overflow-y-auto flex-1', contentClassName)}>
            {children}
          </div>

          {footer && <ModalFooter>{footer}</ModalFooter>}
        </div>
      )}
    </dialog>
  );
}

export function ModalFooter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={twMerge(
        'px-5 py-3.5 border-t border-[#E6DFD1] bg-[#FAF7F0] flex items-center justify-end gap-2.5 shrink-0',
        className
      )}
    >
      {children}
    </div>
  );
}

export default Modal;
