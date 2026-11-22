'use client';

import React, { createContext, useContext, ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { toast as toastify, ToastOptions } from 'react-toastify';

const ToastContainer = dynamic(
  () => import('./ToastContainerWrapper'),
  { ssr: false }
);

export interface ToastContextType {
  toast: {
    success: (msg: string, options?: ToastOptions) => void;
    error: (msg: string, options?: ToastOptions) => void;
    info: (msg: string, options?: ToastOptions) => void;
    warning: (msg: string, options?: ToastOptions) => void;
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
