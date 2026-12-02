import React from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, FileAudio } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

/** Fill these in to show a contact column. Empty strings are never rendered. */
const COMPANY_CONTACT = { address: '', email: '', phone: '' };

const focus =
  'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8A3D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14120F]';
const linkCls = `text-[#CFC4B0] transition-colors duration-200 hover:text-[#FFFDF8] ${focus}`;

export function SiteFooter() {
  const year = new Date().getFullYear();
  const hasContact = Object.values(COMPANY_CONTACT).some((v) => v.trim() !== '');

  return (
    <footer className="rounded-t-[32px] border-t border-[#FF6A00]/25 bg-[#14120F] text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        {/* closing row */}
        <div className="flex flex-col gap-6 border-b border-[#FFFDF8]/10 py-12 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-md font-display text-[26px] leading-[1.15] text-[#FFFDF8] sm:text-[32px]">
            Ready to answer every call?
          </p>
          <Link
            href="/register"
            className={`inline-flex h-12 w-fit items-center justify-center gap-2.5 rounded-full bg-[#FFFDF8] px-6 text-[15px] font-medium text-[#17150F] transition-[transform,background-color] duration-300 ic-spring hover:-translate-y-0.5 hover:bg-white active:scale-95 ${focus}`}
          >
            Create workspace
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* main grid */}
        <div className="grid gap-10 py-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <IndiaCallingLogo variant="dark" size="sm" />
            <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-[#CFC4B0]">
              AI voice agents that answer and follow up on calls for Indian businesses, in Indian languages.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {[
                { icon: ShieldCheck, text: 'Calling window enforced' },
                { icon: FileAudio, text: 'Every call recorded and logged' },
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
                  ['#how-it-works', 'How it works'],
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
                <li>
                  <a href="#industries" className={linkCls}>
                    Calling window and consent
                  </a>
                </li>
                <li>
                  <a href="#industries" className={linkCls}>
                    Call recording and logs
                  </a>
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
          <ul className="flex gap-2" aria-label="Billing">
            {['INR billing', 'GST invoices'].map((t) => (
              <li key={t} className="rounded-full border border-[#FFFDF8]/15 px-2.5 py-0.5 text-[#CFC4B0]">
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
