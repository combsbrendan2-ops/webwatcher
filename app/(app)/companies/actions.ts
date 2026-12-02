'use server';

import { revalidatePath } from 'next/cache';
import { getServerSupabase } from '@/lib/supabase/server';
import { addCompanyWith, type AddCompanyResult } from './logic';
import type { Fetcher } from '@/lib/types';

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const fetcher: Fetcher = (url, init) =>
  fetch(url, {
    ...init,
    headers: { 'user-agent': USER_AGENT, ...(init?.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(20_000),
  });

export async function addCompany(name: string, careersUrl: string): Promise<AddCompanyResult> {
  const supabase = await getServerSupabase();
  const result = await addCompanyWith(
    {
      fetcher,
      saveCompany: async (row) => {
        const { error } = await supabase.from('companies').insert(row);
        if (error) throw new Error(error.message);
      },
    },
    name,
    careersUrl,
  );
  revalidatePath('/companies');
  revalidatePath('/');
  return result;
}

export async function removeCompany(id: string): Promise<void> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.from('companies').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/companies');
  revalidatePath('/');
}
