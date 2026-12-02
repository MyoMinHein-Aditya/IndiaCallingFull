import React from 'react';
import Link from 'next/link';
import { Clock, Building2, IndianRupee } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui';

/**
 * Split layout shared by every authentication surface.
 * Left (lg+): a quiet ivory architectural panel with the logo, one display line
 * and plain facts about the product. Right: the form on a paper card.
 * Below lg it collapses to a single column with the logo above the card.
 */

const FACTS = [
  {
    icon: Clock,
    title: 'The calling window is enforced',
    body: 'Outbound calls are only placed between 9 am and 9 pm IST.',
  },
  {
    icon: Building2,
    title: 'Each workspace is isolated',
    body: 'Leads, calls and settings are visible only to members of your workspace.',
  },
  {
    icon: IndianRupee,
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

function ArchitecturalLines() {
  // Fine hairlines and a single arch: a nod to architectural drawings.
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 600 900"
    >
      <g stroke="#D6CCB9" strokeWidth="1" fill="none" opacity="0.7">
        <line x1="120" y1="0" x2="120" y2="900" />
        <line x1="480" y1="0" x2="480" y2="900" />
        <line x1="0" y1="640" x2="600" y2="640" />
        <path d="M180 640 V470 A120 120 0 0 1 420 470 V640" />
        <path d="M220 640 V480 A80 80 0 0 1 380 480 V640" opacity="0.6" />
      </g>
    </svg>
  );
}

export function AuthShell({
  tagline = 'AI voice agents that call your customers in their own language, within the rules.',
  width = 'sm',
  footer,
  children,
}: AuthShellProps) {
  return (
    <div className="min-h-dvh bg-[#F5F1E8] text-[#17150F] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside
        aria-label="About IndiaCalling"
        className="relative hidden overflow-hidden border-r border-[#E6DFD1] bg-[#F1ECE1] lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16"
      >
        <ArchitecturalLines />

        <Link
          href="/"
          className="relative inline-flex w-fit rounded-[10px]"
          aria-label="IndiaCalling.ai home"
        >
          <IndiaCallingLogo size="lg" />
        </Link>

        <div className="relative max-w-md space-y-10">
          <p className="font-display text-[34px] leading-[1.15] text-[#17150F] xl:text-[40px]">
            {tagline}
          </p>

          <ul className="space-y-5">
            {FACTS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-3.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] text-[#6E6556]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-[#17150F]">{title}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-[#6E6556]">
                    {body}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-[#A3998A]">IndiaCalling.ai</p>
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

/** Paper card with a Fraunces heading. The heading is the page's h1. */
export function AuthCard({ title, description, eyebrow, titleRef, children }: AuthCardProps) {
  return (
    <section className="rounded-3xl border border-[#E6DFD1] bg-[#FFFDF8] p-6 shadow-[0_1px_2px_rgba(23,21,15,0.03)] sm:p-9">
      {eyebrow && <div className="mb-6">{eyebrow}</div>}
      <h1
        ref={titleRef}
        tabIndex={-1}
        className="font-display text-[26px] leading-tight text-[#17150F] focus:outline-none sm:text-[28px]"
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
