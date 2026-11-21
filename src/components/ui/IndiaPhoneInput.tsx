'use client';

import React, { useMemo } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface IndiaPhoneInputProps {
  value: string;
  onChange: (e164Value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  id?: string;
  name?: string;
  error?: string;
  autoFocus?: boolean;
}

/**
 * Extracts 10-digit mobile number from any Indian format (e.g. +91XXXXXXXXXX, 0XXXXXXXXXX, +91+91...)
 */
export function extract10Digits(input: string): string {
  if (!input) return '';
  let str = input.trim();

  // If input starts with +91, +, or leading 0, cleanly strip the international prefix
  while (str.startsWith('+91') || str.startsWith('+') || str.startsWith('0')) {
    if (str.startsWith('+91')) {
      str = str.slice(3).trim();
    } else if (str.startsWith('+')) {
      str = str.slice(1).trim();
    } else if (str.startsWith('0')) {
      str = str.slice(1).trim();
    }
  }

  // Extract all digit characters
  let digits = str.replace(/\D/g, '');

  // Strip leading trunk zeros
  while (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  // If user pasted or provided 12 digits starting with 91 (e.g. 919876543210)
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }

  return digits.slice(0, 10);
}

/**
 * Validates whether 10 digits form a legitimate Indian mobile number (starts with 6, 7, 8, 9).
 */
export function isValidIndiaMobile(digits10: string): boolean {
  return digits10.length === 10 && /^[6-9]\d{9}$/.test(digits10);
}

/**
 * Reusable Indian Phone Number Input Component
 * Enforces automatic +91 prefix, cleans redundant prefixes, and outputs strict E.164.
 */
export function IndiaPhoneInput({
  value,
  onChange,
  placeholder = '98765 43210',
  disabled = false,
  required = false,
  className = '',
  id,
  name,
  error,
  autoFocus = false,
}: IndiaPhoneInputProps) {
  const current10Digits = useMemo(() => extract10Digits(value || ''), [value]);
  const isValid = useMemo(() => isValidIndiaMobile(current10Digits), [current10Digits]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const digits = extract10Digits(raw);
    if (digits.length === 0) {
      onChange('');
    } else {
      onChange(`+91${digits}`);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    const digits = extract10Digits(pasted);
    if (digits.length === 0) {
      onChange('');
    } else {
      onChange(`+91${digits}`);
    }
  };

  return (
    <div className={`space-y-1 ${className}`}>
      <div className="relative flex items-center rounded-xl border border-[#E5E7EB] bg-white focus-within:ring-1 focus-within:ring-[#FF6A00] focus-within:border-[#FF6A00] transition-all shadow-2xs">
        {/* Fixed +91 Badge */}
        <div className="flex items-center gap-1.5 px-3 py-2 bg-[#F4F5F7] border-r border-[#E5E7EB] text-neutral-700 font-mono text-xs select-none rounded-l-xl">
          <span className="text-sm leading-none" role="img" aria-label="India Flag">
            🇮🇳
          </span>
          <span className="font-semibold text-[#121214]">+91</span>
        </div>

        {/* 10-digit mobile input */}
        <input
          id={id}
          name={name}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          autoFocus={autoFocus}
          disabled={disabled}
          required={required}
          value={current10Digits}
          onChange={handleChange}
          onPaste={handlePaste}
          maxLength={14}
          placeholder={placeholder}
          className="flex-1 px-3 py-2 text-xs bg-transparent text-[#121214] placeholder-neutral-400 font-mono tracking-wider focus:outline-none disabled:bg-neutral-100 disabled:cursor-not-allowed"
        />

        {/* Status Indicator & Clear Button */}
        <div className="pr-3 flex items-center gap-1.5 shrink-0">
          {current10Digits.length > 0 && !disabled && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="p-1 rounded-full text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-colors"
              aria-label="Clear phone number"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          {isValid ? (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>Valid</span>
            </span>
          ) : current10Digits.length > 0 ? (
            <span className="text-[10px] text-amber-600 font-mono">
              {current10Digits.length}/10
            </span>
          ) : null}
        </div>
      </div>

      {/* Validation feedback / hint */}
      {error ? (
        <p className="text-[10px] text-rose-600 flex items-center gap-1 mt-0.5">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </p>
      ) : current10Digits.length > 0 && !isValid && current10Digits.length === 10 ? (
        <p className="text-[10px] text-amber-600 mt-0.5">
          Indian mobile numbers must start with 6, 7, 8, or 9.
        </p>
      ) : (
        <p className="text-[10px] text-neutral-500 mt-0.5">
          Enter 10-digit mobile number. Stored in E.164 format (+91XXXXXXXXXX).
        </p>
      )}
    </div>
  );
}
