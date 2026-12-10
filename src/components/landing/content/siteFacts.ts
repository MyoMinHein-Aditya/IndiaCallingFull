import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';
import { SUPPORTED_LANGUAGES } from '@/lib/services/providerCatalog';

/** Facts shown on the public pages. Change them here, not inside components. */

/** Starter plan price, rupees per billable minute. */
export const STARTER_RATE_INR = CUSTOMER_RATE_PER_MIN;

const EXAMPLE_CALL_SECONDS = 61;
/** Billed per started minute with a one minute minimum, as billingService does. */
const EXAMPLE_CALL_MINUTES = Math.max(1, Math.ceil(EXAMPLE_CALL_SECONDS / 60));

/** The worked billing example, shown in the building tour and under pricing. */
export const BILLING_EXAMPLE = {
  seconds: EXAMPLE_CALL_SECONDS,
  minutes: EXAMPLE_CALL_MINUTES,
  chargeInr: EXAMPLE_CALL_MINUTES * STARTER_RATE_INR,
} as const;

/** Outbound calls are only dispatched inside this window (IST, 24-hour clock). */
export const CALLING_WINDOW = { startHour: 9, endHour: 21, label: '9 am to 9 pm IST' } as const;

export const INDIAN_LANGUAGE_COUNT = SUPPORTED_LANGUAGES.filter((language) => language.region === 'India').length;
