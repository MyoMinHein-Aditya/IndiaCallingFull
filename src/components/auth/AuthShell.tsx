import React from 'react';
import Link from 'next/link';
import { BuildingElevation } from '@/components/landing/building/BuildingElevation';
import { CALLING_WINDOW } from '@/components/landing/content/siteFacts';
import { IndiaCallingLogo } from '@/components/ui';

/**
 * Split layout shared by every authentication surface.
 * Left (lg+): the calling house with the logo, one headline and plain facts about
 * the product. Right: the form on a paper card.
 * Below lg it collapses to a single column with the logo above the card.
 */

const FACTS = [
  {
    title: 'The calling window is enforced',
    body: `Outbound calls are only placed between ${CALLING_WINDOW.label}.`,
  },
  {
    title: 'Each workspace is isolated',
    body: 'Leads, calls and settings are visible only to members of your workspace.',
  },
  {
    title: 'Billed in INR',
    body: 'Usage is metered per minute in rupees and invoiced to your workspace.',
  },
] as const;

export interface AuthShellProps {
  /** Display line shown on the architectural panel. */
  tagline?: string;
  /** Max width of the form column. */
  width?: 'sm' | 'md';
  /** Optional content under the card (e.g. "back to home"). */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function AuthShell({
  tagline = 'AI voice agents that call your customers in their own language, within the rules.',
  width = 'sm',
  footer,
  children,
}: AuthShellProps) {
  return (
    <div className="relative isolate min-h-dvh bg-[#EFE9DC] text-ink lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside
        aria-label="About IndiaCalling"
        className="hidden border-r border-stone-300 bg-sandstone-light lg:flex lg:flex-col lg:gap-8 lg:p-12 xl:p-16"
      >
        <Link href="/" className="inline-flex w-fit rounded-[10px]" aria-label="IndiaCalling.ai home">
          <IndiaCallingLogo size="lg" />
        </Link>

        <p className="max-w-md font-poster text-[28px] font-semibold leading-[1.15] tracking-tight [font-stretch:120%] xl:text-[34px]">
          {tagline}
        </p>

        <div className="relative min-h-[200px] flex-1">
          <BuildingElevation className="absolute inset-0 h-full w-full" />
        </div>

        <ul className="max-w-md space-y-4">
          {FACTS.map(({ title, body }) => (
            <li key={title}>
              <span className="block text-sm font-medium text-ink">{title}</span>
              <span className="mt-0.5 block text-[13px] leading-relaxed text-stone-700">{body}</span>
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 sm:px-8 lg:min-h-0">
        <div className={`w-full ${width === 'md' ? 'max-w-lg' : 'max-w-md'}`}>
          <div className="mb-8 flex justify-center lg:hidden">
            <Link href="/" className="inline-flex rounded-[10px]" aria-label="IndiaCalling.ai home">
              <IndiaCallingLogo size="lg" />
            </Link>
          </div>

          {children}

          {footer && <div className="mt-6 text-center">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export interface AuthCardProps {
  title: string;
  description?: React.ReactNode;
  /** Content rendered above the title (e.g. a step indicator). */
  eyebrow?: React.ReactNode;
  titleRef?: React.Ref<HTMLHeadingElement>;
  children: React.ReactNode;
}

/** Paper card with a wide heading. The heading is the page's h1. */
export function AuthCard({ title, description, eyebrow, titleRef, children }: AuthCardProps) {
  return (
    <section className="rounded-3xl border border-[#E6DFD1] bg-[#FFFDF8] p-6 shadow-[0_1px_2px_rgba(23,21,15,0.03)] sm:p-9">
      {eyebrow && <div className="mb-6">{eyebrow}</div>}
      <h1
        ref={titleRef}
        tabIndex={-1}
        className="font-poster text-[24px] font-semibold leading-tight text-[#17150F] [font-stretch:115%] focus:outline-none sm:text-[28px]"
      >
        {title}
      </h1>
      {description && (
        <div className="mt-2 text-sm leading-relaxed text-[#6E6556]">{description}</div>
      )}
      <div className="mt-7">{children}</div>
    </section>
  );
}

export function BackHomeLink() {
  return (
    <Link
      href="/"
      className="rounded text-xs font-medium text-[#6E6556] transition-colors hover:text-[#17150F]"
    >
      Back to IndiaCalling.ai home
    </Link>
  );
}

export default AuthShell;
