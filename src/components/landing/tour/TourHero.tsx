import React from 'react';
import { LinkButton } from '../LinkButton';
import { CALLING_WINDOW } from '../content/siteFacts';

/** First screen of the tour. `onFocus` brings it back into view for keyboard users. */
export function TourHero({ active, onFocus }: { active: boolean; onFocus: () => void }) {
  return (
    <div data-active={active} onFocus={onFocus} className="ic-tour-caption max-w-[32rem] py-12 text-ink lg:w-[42%]">
      <h1
        id="hero-title"
        className="font-poster text-[30px] font-semibold leading-[1.05] tracking-tight [font-stretch:125%] sm:text-[46px] lg:text-[54px]"
      >
        AI voice agents for Indian businesses.
      </h1>
      <p className="mt-4 max-w-md text-[15px] leading-relaxed text-stone-600 sm:text-[17px]">
        Outbound calls to your leads in Indian languages. Follow one working day up through the building, from{' '}
        {CALLING_WINDOW.label}.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <LinkButton href="/register" size="lg">
          Create workspace
        </LinkButton>
        <LinkButton href="/login" size="lg" variant="outline">
          Sign in
        </LinkButton>
      </div>
    </div>
  );
}
