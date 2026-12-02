'use client';

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useId,
  useRef,
  ReactNode,
} from 'react';
import { AlertTriangle, AlertCircle, X } from 'lucide-react';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'primary';
}

interface ConfirmContextType {
  confirm: (options: string | ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | null>(null);

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [config, setConfig] = useState<ConfirmOptions>({
    title: 'Confirm Action',
    message: '',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    variant: 'danger',
  });
  const resolverRef = useRef<((val: boolean) => void) | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();

  const settle = useCallback((result: boolean) => {
    setIsOpen(false);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    if (resolve) resolve(result);
  }, []);

  const confirm = useCallback((options: string | ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof options === 'string') {
        const isDelete =
          options.toLowerCase().includes('delete') ||
          options.toLowerCase().includes('permanently');
        setConfig({
          title: isDelete ? 'Confirm Deletion' : 'Confirmation Required',
          message: options,
          confirmText: isDelete ? 'Delete' : 'Confirm',
          cancelText: 'Cancel',
          variant: isDelete ? 'danger' : 'primary',
        });
      } else {
        setConfig({
          title: options.title || 'Confirmation Required',
          message: options.message,
          confirmText: options.confirmText || 'Confirm',
          cancelText: options.cancelText || 'Cancel',
          variant: options.variant || 'primary',
        });
      }
      resolverRef.current = resolve;
      setIsOpen(true);
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss when native closedby attribute is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;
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
        settle(false);
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isOpen, settle]);

  const handleConfirm = () => settle(true);
  const handleCancel = () => settle(false);

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as Record<string, string>)}
        aria-labelledby={titleId}
        aria-describedby={messageId}
        onCancel={(e) => {
          e.preventDefault();
          handleCancel();
        }}
        onClose={() => {
          if (isOpen) handleCancel();
        }}
        className="m-auto w-[calc(100vw-2rem)] max-w-md p-0 rounded-2xl bg-[#FFFDF8] text-[#17150F] border border-[#E6DFD1] shadow-[0_20px_50px_-12px_rgba(23,21,15,0.22)] overflow-hidden"
      >
        {isOpen && (
          <div className="p-6">
            <div className="flex items-start gap-4">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  config.variant === 'danger'
                    ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
                    : config.variant === 'warning'
                    ? 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]'
                    : 'bg-[#FFF4E8] text-[#E65C00] border-[#FCD9B6]'
                }`}
              >
                {config.variant === 'danger' ? (
                  <AlertCircle className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h1
                  id={titleId}
                  className="text-base font-semibold text-[#17150F] leading-snug"
                >
                  {config.title}
                </h1>
                <p
                  id={messageId}
                  className="mt-1.5 text-sm text-[#6E6556] whitespace-pre-wrap leading-relaxed"
                >
                  {config.message}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCancel}
                className="text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] p-1 rounded-lg transition-colors"
                aria-label="Close confirmation dialog"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5 pt-4 border-t border-[#E6DFD1]">
              <button
                type="button"
                autoFocus={config.variant === 'danger'}
                onClick={handleCancel}
                className="h-9 px-4 text-sm font-medium text-[#17150F] bg-[#FFFDF8] border border-[#E6DFD1] hover:bg-[#F5F1E8] rounded-[10px] transition-colors duration-150"
              >
                {config.cancelText}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className={`h-9 px-4 text-sm font-medium text-white rounded-[10px] shadow-[0_1px_2px_rgba(23,21,15,0.08)] transition-colors duration-150 ${
                  config.variant === 'danger'
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : config.variant === 'warning'
                    ? 'bg-[#D97706] hover:bg-[#B45309]'
                    : 'bg-[#E65C00] hover:bg-[#C24D00]'
                }`}
              >
                {config.confirmText}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm must be used within ConfirmDialogProvider');
  }
  return context;
}
