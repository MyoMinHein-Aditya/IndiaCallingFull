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
      className={twMerge('block text-xs font-medium text-[#17150F] mb-1.5', className)}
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
  'w-full rounded-[10px] border bg-[#FFFDF8] text-[13px] sm:text-sm text-[#17150F] placeholder:text-[#A3998A] transition-colors focus:outline-none focus:ring-2 disabled:bg-[#F5F1E8] disabled:text-[#6E6556] disabled:cursor-not-allowed';

const CONTROL_DEFAULT_BORDER =
  'border-[#E6DFD1] hover:border-[#D6CCB9] focus:border-[#E65C00] focus:ring-[#E65C00]/20';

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
            <span className="pointer-events-none absolute left-3 text-[#6E6556] flex items-center">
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
            <span className="absolute right-2.5 flex items-center text-[#6E6556]">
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
          className="pointer-events-none w-4 h-4 text-[#6E6556] absolute right-3 top-1/2 -translate-y-1/2"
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
  // Link the label, hint and error to the control even when callers omit ids.
  const autoId = React.useId();
  const only = React.Children.count(children) === 1 && React.isValidElement(children) ? (children as React.ReactElement<any>) : null;
  const controlId = htmlFor || only?.props?.id || `field-${autoId}`;
  const messageId = `${controlId}-message`;
  const hasMessage = Boolean(error || hint);

  const control = only
    ? React.cloneElement(only, {
        id: only.props.id || controlId,
        'aria-describedby':
          [only.props['aria-describedby'], hasMessage ? messageId : null].filter(Boolean).join(' ') || undefined,
        'aria-invalid': only.props['aria-invalid'] ?? (error ? true : undefined),
      })
    : children;

  return (
    <div className={twMerge('space-y-1', className)}>
      {label && (
        <Label htmlFor={controlId} required={required}>
          {label}
        </Label>
      )}
      {control}
      {error ? (
        <FieldError id={messageId}>{error}</FieldError>
      ) : hint ? (
        <p id={messageId} className="mt-1 text-xs text-[#6E6556]">{hint}</p>
      ) : null}
    </div>
  );
}
