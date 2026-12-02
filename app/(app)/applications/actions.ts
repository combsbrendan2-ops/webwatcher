'use server';

import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';
import { APPLICATION_STATUSES, type ApplicationRow } from '@/lib/types';
import { normalizeUrl } from '@/lib/format';

type Patch = Partial<Omit<ApplicationRow, 'id'>>;
type SavedRow = ApplicationRow & { id: string };

const COLUMNS = 'id, company, role, category, location, link, status, applied_on, deadline, contact, next_step, notes';
const EDITABLE = new Set(['company', 'role', 'category', 'location', 'link', 'status', 'applied_on', 'deadline', 'contact', 'next_step', 'notes']);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Keeps only known columns with valid values, so a client can't write arbitrary fields. */
function clean(patch: Patch): Patch {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (!EDITABLE.has(k)) continue;
    if (k === 'status') {
      if (!(APPLICATION_STATUSES as readonly string[]).includes(String(v))) throw new Error(`Unknown status "${v}".`);
      out[k] = v;
    } else if (k === 'applied_on' || k === 'deadline') {
      if (v !== null && v !== '' && !DAY.test(String(v))) throw new Error(`Invalid date "${v}".`);
      out[k] = v || null;
    } else if (k === 'link') {
      out[k] = normalizeUrl(String(v ?? ''));
    } else {
      out[k] = String(v ?? '').trim();
    }
  }
  return out as Patch;
}

export async function createApplication(partial: Patch = {}): Promise<SavedRow> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from('applications')
    .insert({ status: 'not_started', ...clean(partial) })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  revalidatePath('/applications');
  revalidatePath('/');
  return data as SavedRow;
}

export async function updateApplication(id: string, patch: Patch): Promise<Patch> {
  const values = clean(patch);
  const supabase = await getServerSupabase();
  const { error } = await supabase
    .from('applications')
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/');
  return values;
}

export async function deleteApplication(id: string): Promise<void> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('applications').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/applications');
  revalidatePath('/');
}

export async function importApplications(rows: Patch[]): Promise<SavedRow[]> {
  if (rows.length === 0) return [];
  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from('applications')
    .insert(rows.map((r) => ({ status: 'not_started', ...clean(r) })))
    .select(COLUMNS);
  if (error) throw new Error(error.message);
  revalidatePath('/applications');
  revalidatePath('/');
  return (data ?? []) as SavedRow[];
}
