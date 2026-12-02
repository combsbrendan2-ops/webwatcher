import { fetchPostings, SourceError } from './sources';
import { matchKeywords } from './keywords';
import { extractMainText, hashText, diffSnippet, isPriorityPortalChange } from './portal';
import type { Alert, Company, FetchedPosting, Fetcher, Portal } from '@/lib/types';

export interface CheckerDb {
  listCompanies(): Promise<Company[]>;
  listPortals(): Promise<Portal[]>;
  listKeywords(): Promise<string[]>;
  /** ON CONFLICT DO NOTHING; returns only the rows actually inserted. */
  insertNewPostings(
    companyId: string,
    p: (FetchedPosting & { is_priority: boolean; is_baseline: boolean })[],
  ): Promise<{ id: string; title: string; url: string; is_priority: boolean }[]>;
  markBaseline(companyId: string): Promise<void>;
  recordCompanyResult(companyId: string, ok: boolean): Promise<void>;
  /**
   * `text` is the full normalized main text; it becomes the next run's "before" text.
   * `snippet` is set only when the content changed.
   */
  recordPortalResult(
    portalId: string,
    r: { ok: boolean; hash?: string; text?: string; snippet?: { before: string; after: string }; isPriority?: boolean },
  ): Promise<void>;
  /** Atomically marks unnotified priority rows as notified and returns them as alerts. */
  claimUnnotifiedPriority(): Promise<Alert[]>;
}

export interface Notifier {
  sendAlerts(alerts: Alert[]): Promise<void>;
}

export interface RunDeps {
  db: CheckerDb;
  fetcher: Fetcher;
  notifier: Notifier;
  now: () => Date;
  concurrency?: number;
  jitterMs?: () => number;
}

export interface RunSummary {
  companiesOk: number;
  companiesFailed: number;
  newPostings: number;
  portalChanges: number;
  alertsSent: number;
}

const randomJitter = () => Math.floor(Math.random() * 2000);

async function pool<T>(items: T[], concurrency: number, jitterMs: () => number, fn: (item: T) => Promise<void>) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await new Promise((r) => setTimeout(r, jitterMs()));
      await fn(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
}

export async function runCheck(deps: RunDeps): Promise<RunSummary> {
  const { db, fetcher, notifier } = deps;
  const concurrency = deps.concurrency ?? 4;
  const jitterMs = deps.jitterMs ?? randomJitter;

  const [companies, portals, keywords] = await Promise.all([db.listCompanies(), db.listPortals(), db.listKeywords()]);
  const summary: RunSummary = { companiesOk: 0, companiesFailed: 0, newPostings: 0, portalChanges: 0, alertsSent: 0 };

  const checkCompany = async (c: Company) => {
    try {
      const postings = await fetchPostings(c.source, fetcher);
      if (!c.baseline_done) {
        // First check: record everything as baseline, alert on nothing.
        await db.insertNewPostings(c.id, postings.map((p) => ({ ...p, is_priority: false, is_baseline: true })));
        await db.markBaseline(c.id);
      } else {
        const inserted = await db.insertNewPostings(
          c.id,
          postings.map((p) => ({
            ...p,
            is_priority: matchKeywords(p.title, keywords).length > 0,
            is_baseline: false,
          })),
        );
        summary.newPostings += inserted.length;
      }
      await db.recordCompanyResult(c.id, true);
      summary.companiesOk++;
    } catch {
      summary.companiesFailed++;
      await db.recordCompanyResult(c.id, false).catch(() => undefined);
    }
  };

  const checkPortal = async (p: Portal) => {
    try {
      const res = await fetcher(p.url);
      if (!res.ok) throw new SourceError(`HTTP ${res.status}`, res.status);
      const text = extractMainText(await res.text());
      const hash = hashText(text);
      if (p.last_hash === null) {
        await db.recordPortalResult(p.id, { ok: true, hash, text });
      } else if (hash === p.last_hash) {
        await db.recordPortalResult(p.id, { ok: true, hash, text });
      } else {
        const snippet = diffSnippet(p.last_snippet ?? '', text);
        await db.recordPortalResult(p.id, {
          ok: true, hash, text, snippet, isPriority: isPriorityPortalChange(text, keywords, p.last_snippet ?? undefined),
        });
        summary.portalChanges++;
      }
    } catch {
      await db.recordPortalResult(p.id, { ok: false }).catch(() => undefined);
    }
  };

  const tasks: (() => Promise<void>)[] = [
    ...companies.map((c) => () => checkCompany(c)),
    ...portals.map((p) => () => checkPortal(p)),
  ];
  await pool(tasks, concurrency, jitterMs, (task) => task());

  const alerts = await db.claimUnnotifiedPriority();
  if (alerts.length > 0) await notifier.sendAlerts(alerts);
  summary.alertsSent = alerts.length;
  return summary;
}
