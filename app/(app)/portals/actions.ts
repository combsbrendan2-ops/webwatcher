'use server';

import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';

export async function addPortal(label: string, url: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const cleanLabel = label.trim();
  if (!cleanLabel) return { ok: false, error: 'Label is required.' };
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return { ok: false, error: 'That is not a valid URL.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { ok: false, error: 'Use an http or https URL.' };
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('portals').insert({ label: cleanLabel, url: parsed.toString() });
  if (error) return { ok: false, error: error.message };
  revalidatePath('/portals');
  revalidatePath('/');
  return { ok: true };
}

export async function removePortal(id: string): Promise<void> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('portals').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/portals');
  revalidatePath('/');
}
