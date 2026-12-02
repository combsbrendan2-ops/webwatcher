'use server';

import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';
import type { ApplicationRow } from '@/lib/types';

type Patch = Partial<Omit<ApplicationRow, 'id'>>;

export async function createApplication(partial: Patch = {}): Promise<ApplicationRow> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from('applications')
    .insert({ status: 'not_started', ...partial })
    .select()
    .single();
  if (error) throw new Error(error.message);
  revalidatePath('/applications');
  return data as ApplicationRow;
}

export async function updateApplication(id: string, patch: Patch): Promise<void> {
  const supabase = await getServerSupabase();
  const { error } = await supabase
    .from('applications')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteApplication(id: string): Promise<void> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('applications').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/applications');
}

export async function importApplications(rows: Patch[]): Promise<number> {
  if (rows.length === 0) return 0;
  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from('applications')
    .insert(rows.map((r) => ({ status: 'not_started', ...r })))
    .select('id');
  if (error) throw new Error(error.message);
  revalidatePath('/applications');
  return data?.length ?? 0;
}
