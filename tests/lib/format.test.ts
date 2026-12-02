import { describe, it, expect } from 'vitest';
import { daysUntil, formatDate, hostname, normalizeUrl, relativeDay, timeAgo } from '@/lib/format';

const now = new Date(2026, 11, 2, 12, 0, 0); // Dec 2 2026, local noon

describe('timeAgo', () => {
  it('buckets by unit', () => {
    expect(timeAgo(null, now)).toBe('Never');
    expect(timeAgo(new Date(now.getTime() - 10_000), now)).toBe('just now');
    expect(timeAgo(new Date(now.getTime() - 5 * 60_000), now)).toBe('5m ago');
    expect(timeAgo(new Date(now.getTime() - 3 * 3_600_000), now)).toBe('3h ago');
    expect(timeAgo(new Date(now.getTime() - 2 * 86_400_000), now)).toBe('2d ago');
    expect(timeAgo(new Date(2026, 9, 1), now)).toBe('Oct 1');
  });
});

describe('dates', () => {
  it('treats YYYY-MM-DD as a local calendar day', () => {
    expect(daysUntil('2026-12-02', now)).toBe(0);
    expect(daysUntil('2026-12-03', now)).toBe(1);
    expect(daysUntil('2026-11-30', now)).toBe(-2);
    expect(relativeDay('2026-12-03', now)).toBe('Tomorrow');
    expect(relativeDay('2026-12-09', now)).toBe('in 7 days');
    expect(relativeDay('2026-11-30', now)).toBe('2 days ago');
  });
  it('adds the year only when it differs', () => {
    expect(formatDate('2026-03-04', now)).toBe('Mar 4');
    expect(formatDate('2025-03-04', now)).toBe('Mar 4, 2025');
  });
});

describe('urls', () => {
  it('extracts a bare hostname', () => {
    expect(hostname('https://www.acme.com/jobs/1')).toBe('acme.com');
    expect(hostname('not a url')).toBe('not a url');
  });
  it('adds a scheme when missing', () => {
    expect(normalizeUrl('acme.com/jobs')).toBe('https://acme.com/jobs');
    expect(normalizeUrl('http://acme.com')).toBe('http://acme.com');
    expect(normalizeUrl('  ')).toBe('');
  });
});
