import type { Alert } from '@/lib/types';

export interface DigestSettings {
  digest_hour: number;
  timezone: string;
  last_digest_date: string | null;
}

export interface DigestInput {
  priority: Alert[];
  postingsByCompany: Record<string, { title: string; url: string }[]>;
  portalChanges: { label: string; url: string; before: string; after: string }[];
  unhealthy: { name: string; failures: number }[];
}

function localParts(now: Date, timeZone: string): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

/** Sends at most once per local calendar day, at or after `digest_hour`. Safe for late or repeated hourly runs. */
export function shouldSendDigest(now: Date, s: DigestSettings): { send: boolean; localDate: string } {
  const { date, hour } = localParts(now, s.timezone);
  return { send: hour >= s.digest_hour && s.last_digest_date !== date, localDate: date };
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function buildDigest(input: DigestInput): { subject: string; html: string } | null {
  const companies = Object.keys(input.postingsByCompany).sort((a, b) => a.localeCompare(b));
  const postingCount = companies.reduce((n, c) => n + input.postingsByCompany[c].length, 0);
  const changeCount = input.portalChanges.length;

  if (input.priority.length + postingCount + changeCount + input.unhealthy.length === 0) return null;

  const section = (title: string, body: string) => (body ? `<h2>${escapeHtml(title)}</h2>${body}` : '');
  const priorityHtml = input.priority.length
    ? `<ul>${input.priority.map((a) => `<li><a href="${escapeHtml(a.url)}">${escapeHtml(a.title)}</a></li>`).join('')}</ul>`
    : '';
  const postingsHtml = companies
    .map((c) => `<h3>${escapeHtml(c)}</h3><ul>${input.postingsByCompany[c]
      .map((p) => `<li><a href="${escapeHtml(p.url)}">${escapeHtml(p.title)}</a></li>`).join('')}</ul>`)
    .join('');
  const changesHtml = input.portalChanges
    .map((c) => `<h3><a href="${escapeHtml(c.url)}">${escapeHtml(c.label)}</a></h3>
      <p>Before: ${escapeHtml(c.before)}</p><p>After: ${escapeHtml(c.after)}</p>`)
    .join('');
  const unhealthyHtml = input.unhealthy.length
    ? `<ul>${input.unhealthy.map((u) => `<li>${escapeHtml(u.name)} — ${u.failures} consecutive failures</li>`).join('')}</ul>`
    : '';

  return {
    subject: `Job digest – ${postingCount} new postings, ${changeCount} portal changes`,
    html:
      section('Priority', priorityHtml) +
      section('New postings', postingsHtml) +
      section('Portal changes', changesHtml) +
      section('Sources needing attention', unhealthyHtml),
  };
}
