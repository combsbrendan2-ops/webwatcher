import { describe, it, expect } from 'vitest';
import { runCheck, type CheckerDb, type Notifier } from '@/checker/run';
import { SourceError } from '@/checker/sources';
import type { Alert, Company, FetchedPosting, Fetcher, Portal } from '@/lib/types';

interface StoredPosting extends FetchedPosting { companyId: string; is_priority: boolean; is_baseline: boolean; notified: boolean }
interface StoredChange { portalId: string; before: string; after: string; is_priority: boolean; notified: boolean }

function makeFakeDb(opts: { companies: Company[]; portals?: Portal[]; keywords?: string[] }) {
  const companies = opts.companies.map((c) => ({ ...c }));
  const portals = (opts.portals ?? []).map((p) => ({ ...p }));
  const keywords = opts.keywords ?? [];
  const postings: StoredPosting[] = [];
  const changes: StoredChange[] = [];
  const companyResults: { id: string; ok: boolean }[] = [];
  const portalResults: { id: string; r: unknown }[] = [];
  const baselineMarked: string[] = [];

  const db: CheckerDb = {
    async listCompanies() { return companies; },
    async listPortals() { return portals; },
    async listKeywords() { return keywords; },
    async insertNewPostings(companyId, list) {
      const inserted: { id: string; title: string; url: string; is_priority: boolean }[] = [];
      for (const p of list) {
        if (postings.some((x) => x.companyId === companyId && x.externalId === p.externalId)) continue;
        const row: StoredPosting = { ...p, companyId, notified: false };
        postings.push(row);
        inserted.push({ id: `${companyId}:${p.externalId}`, title: p.title, url: p.url, is_priority: p.is_priority });
      }
      return inserted;
    },
    async markBaseline(companyId) { baselineMarked.push(companyId); },
    async recordCompanyResult(companyId, ok) { companyResults.push({ id: companyId, ok }); },
    async recordPortalResult(portalId, r) {
      portalResults.push({ id: portalId, r });
      const stored = portals.find((x) => x.id === portalId);
      if (stored && r.ok) { stored.last_hash = r.hash ?? stored.last_hash; stored.last_snippet = r.text ?? stored.last_snippet; }
      if (r.ok && r.snippet) changes.push({ portalId, before: r.snippet.before, after: r.snippet.after, is_priority: !!r.isPriority, notified: false });
    },
    // Synchronous selection + marking: atomic in the single-threaded fake, like the SQL UPDATE ... RETURNING.
    async claimUnnotifiedPriority(): Promise<Alert[]> {
      const alerts: Alert[] = [];
      for (const p of postings) if (p.is_priority && !p.notified) { p.notified = true; alerts.push({ kind: 'posting', title: p.title, body: '', url: p.url }); }
      for (const c of changes) if (c.is_priority && !c.notified) { c.notified = true; alerts.push({ kind: 'portal', title: 'Portal changed', body: c.after, url: '' }); }
      return alerts;
    },
  };
  return { db, postings, changes, companyResults, portalResults, baselineMarked, companies, portals };
}

function makeNotifier() {
  const sent: Alert[] = [];
  const notifier: Notifier = { async sendAlerts(alerts) { sent.push(...alerts); } };
  return { notifier, sent };
}

const greenhouseUrl = (slug: string) => `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`;
const jobsJson = (jobs: { id: number; title: string; url: string }[]) =>
  JSON.stringify({ jobs: jobs.map((j) => ({ id: j.id, title: j.title, location: { name: 'NYC' }, absolute_url: j.url })) });

function company(id: string, slug: string, baseline_done = false): Company {
  return {
    id, name: slug, careers_url: `https://boards.greenhouse.io/${slug}`,
    source: { type: 'greenhouse', feedUrl: greenhouseUrl(slug) },
    baseline_done, consecutive_failures: 0, last_checked_at: null, last_success_at: null,
  };
}

/** Fetcher that serves a mutable map of url → body (or a status). */
function routes(map: Record<string, { body: string; status?: number } | (() => never)>): Fetcher {
  return async (url) => {
    const r = map[url];
    if (!r) return new Response('not found', { status: 404 });
    if (typeof r === 'function') return r();
    return new Response(r.body, { status: r.status ?? 200, headers: { 'content-type': 'application/json' } });
  };
}

const deps = (db: CheckerDb, fetcher: Fetcher, notifier: Notifier) => ({
  db, fetcher, notifier, now: () => new Date('2026-12-02T13:00:00Z'), jitterMs: () => 0, concurrency: 4,
});

describe('runCheck', () => {
  it('baseline: first check stores postings silently and marks the company', async () => {
    const fake = makeFakeDb({ companies: [company('c1', 'acme')], keywords: ['quant'] });
    const fetcher = routes({ [greenhouseUrl('acme')]: { body: jobsJson([1, 2, 3, 4, 5].map((i) => ({ id: i, title: `Quant Trader ${i}`, url: `https://x/${i}` }))) } });
    const { notifier, sent } = makeNotifier();

    const summary = await runCheck(deps(fake.db, fetcher, notifier));

    expect(fake.postings).toHaveLength(5);
    expect(fake.postings.every((p) => p.is_baseline && !p.is_priority)).toBe(true);
    expect(fake.baselineMarked).toEqual(['c1']);
    expect(summary.alertsSent).toBe(0);
    expect(sent).toEqual([]);
  });

  it('a later priority posting produces one alert', async () => {
    const fake = makeFakeDb({ companies: [company('c1', 'acme', true)], keywords: ['quant'] });
    const body = jobsJson([{ id: 9, title: 'Quant Trader Intern', url: 'https://x/9' }]);
    const fetcher = routes({ [greenhouseUrl('acme')]: { body } });
    const { notifier, sent } = makeNotifier();

    const summary = await runCheck(deps(fake.db, fetcher, notifier));

    expect(summary.newPostings).toBe(1);
    expect(summary.alertsSent).toBe(1);
    expect(sent.map((a) => a.title)).toEqual(['Quant Trader Intern']);
  });

  it('keywords match the title only, not the location', async () => {
    const fake = makeFakeDb({ companies: [company('c1', 'acme', true)], keywords: ['nyc'] });
    const fetcher = routes({ [greenhouseUrl('acme')]: { body: jobsJson([{ id: 5, title: 'Office Manager', url: 'https://x/5' }]) } });
    const { notifier, sent } = makeNotifier();
    // jobsJson sets location to 'NYC', so this posting matches only through its location.
    const summary = await runCheck(deps(fake.db, fetcher, notifier));
    expect(summary.newPostings).toBe(1);
    expect(sent).toEqual([]);
  });

  it('a non-priority new posting is stored but not alerted', async () => {
    const fake = makeFakeDb({ companies: [company('c1', 'acme', true)], keywords: ['quant'] });
    const fetcher = routes({ [greenhouseUrl('acme')]: { body: jobsJson([{ id: 7, title: 'Office Manager', url: 'https://x/7' }]) } });
    const { notifier, sent } = makeNotifier();

    const summary = await runCheck(deps(fake.db, fetcher, notifier));

    expect(summary.newPostings).toBe(1);
    expect(summary.alertsSent).toBe(0);
    expect(sent).toEqual([]);
    expect(fake.postings).toHaveLength(1);
  });

  it('Review Focus 3: one failing source does not stop the others', async () => {
    const fake = makeFakeDb({ companies: [company('a', 'broken', true), company('b', 'good', true)] });
    const fetcher: Fetcher = async (url) => {
      if (url === greenhouseUrl('broken')) throw new SourceError('HTTP 500', 500);
      return new Response(jobsJson([{ id: 1, title: 'Analyst', url: 'https://x/1' }]), { status: 200 });
    };
    const { notifier } = makeNotifier();

    const summary = await runCheck(deps(fake.db, fetcher, notifier));

    expect(fake.companyResults).toEqual(expect.arrayContaining([{ id: 'a', ok: false }, { id: 'b', ok: true }]));
    expect(fake.postings.map((p) => p.companyId)).toEqual(['b']);
    expect(summary).toMatchObject({ companiesOk: 1, companiesFailed: 1 });
  });

  it('Review Focus 3: an HTML body where JSON is expected counts as a failure, not a crash', async () => {
    const fake = makeFakeDb({ companies: [company('a', 'acme', true)] });
    const fetcher = routes({ [greenhouseUrl('acme')]: { body: '<!doctype html><html>Blocked</html>' } });
    const { notifier } = makeNotifier();

    const summary = await runCheck(deps(fake.db, fetcher, notifier));

    expect(fake.companyResults).toEqual([{ id: 'a', ok: false }]);
    expect(summary.companiesFailed).toBe(1);
  });

  it('429 for one source counts as a failure for that source only', async () => {
    const fake = makeFakeDb({ companies: [company('a', 'limited', true), company('b', 'ok', true)] });
    const fetcher = routes({
      [greenhouseUrl('limited')]: { body: 'slow down', status: 429 },
      [greenhouseUrl('ok')]: { body: jobsJson([]) },
    });
    const { notifier } = makeNotifier();

    await runCheck(deps(fake.db, fetcher, notifier));

    expect(fake.companyResults).toEqual(expect.arrayContaining([{ id: 'a', ok: false }, { id: 'b', ok: true }]));
  });

  it('Review Focus 2: two overlapping runs send each priority alert exactly once', async () => {
    const fake = makeFakeDb({ companies: [company('c1', 'acme', true)], keywords: ['quant'] });
    const fetcher = routes({ [greenhouseUrl('acme')]: { body: jobsJson([{ id: 9, title: 'Quant Trader', url: 'https://x/9' }]) } });
    const { notifier, sent } = makeNotifier();

    await Promise.all([runCheck(deps(fake.db, fetcher, notifier)), runCheck(deps(fake.db, fetcher, notifier))]);

    expect(sent.filter((a) => a.title === 'Quant Trader')).toHaveLength(1);
  });

  describe('portals', () => {
    const portal = (last_hash: string | null, last_snippet: string | null = null): Portal =>
      ({ id: 'p1', label: 'Portal', url: 'https://portal.example.com', last_hash, last_snippet, changed_at: null, consecutive_failures: 0 });
    const page = (text: string) => `<html><body><main>${text}</main><footer>${Math.random()}</footer></body></html>`;

    it('first run stores a hash and records no change', async () => {
      const fake = makeFakeDb({ companies: [], portals: [portal(null)] });
      const fetcher = routes({ 'https://portal.example.com': { body: page('Check back later') } });
      const { notifier } = makeNotifier();

      const summary = await runCheck(deps(fake.db, fetcher, notifier));

      expect(summary.portalChanges).toBe(0);
      expect(fake.changes).toEqual([]);
      expect(fake.portalResults[0].r).toMatchObject({ ok: true });
    });

    it('a changed page records a change with snippet and alerts once when priority', async () => {
      const fake = makeFakeDb({ companies: [], portals: [portal('oldhash', 'Check back later')], keywords: [] });
      const fetcher = routes({ 'https://portal.example.com': { body: page('Applications are now accepting') } });
      const { notifier, sent } = makeNotifier();

      const first = await runCheck(deps(fake.db, fetcher, notifier));
      const second = await runCheck(deps(fake.db, fetcher, notifier));

      expect(first.portalChanges).toBe(1);
      expect(fake.changes[0]).toMatchObject({ is_priority: true });
      expect(fake.changes[0].after).toContain('now accepting');
      expect(sent.filter((a) => a.kind === 'portal')).toHaveLength(1);
      expect(second.portalChanges).toBe(0);
    });
  });
});
