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

  while (str.startsWith('+91') || str.startsWith('+') || str.startsWith('0')) {
    if (str.startsWith('+91')) {
      str = str.slice(3).trim();
    } else if (str.startsWith('+')) {
      str = str.slice(1).trim();
    } else if (str.startsWith('0')) {
      str = str.slice(1).trim();
    }
  }

  let digits = str.replace(/\D/g, '');

  while (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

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
      <div
        className={`relative flex items-center rounded-[10px] border bg-[#FFFDF8] transition-colors shadow-[0_1px_2px_rgba(23,21,15,0.03)] focus-within:ring-2 ${
          error
            ? 'border-[#DC2626] focus-within:border-[#DC2626] focus-within:ring-[#DC2626]/20'
            : 'border-[#E6DFD1] hover:border-[#D6CCB9] focus-within:border-[#E65C00] focus-within:ring-[#E65C00]/20'
        }`}
      >
        {/* Fixed IN +91 Badge */}
        <div className="flex items-center gap-1.5 px-3 py-2 bg-[#F5F1E8] border-r border-[#E6DFD1] text-[#17150F] font-mono text-xs select-none rounded-l-[10px]">
          <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#E6DFD1] text-[#544C40]">
            IN
          </span>
          <span className="font-semibold text-[#17150F]">+91</span>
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
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error && id ? `${id}-error` : undefined}
          className="flex-1 px-3 py-2 text-[13px] sm:text-sm bg-transparent text-[#17150F] placeholder:text-[#A3998A] font-mono tracking-wider focus:outline-none disabled:bg-[#F5F1E8] disabled:text-[#6E6556] disabled:cursor-not-allowed"
        />

        {/* Status Indicator & Clear Button */}
        <div className="pr-2.5 flex items-center gap-1.5 shrink-0">
          {current10Digits.length > 0 && !disabled && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="p-1 rounded-md text-[#A3998A] hover:text-[#17150F] hover:bg-[#F5F1E8] transition-colors"
              aria-label="Clear phone number"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {isValid ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F7240] bg-[#EEF7EF] px-2 py-0.5 rounded-lg border border-[#C7E8D0]">
              <CheckCircle2 className="w-3 h-3 text-[#138A4B]" aria-hidden="true" />
              <span>Valid</span>
            </span>
          ) : current10Digits.length > 0 ? (
            <span className="text-[11px] text-[#D97706] font-mono">
              {current10Digits.length}/10
            </span>
          ) : null}
        </div>
      </div>

      {/* Validation feedback / hint */}
      {error ? (
        <p id={id ? `${id}-error` : undefined} className="text-xs text-[#C62828] flex items-center gap-1 mt-1" role="alert">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : current10Digits.length > 0 && !isValid && current10Digits.length === 10 ? (
        <p className="text-xs text-[#D97706] mt-1">
          Indian mobile numbers must start with 6, 7, 8, or 9.
        </p>
      ) : (
        <p className="text-xs text-[#6E6556] mt-1">
          Enter 10-digit mobile number. Stored in E.164 format (+91XXXXXXXXXX).
        </p>
      )}
    </div>
  );
}
