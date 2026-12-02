const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5m ago", "3h ago", "2d ago", then a short date. */
export function timeAgo(value: string | Date | null | undefined, now: Date = new Date()): string {
  if (!value) return 'Never';
  const date = typeof value === 'string' ? new Date(value) : value;
  const diff = now.getTime() - date.getTime();
  if (Number.isNaN(diff)) return '—';
  if (diff < MINUTE) return 'just now';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h ago`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}d ago`;
  return formatDate(date, now);
}

/** "Mar 4", or "Mar 4, 2025" when not in `now`'s year. Accepts YYYY-MM-DD as a local date. */
export function formatDate(value: string | Date, now: Date = new Date()): string {
  const date = typeof value === 'string' ? parseDay(value) : value;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

/** YYYY-MM-DD as local midnight (Date parses bare ISO dates as UTC, which shifts the day). */
export function parseDay(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
}

/** Whole calendar days from `now` until a YYYY-MM-DD date: 0 = today, negative = past. */
export function daysUntil(day: string, now: Date = new Date()): number {
  const target = parseDay(day);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / DAY);
}

/** "Today", "Tomorrow", "in 5 days", "2 days ago". */
export function relativeDay(day: string, now: Date = new Date()): string {
  const d = daysUntil(day, now);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
}

/** Hostname without "www.", or the input if it isn't a URL. */
export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Prefixes https:// when a link was typed without a scheme. */
export function normalizeUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return s;
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`;
}
