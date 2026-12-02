'use server';

import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';
import { emailConfig, sendEmailToOwner } from '@/checker/email';

/** Sends one test email to the owner. */
export async function sendTestEmail(): Promise<{ ok: true; to: string } | { ok: false; error: string }> {
  const config = emailConfig();
  if (config.kind === 'none') return { ok: false, error: config.reason };
  try {
    const url = `${process.env.APP_URL ?? ''}/`;
    await sendEmailToOwner('Job Tracker test', `<p>Email alerts are working. <a href="${url}">Open Job Tracker</a></p>`, config);
    return { ok: true, to: config.to };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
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
