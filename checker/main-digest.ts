import { createClient } from '@supabase/supabase-js';
import { shouldSendDigest, buildDigest, type DigestSettings } from './digest';
import { sendEmailToOwner } from './notify';
import type { Alert } from '@/lib/types';
import { UNHEALTHY_AT } from '@/lib/health';

const WINDOW_MS = 24 * 60 * 60 * 1000;

// Joined relations come back as an object or a one-element array depending on the FK; normalize.
const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

async function main() {
  const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const now = new Date();

  const { data: settings, error: sErr } = await sb.from('settings').select('digest_hour, timezone, last_digest_date').eq('id', 1).single();
  if (sErr) throw new Error(sErr.message);
  const decision = shouldSendDigest(now, settings as DigestSettings);
  if (!decision.send) {
    console.log(`digest: not due (local date ${decision.localDate})`);
    return;
  }

  const since = new Date(now.getTime() - WINDOW_MS).toISOString();

  const { data: postings, error: pErr } = await sb
    .from('postings')
    .select('title, url, is_priority, companies(name)')
    .eq('is_baseline', false)
    .gte('first_seen_at', since);
  if (pErr) throw new Error(pErr.message);

  const priority: Alert[] = [];
  const postingsByCompany: Record<string, { title: string; url: string }[]> = {};
  for (const p of postings ?? []) {
    const name = one(p.companies as unknown as { name: string } | { name: string }[] | null)?.name ?? 'Unknown company';
    if (p.is_priority) priority.push({ kind: 'posting', title: p.title, body: name, url: p.url });
    (postingsByCompany[name] ??= []).push({ title: p.title, url: p.url });
  }

  const { data: changes, error: cErr } = await sb
    .from('portal_changes')
    .select('before_snippet, after_snippet, portals(label, url)')
    .gte('changed_at', since);
  if (cErr) throw new Error(cErr.message);
  const portalChanges = (changes ?? []).map((c) => {
    const portal = one(c.portals as never) as { label: string; url: string } | undefined;
    return { label: portal?.label ?? 'Portal', url: portal?.url ?? '', before: c.before_snippet, after: c.after_snippet };
  });

  const { data: companiesBad } = await sb.from('companies').select('name, consecutive_failures').gte('consecutive_failures', UNHEALTHY_AT);
  const { data: portalsBad } = await sb.from('portals').select('label, consecutive_failures').gte('consecutive_failures', UNHEALTHY_AT);
  const unhealthy = [
    ...(companiesBad ?? []).map((c) => ({ name: c.name, failures: c.consecutive_failures })),
    ...(portalsBad ?? []).map((p) => ({ name: `Portal: ${p.label}`, failures: p.consecutive_failures })),
  ];

  const digest = buildDigest({ priority, postingsByCompany, portalChanges, unhealthy });
  if (digest) await sendEmailToOwner(digest.subject, digest.html);
  console.log(`digest: ${digest ? 'sent' : 'empty, nothing sent'} for ${decision.localDate}`);

  // Recorded either way, so one day never produces two digests.
  const { error: uErr } = await sb.from('settings').update({ last_digest_date: decision.localDate }).eq('id', 1);
  if (uErr) throw new Error(uErr.message);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
