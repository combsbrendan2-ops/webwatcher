import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowUpRight, Briefcase, CalendarClock, Flame, Radar, Sparkles, Plus } from 'lucide-react';
import { getServerSupabase } from '@/lib/supabase/server';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/lib/types';
import { ACTIVE_STATUSES, CLOSED_STATUSES } from '@/lib/status';
import { daysUntil, formatDate, hostname, relativeDay, timeAgo } from '@/lib/format';
import { UNHEALTHY_AT } from '@/lib/health';
import { Card, CardHeader } from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';
import Badge from '@/components/ui/Badge';
import HealthDot from '@/components/ui/HealthDot';
import { buttonClass } from '@/components/ui/Button';
import PipelineBar from './_overview/PipelineBar';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Overview' };

const one = <T,>(v: T | T[] | null | undefined): T | undefined => (Array.isArray(v) ? v[0] : v ?? undefined);

export default async function OverviewPage() {
  const supabase = await getServerSupabase();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();

  const [apps, priority, newToday, companies, portals, changes] = await Promise.all([
    supabase.from('applications').select('id, company, role, status, deadline, updated_at'),
    supabase
      .from('postings')
      .select('id, title, location, url, first_seen_at, companies(name)')
      .eq('is_priority', true)
      .gte('first_seen_at', weekAgo)
      .order('first_seen_at', { ascending: false })
      .limit(6),
    supabase.from('postings').select('id', { count: 'exact', head: true }).eq('is_baseline', false).gte('first_seen_at', dayAgo),
    supabase.from('companies').select('id, name, consecutive_failures'),
    supabase.from('portals').select('id, label, consecutive_failures'),
    supabase
      .from('portal_changes')
      .select('id, changed_at, is_priority, after_snippet, portals(label, url)')
      .order('changed_at', { ascending: false })
      .limit(3),
  ]);
  if (apps.error) throw new Error(apps.error.message);

  const rows = apps.data ?? [];
  const counts = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<ApplicationStatus, number>;
  for (const r of rows) counts[r.status as ApplicationStatus]++;
  const active = ACTIVE_STATUSES.reduce((n, s) => n + counts[s], 0);
  const interviewing = counts.online_assessment + counts.interview + counts.final_round;
  const submitted = rows.length - counts.not_started;
  const responseRate = submitted ? Math.round(((submitted - counts.applied - counts.withdrawn) / submitted) * 100) : 0;

  const deadlines = rows
    .filter((r) => r.deadline && !CLOSED_STATUSES.includes(r.status as ApplicationStatus) && daysUntil(r.deadline) >= -7)
    .sort((a, b) => a.deadline!.localeCompare(b.deadline!))
    .slice(0, 6);

  const sources = [
    ...(companies.data ?? []).map((c) => ({ kind: 'Company', name: c.name, failures: c.consecutive_failures, href: '/companies' })),
    ...(portals.data ?? []).map((p) => ({ kind: 'Portal', name: p.label, failures: p.consecutive_failures, href: '/portals' })),
  ];
  const unhealthy = sources.filter((s) => s.failures >= UNHEALTHY_AT);

  const stats = [
    { label: 'Applications', value: rows.length, hint: `${counts.not_started} not started yet` },
    { label: 'In progress', value: active, hint: 'Awaiting a decision' },
    { label: 'Interviewing', value: interviewing, hint: submitted ? `${responseRate}% response rate` : 'No submissions yet' },
    { label: 'Offers', value: counts.offer, hint: counts.offer ? 'Congratulations' : 'Keep going' },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Overview"
        description="Your search at a glance: pipeline, deadlines and what the watchers found."
        actions={
          <Link href="/applications?new=1" className={buttonClass('primary', 'md')}>
            <Plus className="size-4" /> New application
          </Link>
        }
      />

      <section aria-label="Key numbers" className="grid grid-cols-2 overflow-hidden rounded-lg border border-border shadow-sm lg:grid-cols-4">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={[
              'flex flex-col gap-1 bg-bg p-5',
              i % 2 === 1 ? 'border-l border-border' : '',
              i >= 2 ? 'border-t border-border lg:border-t-0' : '',
              i === 2 ? 'lg:border-l' : '',
            ].join(' ')}
          >
            <span className="text-[13px] text-fg-muted">{s.label}</span>
            <span className="text-3xl font-semibold tracking-tight tabular-nums">{s.value}</span>
            <span className="text-xs text-fg-faint">{s.hint}</span>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardHeader title="Pipeline" description="Every application by its current status." action={
            <Link href="/applications" className="flex items-center gap-1 text-[13px] text-fg-muted hover:text-fg">View all <ArrowUpRight className="size-3.5" /></Link>
          } />
          <div className="p-5">
            {rows.length ? <PipelineBar counts={counts} /> : (
              <EmptyState icon={<Briefcase className="size-5" />} title="No applications yet" description="Add one by hand, import a CSV, or add a posting from your watchlist." />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Sources" description={`${sources.length} watched · ${newToday.count ?? 0} new postings today`} />
          <div className="p-5">
            {sources.length === 0 ? (
              <p className="text-[13px] text-fg-muted">
                Nothing watched yet. <Link href="/companies" className="text-fg underline underline-offset-4">Add a company</Link> or a <Link href="/portals" className="text-fg underline underline-offset-4">portal</Link>.
              </p>
            ) : unhealthy.length === 0 ? (
              <HealthDot healthy label={`All ${sources.length} sources healthy`} />
            ) : (
              <ul className="flex flex-col gap-2">
                {unhealthy.map((s) => (
                  <li key={s.kind + s.name} className="flex items-center justify-between gap-2 text-[13px]">
                    <Link href={s.href} className="truncate hover:underline">{s.name}</Link>
                    <Badge tone="danger">{s.failures} failures</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader title="Upcoming deadlines" description="Open applications, soonest first." />
          {deadlines.length === 0 ? (
            <EmptyState icon={<CalendarClock className="size-5" />} title="No deadlines" description="Deadlines you add to applications show up here." />
          ) : (
            <ul className="divide-y divide-border">
              {deadlines.map((r) => {
                const d = daysUntil(r.deadline!);
                return (
                  <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.company || 'Untitled'}</p>
                      <p className="truncate text-[13px] text-fg-muted">{r.role || '—'}</p>
                    </div>
                    <span className="hidden sm:block"><StatusBadge status={r.status as ApplicationStatus} /></span>
                    <div className="w-24 text-right">
                      <p className={`text-[13px] font-medium ${d < 0 ? 'text-danger' : d <= 3 ? 'text-warning' : 'text-fg'}`}>{relativeDay(r.deadline!)}</p>
                      <p className="text-xs text-fg-faint">{formatDate(r.deadline!)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Priority postings" description="Keyword matches from the last 7 days." action={
            <Link href="/companies" className="flex items-center gap-1 text-[13px] text-fg-muted hover:text-fg">Watchlist <ArrowUpRight className="size-3.5" /></Link>
          } />
          {(priority.data ?? []).length === 0 ? (
            <EmptyState icon={<Sparkles className="size-5" />} title="No matches this week" description={<>Postings whose titles match your <Link href="/settings" className="text-fg underline underline-offset-4">keywords</Link> appear here.</>} />
          ) : (
            <ul className="divide-y divide-border">
              {priority.data!.map((p) => (
                <li key={p.id}>
                  <a href={p.url} target="_blank" rel="noreferrer" className="group flex items-center gap-3 px-5 py-3 hover:bg-bg-hover">
                    <Flame className="size-4 shrink-0 text-warning" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium group-hover:underline">{p.title}</p>
                      <p className="truncate text-[13px] text-fg-muted">
                        {one(p.companies as unknown as { name: string } | { name: string }[])?.name}
                        {p.location ? ` · ${p.location}` : ''}
                      </p>
                    </div>
                    <span className="text-xs whitespace-nowrap text-fg-faint">{timeAgo(p.first_seen_at)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {(changes.data ?? []).length > 0 && (
        <Card>
          <CardHeader title="Recent portal changes" action={
            <Link href="/portals" className="flex items-center gap-1 text-[13px] text-fg-muted hover:text-fg">All portals <ArrowUpRight className="size-3.5" /></Link>
          } />
          <ul className="divide-y divide-border">
            {changes.data!.map((c) => {
              const portal = one(c.portals as unknown as { label: string; url: string } | { label: string; url: string }[]);
              return (
                <li key={c.id} className="flex items-start gap-3 px-5 py-3">
                  <Radar className="mt-0.5 size-4 shrink-0 text-fg-muted" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
                      <span className="truncate">{portal?.label}</span>
                      {c.is_priority && <Badge tone="warning">Priority</Badge>}
                      <span className="hidden text-xs font-normal text-fg-faint sm:inline">{portal ? hostname(portal.url) : ''}</span>
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-fg-muted">{c.after_snippet}</p>
                  </div>
                  <span className="text-xs whitespace-nowrap text-fg-faint">{timeAgo(c.changed_at)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
