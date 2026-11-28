'use client';

import React, { createContext, useContext, ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { toast as toastify, ToastOptions } from 'react-toastify';

const ToastContainer = dynamic(
  () => import('./ToastContainerWrapper'),
  { ssr: false }
);

export interface ToastConfirmOptions {
  title?: string;
  confirmText?: string;
  cancelText?: string;
}

export interface ToastContextType {
  toast: {
    success: (msg: string, options?: ToastOptions) => void;
    error: (msg: string, options?: ToastOptions) => void;
    info: (msg: string, options?: ToastOptions) => void;
    warning: (msg: string, options?: ToastOptions) => void;
    confirm: (
      msg: string,
      onConfirm: () => void | Promise<void>,
      options?: ToastConfirmOptions
    ) => void;
    show: (msg: string, type?: 'success' | 'error' | 'info' | 'warning', options?: ToastOptions) => void;
  };
}

const ToastContext = createContext<ToastContextType | null>(null);

const defaultOptions: ToastOptions = {
  position: 'top-right',
  autoClose: 3500,
  hideProgressBar: false,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  theme: 'light',
};

export const toast = {
  success: (msg: string, options?: ToastOptions) =>
    toastify.success(msg, { ...defaultOptions, ...options }),
  error: (msg: string, options?: ToastOptions) =>
    toastify.error(msg, { ...defaultOptions, ...options }),
  info: (msg: string, options?: ToastOptions) =>
    toastify.info(msg, { ...defaultOptions, ...options }),
  warning: (msg: string, options?: ToastOptions) =>
    toastify.warning(msg, { ...defaultOptions, ...options }),
  confirm: (
    msg: string,
    onConfirm: () => void | Promise<void>,
    options?: ToastConfirmOptions
  ) => {
    toastify(
      ({ closeToast }: { closeToast: () => void }) => (
        <div className="space-y-2 py-0.5 text-left">
          <div className="font-semibold text-xs text-[#18181B]">
            {options?.title || 'Confirmation Required'}
          </div>
          <p className="text-xs text-[#71717A] leading-relaxed">{msg}</p>
          <div className="flex items-center gap-2 pt-1.5">
            <button
              type="button"
              onClick={async (e) => {
                e.stopPropagation();
                closeToast();
                try {
                  await onConfirm();
                } catch (err: unknown) {
                  const message = err instanceof Error ? err.message : 'Operation failed';
                  toastify.error(message);
                }
              }}
              className="px-3 py-1.5 bg-[#EA580C] hover:bg-[#C2410C] text-white rounded-lg text-xs font-medium shadow-xs transition-colors cursor-pointer"
            >
              {options?.confirmText || 'Confirm'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeToast();
              }}
              className="px-2.5 py-1.5 bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#18181B] rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              {options?.cancelText || 'Cancel'}
            </button>
          </div>
        </div>
      ),
      {
        ...defaultOptions,
        autoClose: false,
        closeOnClick: false,
        draggable: false,
      }
    );
  },
  show: (
    msg: string,
    type: 'success' | 'error' | 'info' | 'warning' = 'info',
    options?: ToastOptions
  ) => {
    switch (type) {
      case 'success':
        toastify.success(msg, { ...defaultOptions, ...options });
        break;
      case 'error':
        toastify.error(msg, { ...defaultOptions, ...options });
        break;
      case 'warning':
        toastify.warning(msg, { ...defaultOptions, ...options });
        break;
      default:
        toastify.info(msg, { ...defaultOptions, ...options });
    }
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <ToastContainer
        position="top-right"
        autoClose={3500}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        style={{ zIndex: 99999 }}
        toastClassName="shadow-elevated rounded-xl border border-[#E4E4E7] text-sm font-medium text-[#18181B]"
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    return { toast };
  }
  return context;
}
