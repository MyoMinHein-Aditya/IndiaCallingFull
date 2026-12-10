'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { LinkButton } from './LinkButton';

export interface NavLink {
  href: string;
  label: string;
}

/**
 * Sticky marketing header. Interactive island: scroll state and the mobile menu.
 * The menu closes on Escape, on link activation and when the viewport grows past md.
 */
export function SiteHeader({ links }: { links: NavLink[] }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const mq = window.matchMedia('(min-width: 768px)');
    const onMq = () => mq.matches && setOpen(false);
    document.addEventListener('keydown', onKey);
    mq.addEventListener('change', onMq);
    panelRef.current?.querySelector<HTMLElement>('a')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onMq);
    };
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,border-color,box-shadow] duration-300 ease-calm border-b ${
        scrolled || open
          ? 'bg-[#EFE9DC]/85 backdrop-blur-md border-[#E6DFD1]'
          : 'bg-transparent border-transparent'
      }`}
    >
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8 h-16 flex items-center justify-between gap-6">
        <Link
          href="/"
          aria-label="IndiaCalling.ai home"
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2"
        >
          <IndiaCallingLogo size="sm" />
        </Link>

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="px-3 py-2 rounded-lg text-[13px] text-[#6E6556] hover:text-[#17150F] hover:bg-[#EDE6D8]/60 transition-colors duration-200"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden md:flex items-center gap-2">
          <LinkButton href="/login" variant="ghost">
            Sign in
          </LinkButton>
          <LinkButton href="/register">Create workspace</LinkButton>
        </div>

        <button
          ref={toggleRef}
          type="button"
          className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[#17150F] hover:bg-[#EDE6D8]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
          aria-expanded={open}
          aria-controls="site-mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      <div
        id="site-mobile-menu"
        ref={panelRef}
        hidden={!open}
        className="md:hidden border-t border-[#E6DFD1] bg-[#EFE9DC]"
      >
        <nav aria-label="Mobile" className="px-5 py-4">
          <ul className="divide-y divide-[#E6DFD1]">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex py-3 text-[15px] text-[#17150F] rounded-md"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <LinkButton href="/login" size="lg" variant="outline" className="!px-3" onClick={() => setOpen(false)}>
              Sign in
            </LinkButton>
            <LinkButton href="/register" size="lg" className="!px-3" onClick={() => setOpen(false)}>
              Create workspace
            </LinkButton>
          </div>
        </nav>
      </div>
    </header>
  );
}
