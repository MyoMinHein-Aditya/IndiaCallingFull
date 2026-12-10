/** Per-minute call rates in rupees. Safe to import from client components. */

/** What a call placed now is billed at. */
export const CUSTOMER_RATE_PER_MIN = 6;
export const PREVIOUS_RATE_PER_MIN = 5;
export const HISTORICAL_RATE_PER_MIN = 3.5;
export const RATE_5_EFFECTIVE_DATE = new Date('2026-11-18T18:00:00+05:30');

/**
 * The rate a stored call is billed at: the one saved on it when it was placed,
 * so a price change never reprices earlier calls.
 */
export function resolveCallRate(createdAt: string | Date | null | undefined, storedRate: unknown): number {
  const rate = Number(storedRate) || 0;
  if (createdAt && new Date(createdAt) < RATE_5_EFFECTIVE_DATE) return rate || HISTORICAL_RATE_PER_MIN;
  // After that date a lower value is the old column default, not a price anyone was quoted.
  return rate ? Math.max(rate, PREVIOUS_RATE_PER_MIN) : CUSTOMER_RATE_PER_MIN;
}
