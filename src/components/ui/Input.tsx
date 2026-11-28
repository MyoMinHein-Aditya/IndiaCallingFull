import React from 'react';
import { AlertCircle, ChevronDown } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, children, ...props }, ref) => (
    <label
      ref={ref}
      className={twMerge('block text-xs font-medium text-[#18181B] mb-1.5', className)}
      {...props}
    >
      {children}
      {required && (
        <span className="text-[#DC2626] ml-0.5" aria-hidden="true">
          *
        </span>
      )}
    </label>
  )
);
Label.displayName = 'Label';

export interface FieldErrorProps extends React.HTMLAttributes<HTMLParagraphElement> {
  children?: React.ReactNode;
}

export function FieldError({ children, className, ...props }: FieldErrorProps) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className={twMerge('mt-1.5 text-xs text-[#DC2626] flex items-center gap-1', className)}
      {...props}
    >
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

const CONTROL_BASE =
  'w-full rounded-[10px] border bg-white text-[13px] sm:text-sm text-[#18181B] placeholder:text-[#A1A1AA] transition-colors focus:outline-none focus:ring-2 disabled:bg-[#F4F4F5] disabled:text-[#71717A] disabled:cursor-not-allowed';

const CONTROL_DEFAULT_BORDER =
  'border-[#E4E4E7] hover:border-[#D4D4D8] focus:border-[#EA580C] focus:ring-[#EA580C]/20';

const CONTROL_ERROR_BORDER =
  'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/20';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean | string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  inputClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ error, leftIcon, rightElement, className, inputClassName, ...props }, ref) => {
    const hasError = Boolean(error);

    if (leftIcon || rightElement) {
      return (
        <div className={twMerge('relative flex items-center', className)}>
          {leftIcon && (
            <span className="pointer-events-none absolute left-3 text-[#71717A] flex items-center">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            aria-invalid={hasError || undefined}
            className={twMerge(
              clsx(
                CONTROL_BASE,
                'h-9',
                hasError ? CONTROL_ERROR_BORDER : CONTROL_DEFAULT_BORDER,
                leftIcon ? 'pl-9' : 'px-3',
                rightElement ? 'pr-9' : 'pr-3',
                inputClassName
              )
            )}
            {...props}
          />
          {rightElement && (
            <span className="absolute right-2.5 flex items-center text-[#71717A]">
              {rightElement}
            </span>
          )}
        </div>
      );
    }

    return (
      <input
        ref={ref}
        aria-invalid={hasError || undefined}
        className={twMerge(
          clsx(
            CONTROL_BASE,
            'h-9 px-3',
            hasError ? CONTROL_ERROR_BORDER : CONTROL_DEFAULT_BORDER,
            className,
            inputClassName
          )
        )}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean | string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ error, className, rows = 3, ...props }, ref) => {
    const hasError = Boolean(error);
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={hasError || undefined}
        className={twMerge(
          clsx(
            CONTROL_BASE,
            'min-h-[84px] px-3 py-2 leading-relaxed resize-y',
            hasError ? CONTROL_ERROR_BORDER : CONTROL_DEFAULT_BORDER,
            className
          )
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean | string;
  options?: SelectOption[];
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ error, options, placeholder, className, children, ...props }, ref) => {
    const hasError = Boolean(error);
    return (
      <div className="relative">
        <select
          ref={ref}
          aria-invalid={hasError || undefined}
          className={twMerge(
            clsx(
              CONTROL_BASE,
              'ic-select h-9 pl-3 pr-9 appearance-none whitespace-nowrap cursor-pointer',
              hasError ? CONTROL_ERROR_BORDER : CONTROL_DEFAULT_BORDER,
              className
            )
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="pointer-events-none w-4 h-4 text-[#71717A] absolute right-3 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
      </div>
    );
  }
);
Select.displayName = 'Select';

export interface FormFieldProps {
  label?: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={twMerge('space-y-1', className)}>
      {label && (
        <Label htmlFor={htmlFor} required={required}>
          {label}
        </Label>
      )}
      {children}
      {error ? (
        <FieldError>{error}</FieldError>
      ) : hint ? (
        <p className="mt-1 text-xs text-[#71717A]">{hint}</p>
      ) : null}
    </div>
  );
}
