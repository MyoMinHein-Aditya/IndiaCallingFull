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
          <div className="font-bold text-xs text-neutral-900">
            {options?.title || 'Confirmation Required'}
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed">{msg}</p>
          <div className="flex items-center gap-2 pt-1.5">
            <button
              type="button"
              onClick={async (e) => {
                e.stopPropagation();
                closeToast();
                try {
                  await onConfirm();
                } catch (err: any) {
                  toastify.error(err.message || 'Operation failed');
                }
              }}
              className="px-3 py-1 bg-[#FF6A00] hover:bg-[#e05d00] text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {options?.confirmText || 'Confirm'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeToast();
              }}
              className="px-2.5 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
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
        toastClassName="shadow-lg rounded-2xl border border-[#E5E7EB] text-sm font-medium text-neutral-800"
      />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    // Graceful fallback to standalone toast methods if used outside provider
    return { toast };
  }
  return context;
}
