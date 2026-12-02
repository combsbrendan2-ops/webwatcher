import Link from 'next/link';
import type { Metadata } from 'next';
import { Building2, ExternalLink, Flame, Inbox, Trash2 } from 'lucide-react';
import { getServerSupabase } from '@/lib/supabase/server';
import { hostname, timeAgo } from '@/lib/format';
import { UNHEALTHY_AT } from '@/lib/health';
import { cn } from '@/lib/cn';
import { Card, CardHeader } from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import Badge from '@/components/ui/Badge';
import HealthDot from '@/components/ui/HealthDot';
import ConfirmButton from '@/components/ui/ConfirmButton';
import AddCompanyForm from './AddCompanyForm';
import AddToApplications from './AddToApplications';
import { removeCompany } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Watchlist' };

const SOURCE_LABELS: Record<string, string> = {
  greenhouse: 'Greenhouse', lever: 'Lever', ashby: 'Ashby', smartrecruiters: 'SmartRecruiters', workday: 'Workday', generic: 'Web page',
};

const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<{ filter?: string; company?: string }> }) {
  const { filter, company: companyFilter } = await searchParams;
  const priorityOnly = filter === 'priority';
  const supabase = await getServerSupabase();

  let postingsQuery = supabase
    .from('postings')
    .select('id, title, location, url, is_priority, first_seen_at, company_id, companies(name)')
    .eq('is_baseline', false)
    .order('first_seen_at', { ascending: false })
    .limit(150);
  if (priorityOnly) postingsQuery = postingsQuery.eq('is_priority', true);
  if (companyFilter) postingsQuery = postingsQuery.eq('company_id', companyFilter);

  const [{ data: companies, error }, { data: postings }, { data: tracked }, { data: counts }] = await Promise.all([
    supabase.from('companies').select('id, name, careers_url, source, baseline_done, last_checked_at, consecutive_failures').order('name'),
    postingsQuery,
    supabase.from('applications').select('link'),
    supabase.from('postings').select('company_id').eq('is_baseline', false),
  ]);
  if (error) throw new Error(`Could not load the watchlist: ${error.message}`);

  const trackedLinks = new Set((tracked ?? []).map((t) => t.link).filter(Boolean));
  const newCount = new Map<string, number>();
  for (const p of counts ?? []) newCount.set(p.company_id, (newCount.get(p.company_id) ?? 0) + 1);
  const list = companies ?? [];
  const selected = list.find((c) => c.id === companyFilter);

  const tabHref = (f?: string) => {
    const q = new URLSearchParams();
    if (f) q.set('filter', f);
    if (companyFilter) q.set('company', companyFilter);
    const s = q.toString();
    return `/companies${s ? `?${s}` : ''}`;
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Watchlist"
        description="Companies checked every few minutes for new postings. Keyword matches alert you right away."
      />

      <Card>
        <CardHeader title="Add a company" description="Paste a careers URL. Greenhouse, Lever, Ashby, SmartRecruiters and Workday are read from their job feeds; any other page is scanned for job links." />
        <div className="p-5"><AddCompanyForm /></div>
      </Card>

      <Card>
        <CardHeader title="Companies" description={`${list.length} watched`} />
        {list.length === 0 ? (
          <EmptyState icon={<Building2 className="size-5" />} title="No companies yet" description="Add a company above to start watching its careers page." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-bg-subtle text-left text-xs text-fg-muted">
                  <th scope="col" className="px-5 py-2.5 font-medium">Company</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Source</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">New postings</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                  <th scope="col" className="px-3 py-2.5 font-medium"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.map((c) => {
                  const bad = c.consecutive_failures >= UNHEALTHY_AT;
                  const type = (c.source as { type: string }).type;
                  const n = newCount.get(c.id) ?? 0;
                  return (
                    <tr key={c.id} className="group hover:bg-bg-subtle">
                      <td className="px-5 py-3">
                        <div className="flex flex-col">
                          <span className="font-medium">{c.name}</span>
                          <a href={c.careers_url} target="_blank" rel="noreferrer" className="flex w-fit items-center gap-1 text-[13px] text-fg-muted hover:text-fg hover:underline">
                            {hostname(c.careers_url)} <ExternalLink className="size-3" />
                          </a>
                        </div>
                      </td>
                      <td className="px-3 py-3"><Badge>{SOURCE_LABELS[type] ?? type}</Badge></td>
                      <td className="px-3 py-3">
                        {n > 0 ? (
                          <Link href={`/companies?company=${c.id}`} className="font-mono text-[13px] tabular-nums hover:underline">{n}</Link>
                        ) : <span className="font-mono text-[13px] text-fg-faint">0</span>}
                      </td>
                      <td className="px-3 py-3">
                        <HealthDot
                          healthy={!bad}
                          pending={!c.last_checked_at}
                          label={bad ? `${c.consecutive_failures} failed checks` : c.last_checked_at ? `Checked ${timeAgo(c.last_checked_at)}` : 'Waiting for first check'}
                        />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <ConfirmButton
                          action={removeCompany.bind(null, c.id)}
                          title={`Stop watching ${c.name}?`}
                          description="Its saved postings are deleted too. Applications you've tracked are kept."
                          confirmLabel="Remove"
                          success={`Removed ${c.name}.`}
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove ${c.name}`}
                          className="opacity-60 group-hover:opacity-100 hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </ConfirmButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title={selected ? `New postings · ${selected.name}` : 'New postings'}
          description="Postings that appeared after a company's first check, newest first."
          action={
            <div className="flex items-center gap-2">
              {selected && <Link href={priorityOnly ? '/companies?filter=priority' : '/companies'} className="text-[13px] text-fg-muted hover:text-fg">Show all companies</Link>}
              <div role="tablist" aria-label="Filter postings" className="flex rounded-md border border-border p-0.5 text-[13px]">
                {[{ f: undefined, label: 'All' }, { f: 'priority', label: 'Priority' }].map((t) => {
                  const active = (t.f === 'priority') === priorityOnly;
                  return (
                    <Link key={t.label} role="tab" aria-selected={active} href={tabHref(t.f)}
                      className={cn('rounded px-2.5 py-1 transition-colors', active ? 'bg-bg-muted text-fg' : 'text-fg-muted hover:text-fg')}>
                      {t.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          }
        />
        {(postings ?? []).length === 0 ? (
          <EmptyState
            icon={<Inbox className="size-5" />}
            title={priorityOnly ? 'No priority postings' : 'No new postings yet'}
            description={priorityOnly ? 'Titles matching your keywords will show up here.' : 'The first check records what is already open; anything posted after that appears here.'}
          />
        ) : (
          <ul className="divide-y divide-border">
            {postings!.map((p) => {
              const company = one(p.companies as unknown as { name: string } | { name: string }[]);
              return (
                <li key={p.id} className={cn('flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:gap-4', p.is_priority && 'bg-warning-soft/50')}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {p.is_priority && <Flame className="size-3.5 shrink-0 text-warning" aria-label="Priority match" />}
                      <a href={p.url} target="_blank" rel="noreferrer" className="truncate text-sm font-medium hover:underline">{p.title}</a>
                    </div>
                    <p className="mt-0.5 truncate text-[13px] text-fg-muted">
                      {company?.name}{p.location ? ` · ${p.location}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="text-xs whitespace-nowrap text-fg-faint" title={new Date(p.first_seen_at).toLocaleString()}>{timeAgo(p.first_seen_at)}</span>
                    <AddToApplications company={company?.name ?? ''} title={p.title} url={p.url} location={p.location} tracked={trackedLinks.has(p.url)} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
