import { createClient } from '@supabase/supabase-js';
import type { Alert, Company, Portal, SourceConfig } from '@/lib/types';
import type { CheckerDb } from './run';

export function createServiceDb(): CheckerDb {
  const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

  const check = <T>(res: { data: T | null; error: { message: string } | null }): T => {
    if (res.error) throw new Error(res.error.message);
    return res.data as T;
  };

  return {
    async listCompanies() {
      const rows = check(await sb.from('companies').select('*'));
      return rows.map((r: Record<string, unknown>) => ({ ...r, source: r.source as SourceConfig })) as Company[];
    },
    async listPortals() {
      return check(await sb.from('portals').select('*')) as Portal[];
    },
    async listKeywords() {
      const rows = check(await sb.from('keywords').select('term'));
      return rows.map((r: { term: string }) => r.term);
    },
    async insertNewPostings(companyId, list) {
      if (list.length === 0) return [];
      return check(
        await sb
          .from('postings')
          .upsert(
            list.map((p) => ({
              company_id: companyId,
              external_id: p.externalId,
              title: p.title,
              location: p.location ?? null,
              url: p.url,
              is_priority: p.is_priority,
              is_baseline: p.is_baseline,
            })),
            { onConflict: 'company_id,external_id', ignoreDuplicates: true },
          )
          .select('id, title, url, is_priority'),
      );
    },
    async markBaseline(companyId) {
      check(await sb.from('companies').update({ baseline_done: true }).eq('id', companyId).select());
    },
    async recordCompanyResult(companyId, ok) {
      const cur = check<{ consecutive_failures: number }>(await sb.from('companies').select('consecutive_failures').eq('id', companyId).single());
      const now = new Date().toISOString();
      check(
        await sb
          .from('companies')
          .update({
            consecutive_failures: ok ? 0 : cur.consecutive_failures + 1,
            last_checked_at: now,
            ...(ok ? { last_success_at: now } : {}),
          })
          .eq('id', companyId)
          .select(),
      );
    },
    async recordPortalResult(portalId, r) {
      const now = new Date().toISOString();
      if (!r.ok) {
        const cur = check<{ consecutive_failures: number }>(await sb.from('portals').select('consecutive_failures').eq('id', portalId).single());
        check(await sb.from('portals').update({ consecutive_failures: cur.consecutive_failures + 1, last_checked_at: now }).eq('id', portalId).select());
        return;
      }
      check(
        await sb
          .from('portals')
          .update({
            consecutive_failures: 0,
            last_checked_at: now,
            last_hash: r.hash ?? null,
            ...(r.text !== undefined ? { last_snippet: r.text } : {}),
            ...(r.snippet ? { changed_at: now } : {}),
          })
          .eq('id', portalId)
          .select(),
      );
      if (r.snippet) {
        check(
          await sb.from('portal_changes').insert({
            portal_id: portalId,
            before_snippet: r.snippet.before,
            after_snippet: r.snippet.after,
            is_priority: !!r.isPriority,
          }).select(),
        );
      }
    },
    async claimUnnotifiedPriority(): Promise<Alert[]> {
      const rows = check(await sb.rpc('claim_priority_alerts'));
      return (rows as { kind: 'posting' | 'portal'; title: string; body: string; url: string }[]).map((r) => ({
        kind: r.kind, title: r.title, body: r.body, url: r.url,
      }));
    },
  };
}

/** Push subscription store for the checker's notifier (service role). */
export function createPushSubStore() {
  const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  return {
    async listSubs() {
      const { data, error } = await sb.from('push_subscriptions').select('endpoint, p256dh, auth');
      if (error) throw new Error(error.message);
      return (data ?? []).map((s) => ({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }));
    },
    async deleteSub(endpoint: string) {
      const { error } = await sb.from('push_subscriptions').delete().eq('endpoint', endpoint);
      if (error) throw new Error(error.message);
    },
  };
}
