'use server';

import { getServerSupabase } from '@/lib/supabase/server';
import { createEnvNotifier, type PushSub } from '@/checker/notify';

/** Sends one test push to every subscribed device, plus one test email. */
export async function sendTestNotification(): Promise<{ ok: true; subs: number } | { ok: false; error: string }> {
  const supabase = await getServerSupabase();
  const { data: subs, error } = await supabase.from('push_subscriptions').select('endpoint, p256dh, auth');
  if (error) return { ok: false, error: error.message };

  const list: PushSub[] = (subs ?? []).map((s) => ({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }));
  const notifier = createEnvNotifier(
    async () => list,
    async (endpoint) => {
      await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
    },
  );
  await notifier.sendAlerts([
    { kind: 'posting', title: 'Test notification', body: 'Push and email are working.', url: `${process.env.APP_URL}/applications` },
  ]);
  return { ok: true, subs: list.length };
}

export async function setKeywords(terms: string[]): Promise<void> {
  const clean = Array.from(new Set(terms.map((t) => t.trim().toLowerCase()).filter(Boolean)));
  const supabase = await getServerSupabase();
  const { error: delErr } = await supabase.from('keywords').delete().not('id', 'is', null);
  if (delErr) throw new Error(delErr.message);
  if (clean.length > 0) {
    const { error } = await supabase.from('keywords').insert(clean.map((term) => ({ term })));
    if (error) throw new Error(error.message);
  }
}

export async function setDigestHour(hour: number): Promise<void> {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('Hour must be 0–23.');
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('settings').update({ digest_hour: hour }).eq('id', 1);
  if (error) throw new Error(error.message);
}
