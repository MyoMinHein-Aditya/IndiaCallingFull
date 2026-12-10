import React from 'react';
import Link from 'next/link';
import { ShieldCheck, FileText } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

/** Fill these in to show a contact column. Empty strings are never rendered. */
const COMPANY_CONTACT = { address: '', email: '', phone: '' };

const focus =
  'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8A3D] focus-visible:ring-offset-2 focus-visible:ring-offset-dusk-deep';
const linkCls = `text-[#CFC4B0] transition-colors duration-200 hover:text-[#FFFDF8] ${focus}`;

export function SiteFooter() {
  const year = new Date().getFullYear();
  const hasContact = Object.values(COMPANY_CONTACT).some((v) => v.trim() !== '');

  return (
    <footer className="bg-dusk-deep text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        {/* main grid */}
        <div className="grid gap-10 py-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <IndiaCallingLogo variant="dark" size="sm" />
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-[#CFC4B0]">
              AI voice agents that call and follow up with your leads, in Indian languages.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {[
                { icon: ShieldCheck, text: 'Calling window enforced' },
                { icon: FileText, text: 'Call history and transcripts' },
              ].map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FFFDF8]/15 px-3 py-1 text-[12px] text-[#E6DFD1]"
                >
                  <Icon className="h-3.5 w-3.5 text-[#FF8A3D]" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div
            className={`grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 ${hasContact ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
          >
            <nav aria-labelledby="ft-product">
              <h2 id="ft-product" className="text-[13px] font-medium text-[#FFFDF8]">
                Product
              </h2>
              <ul className="mt-4 space-y-2.5 text-[14px]">
                {[
                  ['#building', 'Building'],
                  ['#industries', 'Industries'],
                  ['#pricing', 'Pricing'],
                ].map(([h, l]) => (
                  <li key={h}>
                    <a href={h} className={linkCls}>
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-labelledby="ft-account">
              <h2 id="ft-account" className="text-[13px] font-medium text-[#FFFDF8]">
                Account
              </h2>
              <ul className="mt-4 space-y-2.5 text-[14px]">
                <li>
                  <Link href="/login" className={linkCls}>
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/register" className={linkCls}>
                    Create workspace
                  </Link>
                </li>
              </ul>
            </nav>

            <nav aria-labelledby="ft-legal">
              <h2 id="ft-legal" className="text-[13px] font-medium text-[#FFFDF8]">
                Legal and trust
              </h2>
              <ul className="mt-4 space-y-2.5 text-[14px]">
                <li>
                  <Link href="/terms" className={linkCls}>
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </nav>

            {hasContact && (
              <div>
                <h2 className="text-[13px] font-medium text-[#FFFDF8]">Contact</h2>
                <address className="mt-4 space-y-2.5 text-[14px] not-italic text-[#CFC4B0]">
                  {COMPANY_CONTACT.address && <p>{COMPANY_CONTACT.address}</p>}
                  {COMPANY_CONTACT.email && (
                    <p>
                      <a href={`mailto:${COMPANY_CONTACT.email}`} className={linkCls}>
                        {COMPANY_CONTACT.email}
                      </a>
                    </p>
                  )}
                  {COMPANY_CONTACT.phone && (
                    <p>
                      <a href={`tel:${COMPANY_CONTACT.phone.replace(/\s+/g, '')}`} className={linkCls}>
                        {COMPANY_CONTACT.phone}
                      </a>
                    </p>
                  )}
                </address>
              </div>
            )}
          </div>
        </div>

        {/* bottom line */}
        <div className="flex flex-col gap-3 border-t border-[#FFFDF8]/10 py-6 text-[12px] text-[#A3998A] sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} IndiaCalling.ai. All rights reserved.</p>
          <p>Billed in INR with GST invoices</p>
        </div>
      </div>
    </footer>
  );
}
