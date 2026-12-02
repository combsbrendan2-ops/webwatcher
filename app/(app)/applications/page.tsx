import type { Metadata } from 'next';
import { getServerSupabase } from '@/lib/supabase/server';
import { APPLICATION_STATUSES, type ApplicationRow, type ApplicationStatus } from '@/lib/types';
import Grid from './Grid';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Applications' };

const APPLICATION_COLUMNS = 'id, company, role, category, location, link, status, applied_on, deadline, contact, next_step, notes';

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ status?: string; new?: string }> }) {
  const params = await searchParams;
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.from('applications').select(APPLICATION_COLUMNS).order('created_at', { ascending: true });
  if (error) throw new Error(`Could not load applications: ${error.message}`);
  const status = (APPLICATION_STATUSES as readonly string[]).includes(params.status ?? '') ? (params.status as ApplicationStatus) : '';
  return <Grid initialRows={(data ?? []) as (ApplicationRow & { id: string })[]} initialStatus={status} autoCreate={params.new === '1'} />;
}
