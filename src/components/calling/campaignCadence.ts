const DAY_SHORT: Record<string, string> = {
  MONDAY: 'Mon', TUESDAY: 'Tue', WEDNESDAY: 'Wed', THURSDAY: 'Thu', FRIDAY: 'Fri', SATURDAY: 'Sat', SUNDAY: 'Sun',
};

/** Plain-language cadence, e.g. "Retry up to 2 times, 30 minutes apart, between 09:00 and 19:00 IST". */
export function describeCadence(opts: {
  maxAttempts?: number | null;
  retryDelayMinutes?: number | null;
  start?: string | null;
  end?: string | null;
  retryOnUnanswered?: boolean | null;
  retryOnBusy?: boolean | null;
  days?: string[] | null;
}): string {
  const attempts = Math.max(1, Number(opts.maxAttempts) || 1);
  const retries = attempts - 1;
  const start = (opts.start || '09:00').slice(0, 5);
  const end = (opts.end || '19:00').slice(0, 5);
  const delay = Number(opts.retryDelayMinutes) || 0;
  const delayText = delay >= 60 && delay % 60 === 0 ? `${delay / 60} hour${delay === 60 ? '' : 's'}` : `${delay} minutes`;
  const reasons = [opts.retryOnUnanswered !== false ? 'no answer' : null, opts.retryOnBusy !== false ? 'busy' : null].filter(Boolean);
  let text =
    retries <= 0 || reasons.length === 0
      ? `One attempt per contact, between ${start} and ${end} IST`
      : `Retry up to ${retries} time${retries === 1 ? '' : 's'} on ${reasons.join(' or ')}, ${delayText} apart, between ${start} and ${end} IST`;
  const days = (opts.days || []).filter(Boolean);
  if (days.length > 0 && days.length < 7) text += `, ${days.map((d) => DAY_SHORT[String(d).toUpperCase()] || d).join(', ')}`;
  return text;
}


/** Statutory TRAI window enforced by the server: 09:00 to 21:00 IST. */
export function getIstWindowState(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const time = `${String(ist.getUTCHours()).padStart(2, '0')}:${String(ist.getUTCMinutes()).padStart(2, '0')}`;
  return { open: mins >= 540 && mins <= 1260, time, opensTomorrow: mins > 1260 };
}
