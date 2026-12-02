import { describe, it, expect } from 'vitest';
import { shouldSendDigest, buildDigest } from '@/checker/digest';

const s = (last: string | null) => ({ digest_hour: 8, timezone: 'America/New_York', last_digest_date: last });

describe('shouldSendDigest', () => {
  it('sends at 08:05 EST when nothing was sent today', () => {
    expect(shouldSendDigest(new Date('2026-12-02T13:05:00Z'), s(null))).toEqual({ send: true, localDate: '2026-12-02' });
  });

  it('does not send twice on the same local day', () => {
    expect(shouldSendDigest(new Date('2026-12-02T13:05:00Z'), s('2026-12-02')).send).toBe(false);
  });

  it('sends at 08:30 EDT in summer', () => {
    expect(shouldSendDigest(new Date('2026-07-01T12:30:00Z'), s(null))).toEqual({ send: true, localDate: '2026-07-01' });
  });

  it('does not send before the digest hour (07:30 EST)', () => {
    expect(shouldSendDigest(new Date('2026-12-02T12:30:00Z'), s(null)).send).toBe(false);
  });

  it('sends for a late run (11:00 EST) when the day has not been sent yet', () => {
    expect(shouldSendDigest(new Date('2026-12-02T16:00:00Z'), s(null)).send).toBe(true);
  });
});

describe('buildDigest', () => {
  const base = { priority: [], postingsByCompany: {}, portalChanges: [], unhealthy: [] };

  it('returns null when everything is empty', () => {
    expect(buildDigest(base)).toBeNull();
  });

  it('builds a subject with posting and change counts', () => {
    const d = buildDigest({
      ...base,
      postingsByCompany: { Acme: [{ title: 'Analyst', url: 'https://x/1' }] },
      portalChanges: [{ label: 'Portal', url: 'https://p', before: 'Closed', after: 'Open' }],
    });
    expect(d?.subject).toBe('Job digest – 1 new postings, 1 portal changes');
  });

  it('puts priority first, sorts companies by name, and lists unhealthy sources', () => {
    const d = buildDigest({
      priority: [{ kind: 'posting', title: 'Quant Intern', body: '', url: 'https://x/q' }],
      postingsByCompany: {
        Zeta: [{ title: 'Z role', url: 'https://x/z' }],
        Alpha: [{ title: 'A role', url: 'https://x/a' }],
      },
      portalChanges: [],
      unhealthy: [{ name: 'Broken Co', failures: 4 }],
    });
    const html = d!.html;
    expect(html.indexOf('Quant Intern')).toBeLessThan(html.indexOf('Alpha'));
    expect(html.indexOf('Alpha')).toBeLessThan(html.indexOf('Zeta'));
    expect(html).toContain('Broken Co');
    expect(html).toContain('4');
  });

  it('escapes HTML from titles', () => {
    const d = buildDigest({ ...base, postingsByCompany: { Acme: [{ title: '<script>x</script>', url: 'https://x' }] } });
    expect(d!.html).not.toContain('<script>x</script>');
    expect(d!.html).toContain('&lt;script&gt;');
  });
});
