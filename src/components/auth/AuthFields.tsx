'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info } from 'lucide-react';
import { Input, Label } from '@/components/ui';
import type { InputProps } from '@/components/ui';

/* -------------------------------------------------------------------------- */
/* Field wrapper with stable ids for aria-describedby                         */
/* -------------------------------------------------------------------------- */

export interface FieldA11yProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

export interface AuthFieldProps {
  id: string;
  label: React.ReactNode;
  required?: boolean;
  optional?: boolean;
  hint?: React.ReactNode;
  error?: string;
  /** Extra element rendered between the control and the hint (e.g. strength meter). */
  after?: React.ReactNode;
  className?: string;
  children: (a11y: FieldA11yProps) => React.ReactNode;
}

export function AuthField({
  id,
  label,
  required,
  optional,
  hint,
  error,
  after,
  className,
  children,
}: AuthFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
        {optional && <span className="ml-1 font-normal text-[#A3998A]">(optional)</span>}
      </Label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {after}
      {error && (
        <p id={errorId} className="mt-1.5 flex items-start gap-1 text-xs text-[#C62828]">
          <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-[#6E6556]">
          {hint}
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Password input with show / hide toggle                                     */
/* -------------------------------------------------------------------------- */

export interface PasswordInputProps extends Omit<InputProps, 'type' | 'rightElement'> {
  /** Accessible name of the field, used in the toggle label. */
  fieldName?: string;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ fieldName = 'password', ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    return (
      <Input
        ref={ref}
        {...props}
        type={visible ? 'text' : 'password'}
        inputClassName="h-10"
        rightElement={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="rounded-md p-1 text-[#6E6556] transition-colors hover:text-[#17150F]"
            aria-label={visible ? `Hide ${fieldName}` : `Show ${fieldName}`}
            aria-pressed={visible}
          >
            {visible ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        }
      />
    );
  }
);
PasswordInput.displayName = 'PasswordInput';

/* -------------------------------------------------------------------------- */
/* Password strength hint                                                     */
/* -------------------------------------------------------------------------- */

export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (!pw) return { score: 0, label: '' };
  if (pw.length < 8) return { score: 0, label: 'Too short' };
  let variety = 0;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) variety++;
  if (/\d/.test(pw)) variety++;
  if (/[^A-Za-z0-9]/.test(pw)) variety++;
  if (pw.length >= 12) variety++;
  if (variety >= 3) return { score: 3, label: 'Strong' };
  if (variety >= 2) return { score: 2, label: 'Good' };
  return { score: 1, label: 'Weak' };
}

export function PasswordStrength({ password }: { password: string }) {
  const { score, label } = passwordStrength(password);
  if (!password) return null;
  const colour = score >= 3 ? '#138A4B' : score === 2 ? '#B26A00' : '#C62828';
  return (
    <div className="mt-2 flex items-center gap-2.5" aria-live="polite">
      <div className="flex flex-1 gap-1" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-1 flex-1 rounded-full bg-[#E6DFD1] transition-colors duration-200"
            style={score >= i ? { backgroundColor: colour } : undefined}
          />
        ))}
      </div>
      <span className="w-16 text-right text-[11px] font-medium" style={{ color: colour }}>
        <span className="sr-only">Password strength: </span>
        {label}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Form-level alert                                                           */
/* -------------------------------------------------------------------------- */

export interface FormAlertProps {
  tone?: 'error' | 'success' | 'info';
  title?: string;
  children: React.ReactNode;
}

export const FormAlert = React.forwardRef<HTMLDivElement, FormAlertProps>(
  ({ tone = 'error', title, children }, ref) => {
    const styles =
      tone === 'error'
        ? 'border-[#F0C9C4] bg-[#FDF1EF] text-[#8E1F1F]'
        : tone === 'success'
          ? 'border-[#C7E8D0] bg-[#EEF7EF] text-[#0F6B3A]'
          : 'border-[#E6DFD1] bg-[#FAF7F0] text-[#544C40]';
    const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info;
    return (
      <div
        ref={ref}
        tabIndex={-1}
        role={tone === 'error' ? 'alert' : 'status'}
        className={`flex items-start gap-2.5 rounded-[10px] border p-3.5 text-[13px] leading-relaxed focus:outline-none ${styles}`}
      >
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          {title && <p className="font-medium">{title}</p>}
          <div>{children}</div>
        </div>
      </div>
    );
  }
);
FormAlert.displayName = 'FormAlert';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Focus the first element whose id is in `ids`, in order. */
export function focusFirst(ids: string[]) {
  if (typeof document === 'undefined') return;
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) {
      el.focus();
      return;
    }
  }
}

/** Read a JSON body without throwing on empty or non-JSON responses. */
export async function readJson(res: Response): Promise<Record<string, any>> {
  try {
    return (await res.json()) ?? {};
  } catch {
    return {};
  }
}

/** Centered spinner used for loading states. */
export function AuthSpinner({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center" role="status">
      <span
        className="h-7 w-7 rounded-full border-2 border-[#E6DFD1] border-t-[#E65C00] motion-safe:animate-spin"
        aria-hidden="true"
      />
      <p className="text-sm text-[#6E6556]">{label}</p>
    </div>
  );
}
