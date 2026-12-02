import Link from 'next/link';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

export default function NotFound() {
  return (
    <div className="min-h-dvh flex flex-col text-[#17150F]">
      <header className="mx-auto w-full max-w-[1240px] px-5 sm:px-8 h-16 flex items-center">
        <Link
          href="/"
          aria-label="IndiaCalling.ai home"
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
        >
          <IndiaCallingLogo size="sm" />
        </Link>
      </header>

      <main className="flex-1 flex items-center">
        <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8 py-16 grid gap-12 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <p className="text-[13px] text-[#6E6556]">Error 404</p>
            <h1 className="mt-4 font-display text-[44px] leading-[1.04] sm:text-[60px] text-[#17150F]">
              This page isn&apos;t here.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#6E6556]">
              The link may be old, or the page may have moved. Head back to your workspace or start from the
              home page.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#0C0D11] px-5 text-sm font-medium text-[#FFFDF8] transition-colors duration-200 hover:bg-[#26231E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
              >
                Go to dashboard
              </Link>
              <Link
                href="/"
                className="inline-flex h-11 items-center justify-center rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] px-5 text-sm font-medium text-[#17150F] transition-colors duration-200 hover:border-[#D6CCB9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
              >
                Back to home
              </Link>
            </div>
          </div>

          {/* Quiet architectural mark: one arch, an empty doorway */}
          <div className="hidden md:block md:col-span-4 md:col-start-9" aria-hidden="true">
            <svg viewBox="0 0 240 300" className="w-full max-w-[280px] ml-auto">
              <path d="M20 300 V120 A100 100 0 0 1 220 120 V300 Z" fill="#E3D8C5" />
              <path d="M38 300 V126 A86 86 0 0 1 210 126 V300 Z" fill="#FFFDF8" />
              <path d="M38 300 V250 H210 V300 Z" fill="#F3E7D6" />
              <circle cx="124" cy="226" r="10" fill="#FF6A00" opacity="0.9" />
              <line x1="0" x2="240" y1="299.5" y2="299.5" stroke="#D6CCB9" />
            </svg>
          </div>
        </div>
      </main>
    </div>
  );
}
