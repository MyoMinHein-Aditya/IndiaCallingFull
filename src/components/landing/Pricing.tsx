import React from 'react';
import { Reveal } from '@/components/ui/Reveal';
import { Container } from './Container';
import { LinkButton } from './LinkButton';
import { SectionTitle } from './SectionTitle';
import { BILLING_EXAMPLE, STARTER_RATE_INR } from './content/siteFacts';

const PLAN_NAME = 'text-[15px] font-medium text-stone-600';
const PLAN_PRICE = 'mt-3 font-poster text-[40px] font-semibold leading-none tabular-nums [font-stretch:115%] sm:text-[52px]';

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-16 py-20 lg:py-28">
      <Container>
        <Reveal>
          <SectionTitle id="pricing-title">Two plans. Billed by the minute.</SectionTitle>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-stone-600">
            Both include agents and campaigns, transcripts, recordings when the voice engine returns one,
            calling-window checks and GST invoices.
          </p>
        </Reveal>

        <div className="mt-12 grid border-t border-stone-300 lg:grid-cols-2">
          <article className="flex flex-col items-start py-10 lg:pr-12">
            <h3 className={PLAN_NAME}>Starter</h3>
            <p className={PLAN_PRICE}>
              ₹{STARTER_RATE_INR}
              <span className="ml-2 text-[18px] font-normal text-stone-600">per minute</span>
            </p>
            <p className="mb-8 mt-4 max-w-sm text-[14px] text-stone-600">
              A {BILLING_EXAMPLE.seconds} second call bills as {BILLING_EXAMPLE.minutes} minutes: {BILLING_EXAMPLE.minutes} × ₹
              {STARTER_RATE_INR} = ₹{BILLING_EXAMPLE.chargeInr}.
            </p>
            <LinkButton href="/register" size="lg" className="mt-auto">
              Start on Starter
            </LinkButton>
          </article>

          <article className="flex flex-col items-start border-t border-stone-300 py-10 lg:border-l lg:border-t-0 lg:pl-12">
            <h3 className={PLAN_NAME}>Enterprise</h3>
            <p className={PLAN_PRICE}>Pay as you go</p>
            <p className="mb-8 mt-4 max-w-sm text-[14px] text-stone-600">
              Billed per minute, at a rate agreed for your workspace.
            </p>
            <LinkButton href="/register" size="lg" variant="outline" className="mt-auto">
              Set up Enterprise
            </LinkButton>
          </article>
        </div>
      </Container>
    </section>
  );
}
