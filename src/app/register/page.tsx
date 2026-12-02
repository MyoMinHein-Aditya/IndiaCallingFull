'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';
import {
  Button,
  Input,
  Select,
  Label,
  IndiaPhoneInput,
  extract10Digits,
  isValidIndiaMobile,
  useToast,
} from '@/components/ui';
import { AuthShell, AuthCard, BackHomeLink } from '@/components/auth/AuthShell';
import {
  AuthField,
  FormAlert,
  PasswordInput,
  PasswordStrength,
  EMAIL_PATTERN,
  focusFirst,
  readJson,
} from '@/components/auth/AuthFields';

const INDUSTRIES = [
  'Real Estate',
  'Healthcare',
  'Hospitals and Clinics',
  'Education and EdTech',
  'Banking and Financial Services',
  'FinTech',
  'Insurance',
  'Gold and Jewellery',
  'Retail and E-commerce',
  'Automotive',
  'Travel and Hospitality',
  'Manufacturing',
  'Telecom',
  'Logistics',
  'B2B Services',
  'Professional Services',
  'Other',
];

type FormData = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  organizationName: string;
  industry: string;
  phone: string;
};

type Errors = Partial<Record<keyof FormData | 'agreed', string>>;

const STEPS = [
  { n: 1 as const, label: 'You' },
  { n: 2 as const, label: 'Your workspace' },
];

// Field order per step, used to move focus to the first error.
const STEP1_FIELDS: { key: keyof Errors; id: string }[] = [
  { key: 'fullName', id: 'reg-fullname' },
  { key: 'email', id: 'reg-email' },
  { key: 'phone', id: 'reg-phone' },
  { key: 'password', id: 'reg-password' },
  { key: 'confirmPassword', id: 'reg-confirm-password' },
];
const STEP2_FIELDS: { key: keyof Errors; id: string }[] = [
  { key: 'organizationName', id: 'reg-org' },
  { key: 'industry', id: 'reg-industry' },
  { key: 'agreed', id: 'reg-agreed' },
];

function StepIndicator({ step }: { step: 1 | 2 }) {
  return (
    <nav aria-label="Registration progress">
      <ol className="flex items-center gap-3">
        {STEPS.map((s, i) => {
          const done = step > s.n;
          const current = step === s.n;
          return (
            <li key={s.n} className="flex flex-1 items-center gap-3" aria-current={current ? 'step' : undefined}>
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium tabular-nums transition-colors duration-200 ${
                  done
                    ? 'border-[#0C0D11] bg-[#0C0D11] text-[#FFFDF8]'
                    : current
                      ? 'border-[#E65C00] bg-[#FFF4E8] text-[#C24D00]'
                      : 'border-[#E6DFD1] bg-[#FAF7F0] text-[#A3998A]'
                }`}
                aria-hidden="true"
              >
                {done ? <Check className="h-3.5 w-3.5" /> : s.n}
              </span>
              <span
                className={`whitespace-nowrap text-xs font-medium ${
                  current || done ? 'text-[#17150F]' : 'text-[#A3998A]'
                }`}
              >
                <span className="sr-only">
                  Step {s.n} of {STEPS.length}:{' '}
                </span>
                {s.label}
                {done && <span className="sr-only"> (completed)</span>}
              </span>
              {i < STEPS.length - 1 && (
                <span
                  className={`h-px flex-1 transition-colors duration-300 ${done ? 'bg-[#0C0D11]' : 'bg-[#E6DFD1]'}`}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function RegisterPage() {
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    organizationName: '',
    industry: 'Education and EdTech',
    phone: '',
  });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  const pendingFocus = useRef<string | null>(null);

  // When the step changes (not on first load), move focus to the first field
  // with an error if there is one, otherwise to the step heading.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (pendingFocus.current) {
      focusFirst([pendingFocus.current]);
      pendingFocus.current = null;
    } else {
      titleRef.current?.focus();
    }
  }, [step]);

  const update = <K extends keyof FormData>(key: K, value: FormData[K]) => {
    setFormData((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Show `targetStep` and focus its first field with an error. */
  const focusFirstError = (errs: Errors, targetStep: 1 | 2) => {
    const fields = targetStep === 1 ? STEP1_FIELDS : STEP2_FIELDS;
    const firstId = fields.find((f) => errs[f.key])?.id;
    if (!firstId) return;
    if (targetStep !== step) {
      pendingFocus.current = firstId;
      setStep(targetStep);
    } else {
      setTimeout(() => focusFirst([firstId]));
    }
  };

  const validateStep1 = (): Errors => {
    const errs: Errors = {};
    if (formData.fullName.trim().length < 2) errs.fullName = 'Enter your full name.';
    if (!formData.email.trim()) errs.email = 'Enter your work email.';
    else if (!EMAIL_PATTERN.test(formData.email.trim()))
      errs.email = 'Enter an email like name@company.com.';
    const digits = extract10Digits(formData.phone);
    if (digits.length > 0 && !isValidIndiaMobile(digits))
      errs.phone = 'Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9, or leave it blank.';
    if (formData.password.length < 8) errs.password = 'Use at least 8 characters.';
    if (!formData.confirmPassword) errs.confirmPassword = 'Re-enter your password.';
    else if (formData.password !== formData.confirmPassword)
      errs.confirmPassword = 'Passwords do not match.';
    return errs;
  };

  const validateStep2 = (): Errors => {
    const errs: Errors = {};
    if (formData.organizationName.trim().length < 2)
      errs.organizationName = 'Enter your organisation name (at least 2 characters).';
    if (!formData.industry) errs.industry = 'Choose the industry closest to your business.';
    if (!agreed) errs.agreed = 'Please accept the terms and calling rules to continue.';
    return errs;
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const errs = validateStep1();
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) {
      focusFirstError(errs, 1);
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    // Re-check step 1 in case it was edited, then step 2.
    const errs1 = validateStep1();
    if (Object.values(errs1).some(Boolean)) {
      setErrors(errs1);
      focusFirstError(errs1, 1);
      return;
    }
    const errs2 = validateStep2();
    setErrors(errs2);
    if (Object.values(errs2).some(Boolean)) {
      focusFirstError(errs2, 2);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          password: formData.password,
          organizationName: formData.organizationName,
          industry: formData.industry,
          phone: formData.phone,
          acceptedTerms: agreed,
        }),
      });
      const data = await readJson(res);

      if (!res.ok) {
        // Map known server errors back to the field (and step) they belong to.
        if (res.status === 409) {
          const msg = data.message || 'An account with this email already exists.';
          const emailErr: Errors = { email: `${msg} Sign in instead, or use a different email.` };
          setErrors(emailErr);
          setLoading(false);
          focusFirstError(emailErr, 1);
          return;
        }
        const fieldErrors: Record<string, string[] | undefined> = data.details?.fieldErrors || {};
        const mapped: Errors = {};
        (Object.keys(fieldErrors) as (keyof Errors)[]).forEach((k) => {
          const first = fieldErrors[k as string]?.[0];
          if (first) mapped[k] = first;
        });
        if (Object.keys(mapped).length > 0) {
          setErrors(mapped);
          const onStep1 = STEP1_FIELDS.some((f) => mapped[f.key]);
          setLoading(false);
          focusFirstError(mapped, onStep1 ? 1 : 2);
          return;
        }
        throw new Error(data.message || data.error || 'We could not create your workspace.');
      }

      toast.success('Your workspace is ready');
      setTimeout(() => {
        window.location.href = data.targetUrl || '/dashboard';
      }, 500);
    } catch (err: any) {
      const message =
        err instanceof TypeError
          ? 'We could not reach the server. Check your connection and try again.'
          : err?.message || 'We could not create your workspace. Please try again.';
      setServerError(message);
      setLoading(false);
      setTimeout(() => alertRef.current?.focus());
    }
  };

  return (
    <AuthShell
      width="md"
      tagline="Set up a workspace for your team and put your first voice agent to work."
      footer={<BackHomeLink />}
    >
      <AuthCard
        eyebrow={<StepIndicator step={step} />}
        titleRef={titleRef}
        title={step === 1 ? 'Tell us about you' : 'Set up your workspace'}
        description={
          step === 1
            ? 'You will be the owner of the new workspace and can invite your team later.'
            : 'Your workspace keeps your agents, leads and calls separate from everyone else.'
        }
      >
        {serverError && (
          <div className="mb-5">
            <FormAlert ref={alertRef}>{serverError}</FormAlert>
          </div>
        )}

        {step === 1 ? (
          <form className="space-y-5" onSubmit={handleContinue} noValidate>
            <AuthField id="reg-fullname" label="Full name" required error={errors.fullName}>
              {(a11y) => (
                <Input
                  {...a11y}
                  name="fullName"
                  autoComplete="name"
                  enterKeyHint="next"
                  inputClassName="h-10"
                  value={formData.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                />
              )}
            </AuthField>

            <AuthField id="reg-email" label="Work email" required error={errors.email}>
              {(a11y) => (
                <Input
                  {...a11y}
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  enterKeyHint="next"
                  inputClassName="h-10"
                  placeholder="name@company.com"
                  value={formData.email}
                  onChange={(e) => update('email', e.target.value)}
                />
              )}
            </AuthField>

            <div>
              <Label htmlFor="reg-phone">
                Mobile number<span className="ml-1 font-normal text-[#A3998A]">(optional)</span>
              </Label>
              <IndiaPhoneInput
                id="reg-phone"
                name="phone"
                value={formData.phone}
                onChange={(val) => update('phone', val)}
                error={errors.phone}
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <AuthField
                id="reg-password"
                label="Password"
                required
                error={errors.password}
                hint="At least 8 characters. A mix of letters, numbers and symbols is stronger."
                after={<PasswordStrength password={formData.password} />}
              >
                {(a11y) => (
                  <PasswordInput
                    {...a11y}
                    name="password"
                    autoComplete="new-password"
                    enterKeyHint="next"
                    value={formData.password}
                    onChange={(e) => update('password', e.target.value)}
                  />
                )}
              </AuthField>

              <AuthField
                id="reg-confirm-password"
                label="Confirm password"
                required
                error={errors.confirmPassword}
              >
                {(a11y) => (
                  <PasswordInput
                    {...a11y}
                    fieldName="confirm password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    enterKeyHint="done"
                    value={formData.confirmPassword}
                    onChange={(e) => update('confirmPassword', e.target.value)}
                  />
                )}
              </AuthField>
            </div>

            <Button type="submit" variant="primary" size="lg" fullWidth>
              Continue
            </Button>
          </form>
        ) : (
          <form className="space-y-5" onSubmit={handleSubmit} noValidate aria-busy={loading}>
            <AuthField
              id="reg-org"
              label="Organisation name"
              required
              error={errors.organizationName}
              hint="Shown to your team and on invoices."
            >
              {(a11y) => (
                <Input
                  {...a11y}
                  name="organizationName"
                  autoComplete="organization"
                  enterKeyHint="next"
                  inputClassName="h-10"
                  disabled={loading}
                  value={formData.organizationName}
                  onChange={(e) => update('organizationName', e.target.value)}
                />
              )}
            </AuthField>

            <AuthField
              id="reg-industry"
              label="Industry"
              required
              error={errors.industry}
              hint="Used to tailor agent templates. It can't be changed after setup."
            >
              {(a11y) => (
                <Select
                  {...a11y}
                  name="industry"
                  className="h-10"
                  disabled={loading}
                  value={formData.industry}
                  onChange={(e) => update('industry', e.target.value)}
                  options={INDUSTRIES.map((ind) => ({ value: ind, label: ind }))}
                />
              )}
            </AuthField>

            <div>
              <div className="flex items-start gap-3 rounded-[10px] border border-[#E6DFD1] bg-[#FAF7F0] p-3.5">
                <input
                  type="checkbox"
                  id="reg-agreed"
                  checked={agreed}
                  disabled={loading}
                  aria-invalid={errors.agreed ? true : undefined}
                  aria-describedby={errors.agreed ? 'reg-agreed-error' : undefined}
                  onChange={(e) => {
                    setAgreed(e.target.checked);
                    if (errors.agreed) setErrors((er) => ({ ...er, agreed: undefined }));
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#D6CCB9] accent-[#E65C00]"
                />
                <label htmlFor="reg-agreed" className="text-[13px] leading-relaxed text-[#544C40]">
                  I agree to the{' '}
                  <Link
                    href="/dashboard/terms"
                    target="_blank"
                    rel="noopener"
                    className="rounded font-medium text-[#17150F] underline underline-offset-2 hover:text-[#E65C00]"
                  >
                    terms of service and telephony compliance
                    <span className="sr-only"> (opens in a new tab)</span>
                  </Link>
                  , and I understand calls follow the TRAI calling window and consent rules.
                </label>
              </div>
              {errors.agreed && (
                <p id="reg-agreed-error" className="mt-1.5 text-xs text-[#C62828]">
                  {errors.agreed}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={loading}
                onClick={() => {
                  setServerError(null);
                  setStep(1);
                }}
                leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
                className="sm:w-auto"
              >
                Back
              </Button>
              <Button type="submit" variant="primary" size="lg" fullWidth loading={loading} className="sm:flex-1">
                {loading ? 'Creating workspace' : 'Create workspace'}
              </Button>
            </div>
          </form>
        )}

        <p className="mt-7 border-t border-[#E6DFD1] pt-6 text-center text-sm text-[#6E6556]">
          Already have an account?{' '}
          <Link
            href="/login"
            className="rounded font-medium text-[#E65C00] transition-colors hover:text-[#C24D00] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </AuthCard>
    </AuthShell>
  );
}
