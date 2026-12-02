'use server';

import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';
import { setVapidDetails, sendNotification } from 'web-push';
import { createNotifier, type PushSub } from '@/checker/notify';
import { sendEmailToOwner } from '@/checker/email';

/** Sends one test email and one test push to every subscribed device; reports each separately. */
export async function sendTestNotification(): Promise<
  { ok: true; subs: number; pushError?: string; emailError?: string } | { ok: false; error: string }
> {
  const supabase = await getServerSupabase();
  const { data: subs, error } = await supabase.from('push_subscriptions').select('endpoint, p256dh, auth');
  if (error) return { ok: false, error: error.message };
  const list: PushSub[] = (subs ?? []).map((s) => ({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }));
  const url = `${process.env.APP_URL ?? ''}/`;

  let emailError: string | undefined;
  try {
    await sendEmailToOwner('Job Tracker test', `<p>Email alerts are working. <a href="${url}">Open Job Tracker</a></p>`);
  } catch (e) {
    emailError = (e as Error).message;
  }

  let pushError: string | undefined;
  if (list.length > 0) {
    try {
      const { VAPID_SUBJECT, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
      if (!VAPID_SUBJECT || !NEXT_PUBLIC_VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) throw new Error('VAPID keys are not set.');
      setVapidDetails(VAPID_SUBJECT, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
      // Email already went out above; this notifier only does push.
      await createNotifier({
        sendEmail: async () => {},
        sendPush: async (sub, payload) => { await sendNotification(sub, payload); },
        listSubs: async () => list,
        deleteSub: async (endpoint) => { await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint); },
      }).sendAlerts([{ kind: 'posting', title: 'Test notification', body: 'Push notifications are working.', url }]);
    } catch (e) {
      pushError = (e as Error).message;
    }
  }
  return { ok: true, subs: list.length, emailError, pushError };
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
  revalidatePath('/settings');
}

export async function setDigestSchedule(hour: number, timezone: string): Promise<void> {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('Hour must be 0–23.');
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    throw new Error(`Unknown time zone "${timezone}".`);
  }
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('settings').update({ digest_hour: hour, timezone }).eq('id', 1);
  if (error) throw new Error(error.message);
}
