import { getServerSupabase } from '@/lib/supabase/server';
import type { ApplicationRow } from '@/lib/types';
import Grid from './Grid';

export const dynamic = 'force-dynamic';

export default async function ApplicationsPage() {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase
    .from('applications')
    .select('id, company, role, category, location, link, status, applied_on, deadline, contact, next_step, notes')
    .order('created_at', { ascending: true });
  if (error) return <p className="text-red-600">Could not load applications: {error.message}</p>;
  return <Grid initialRows={(data ?? []) as (ApplicationRow & { id: string })[]} />;
}
