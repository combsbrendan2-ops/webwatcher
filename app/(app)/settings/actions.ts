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
