import React from 'react';
import Link from 'next/link';
import { BuildingElevation } from '@/components/landing/building/BuildingElevation';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { Container } from './Container';

/** Frame of the full-page states (not found, maintenance): message left, building right. */
export function StatusLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-[#EFE9DC] text-ink">
      <header>
        <Container className="flex h-16 items-center">
          <Link href="/" aria-label="IndiaCalling.ai home" className="rounded-md">
            <IndiaCallingLogo size="sm" />
          </Link>
        </Container>
      </header>
      <main className="flex flex-1 items-center">
        <Container className="grid gap-12 py-16 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">{children}</div>
          <div className="hidden md:col-span-4 md:col-start-9 md:block">
            <BuildingElevation className="ml-auto h-auto w-full max-w-[320px]" />
          </div>
        </Container>
      </main>
    </div>
  );
}
