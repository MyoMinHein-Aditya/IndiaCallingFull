/**
 * Centralized Date, Time, and Timezone Utility for India Calling
 * 
 * Canonical Strategy:
 * 1. Storage: All absolute timestamps stored in PostgreSQL are UTC (timestamptz).
 * 2. Serialization: APIs serialize timestamps to canonical ISO-8601 with timezone indicator ('Z' or explicit offset).
 * 3. Display: All timestamps presented to users must be formatted in the Organization's timezone
 *    (defaulting to 'Asia/Kolkata' for Indian business context).
 * 4. Never manually apply +5:30 offsets to timestamps that already contain offset metadata.
 * 5. Handle SSR and Browser hydration consistently by explicitly passing the timezone.
 */

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export interface FormatDateTimeOptions {
  timeZone?: string;
  includeTime?: boolean;
  includeSeconds?: boolean;
  format?: 'short' | 'medium' | 'long' | 'numeric' | 'relative';
  fallback?: string;
}

/**
 * Safely parses any date input (ISO string, Unix seconds, Unix ms, Date object)
 * into a valid JavaScript Date object, or returns null if invalid.
 */
export function safeParseDate(input: unknown): Date | null {
  if (input === null || input === undefined || input === '') {
    return null;
  }

  if (input instanceof Date) {
    return isNaN(input.getTime()) ? null : input;
  }

  // Handle Unix seconds (10 digits) vs Unix milliseconds (13 digits)
  if (typeof input === 'number') {
    // If it's roughly before year 2000 in ms (< 946684800000), it's likely unix seconds
    const ms = input < 10000000000 ? input * 1000 : input;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;

    // Check if numeric string
    if (/^\d+$/.test(trimmed)) {
      const num = parseInt(trimmed, 10);
      const ms = num < 10000000000 ? num * 1000 : num;
      const d = new Date(ms);
      return isNaN(d.getTime()) ? null : d;
    }

    // Standard ISO string or SQL timestamp string
    // e.g. "2026-11-24 11:35:02+00" or "2026-11-24T11:35:02.000Z"
    let normalized = trimmed;
    if (trimmed.includes(' ') && !trimmed.includes('T')) {
      // Postgres format like "2026-11-24 11:35:02+00" -> replace space with T
      normalized = trimmed.replace(' ', 'T');
    }

    // Fix Postgres +00 / -05 offsets missing minutes: +00 -> +00:00
    if (/([+-]\d{2})$/.test(normalized)) {
      normalized = `${normalized}:00`;
    }

    const d = new Date(normalized);
    if (!isNaN(d.getTime())) {
      return d;
    }
  }

  return null;
}

/**
 * Formats a date in the organization's timezone (defaults to Asia/Kolkata).
 * Consistent between SSR and client-side rendering.
 */
export function formatInOrgTimezone(
  input: unknown,
  options: Intl.DateTimeFormatOptions = {},
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const date = safeParseDate(input);
  if (!date) return '-';

  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone,
      ...options,
    }).format(date);
  } catch (err) {
    // Fallback if Intl fails with unexpected timezone
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: DEFAULT_TIMEZONE,
        ...options,
      }).format(date);
    } catch {
      return date.toLocaleString('en-IN');
    }
  }
}

/**
 * Formats date and time: e.g. "24/11/2026, 05:05:02 pm" or "24 Nov 2026, 05:05 pm"
 */
export function formatEventDateTime(
  input: unknown,
  includeSeconds: boolean = false,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const date = safeParseDate(input);
  if (!date) return '—';

  return formatInOrgTimezone(
    date,
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: includeSeconds ? '2-digit' : undefined,
      hour12: true,
    },
    timeZone
  );
}

/**
 * Formats numeric date and time: e.g. "24/11/2026, 05:05:02 pm" (matching India standard format)
 */
export function formatNumericDateTime(
  input: unknown,
  includeSeconds: boolean = true,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const date = safeParseDate(input);
  if (!date) return '—';

  return formatInOrgTimezone(
    date,
    {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: includeSeconds ? '2-digit' : undefined,
      hour12: true,
    },
    timeZone
  );
}

/**
 * Formats date only: e.g. "24 Nov 2026"
 */
export function formatEventDate(
  input: unknown,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const date = safeParseDate(input);
  if (!date) return '—';

  return formatInOrgTimezone(
    date,
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    },
    timeZone
  );
}

/**
 * Formats time only: e.g. "05:05 pm" or "05:05:02 pm"
 */
export function formatEventTime(
  input: unknown,
  includeSeconds: boolean = false,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const date = safeParseDate(input);
  if (!date) return '—';

  return formatInOrgTimezone(
    date,
    {
      hour: '2-digit',
      minute: '2-digit',
      second: includeSeconds ? '2-digit' : undefined,
      hour12: true,
    },
    timeZone
  );
}

/**
 * Returns a relative time string (e.g. "2 mins ago", "1 hour ago", "Yesterday")
 * calculated against the target timezone.
 */
export function formatRelativeTime(
  input: unknown,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const date = safeParseDate(input);
  if (!date) return '—';

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 45) return 'Just now';
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;

  return formatEventDate(date, timeZone);
}

/**
 * Converts any date into a string value formatted for `<input type="datetime-local">`
 * ("YYYY-MM-DDTHH:mm") IN THE TARGET TIMEZONE (e.g. Asia/Kolkata),
 * preventing unwanted shifting between UTC and browser timezone.
 */
export function toDatetimeLocalValue(
  input: unknown,
  timeZone: string = DEFAULT_TIMEZONE
): string {
  const date = safeParseDate(input);
  if (!date) return '';

  // Use Intl to format parts in the target timezone
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const getPart = (type: string) => parts.find(p => p.type === type)?.value || '00';
  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  const hour = getPart('hour');
  const minute = getPart('minute');

  return `${year}-${month}-${day}T${hour}:${minute}`;
}

/**
 * Parses the string from `<input type="datetime-local">` ("YYYY-MM-DDTHH:mm")
 * assuming it was picked in the specified target timezone (Asia/Kolkata),
 * and converts it to a standard canonical UTC ISO-8601 string ("...Z").
 */
export function parseFromDatetimeLocal(
  inputValue: string,
  timeZone: string = DEFAULT_TIMEZONE
): string | null {
  if (!inputValue || !inputValue.includes('T')) return null;

  const [datePart, timePart] = inputValue.split('T');
  if (!datePart || !timePart) return null;

  const [yearStr, monthStr, dayStr] = datePart.split('-');
  const [hourStr, minStr] = timePart.split(':');

  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);
  const hour = parseInt(hourStr, 10);
  const minute = parseInt(minStr, 10);

  if (isNaN(year) || isNaN(month) || isNaN(day) || isNaN(hour) || isNaN(minute)) {
    return null;
  }

  // If timezone is Asia/Kolkata, standard offset is UTC+05:30 (India has no DST)
  if (timeZone === 'Asia/Kolkata') {
    const utcMs = Date.UTC(year, month, day, hour, minute, 0) - (5 * 60 + 30) * 60 * 1000;
    return new Date(utcMs).toISOString();
  }

  // General fallback for arbitrary timezones using standard offset calculation
  const roughUtc = new Date(Date.UTC(year, month, day, hour, minute, 0));
  const tzFormatted = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(roughUtc);

  const getPart = (type: string) => parseInt(tzFormatted.find(p => p.type === type)?.value || '0', 10);
  const tzYear = getPart('year');
  const tzMonth = getPart('month') - 1;
  const tzDay = getPart('day');
  const tzHour = getPart('hour');
  const tzMin = getPart('minute');

  const tzAsUtcMs = Date.UTC(tzYear, tzMonth, tzDay, tzHour, tzMin, 0);
  const diffMs = tzAsUtcMs - roughUtc.getTime();
  const actualUtcMs = Date.UTC(year, month, day, hour, minute, 0) - diffMs;

  return new Date(actualUtcMs).toISOString();
}

/**
 * Resolves the most accurate and specific timestamp for a call/event.
 * Priority: start_time -> call_started_at -> created_at.
 * Never substitutes the current time when no timestamp is available.
 */
export function resolveEventTimestamp(event: {
  start_time?: unknown;
  call_started_at?: unknown;
  created_at?: unknown;
  end_time?: unknown;
  call_ended_at?: unknown;
}): Date | null {
  if (!event) return null;
  return (
    safeParseDate(event.start_time) ||
    safeParseDate(event.call_started_at) ||
    safeParseDate(event.created_at) ||
    null
  );
}

/**
 * Returns formatted duration string from seconds, e.g. "99s" or "1m 39s"
 */
export function formatDurationSeconds(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || isNaN(seconds)) return '0s';
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}
