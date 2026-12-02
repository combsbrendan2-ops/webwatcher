import type { Metadata } from 'next';
import { ExternalLink, Radar, Trash2 } from 'lucide-react';
import { getServerSupabase } from '@/lib/supabase/server';
import { hostname, timeAgo } from '@/lib/format';
import { splitDiff } from '@/lib/diff';
import { UNHEALTHY_AT } from '@/lib/health';
import { Card, CardHeader } from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import Badge from '@/components/ui/Badge';
import HealthDot from '@/components/ui/HealthDot';
import ConfirmButton from '@/components/ui/ConfirmButton';
import { removePortal } from './actions';
import AddPortalForm from './AddPortalForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Portals' };

interface Change { id: string; portal_id: string; before_snippet: string; after_snippet: string; is_priority: boolean; changed_at: string }

function DiffView({ change }: { change: Change }) {
  const d = splitDiff(change.before_snippet, change.after_snippet);
  return (
    <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border font-mono text-xs leading-relaxed md:grid-cols-2">
      <div className="bg-bg p-3">
        <p className="mb-1.5 font-sans text-[11px] font-medium tracking-wide text-fg-faint uppercase">Before</p>
        <p className="break-words text-fg-muted">
          {d.prefix}<del className="rounded-sm bg-danger-soft px-0.5 text-danger decoration-danger/50">{d.removed}</del>{d.suffix}
        </p>
      </div>
      <div className="bg-bg p-3">
        <p className="mb-1.5 font-sans text-[11px] font-medium tracking-wide text-fg-faint uppercase">After</p>
        <p className="break-words text-fg-muted">
          {d.prefix}<ins className="rounded-sm bg-success-soft px-0.5 text-success no-underline">{d.added}</ins>{d.suffix}
        </p>
      </div>
    </div>
  );
}

export default async function PortalsPage() {
  const supabase = await getServerSupabase();
  const [{ data: portals, error }, { data: changes }] = await Promise.all([
    supabase.from('portals').select('id, label, url, changed_at, consecutive_failures, last_checked_at, last_hash').order('label'),
    supabase.from('portal_changes').select('id, portal_id, before_snippet, after_snippet, is_priority, changed_at').order('changed_at', { ascending: false }).limit(300),
  ]);
  if (error) throw new Error(`Could not load portals: ${error.message}`);

  const byPortal = new Map<string, Change[]>();
  for (const c of (changes ?? []) as Change[]) {
    const list = byPortal.get(c.portal_id) ?? [];
    if (list.length < 5) list.push(c);
    byPortal.set(c.portal_id, list);
  }
  const list = portals ?? [];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Portals"
        description="Pages that aren't open yet, watched for changes. A change mentioning “apply”, “open”, “now accepting” or one of your keywords alerts you."
      />

      <Card>
        <CardHeader title="Watch a portal" description="Scripts, navigation, headers and footers are ignored, so cosmetic edits don't count as changes." />
        <div className="p-5"><AddPortalForm /></div>
      </Card>

      {list.length === 0 ? (
        <Card>
          <EmptyState icon={<Radar className="size-5" />} title="No portals yet" description="Add an application page that hasn't opened yet and you'll hear when it changes." />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {list.map((p) => {
            const history = byPortal.get(p.id) ?? [];
            const [latest, ...older] = history;
            const bad = p.consecutive_failures >= UNHEALTHY_AT;
            return (
              <Card key={p.id} className="group">
                <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-[15px] font-semibold tracking-tight">{p.label}</h2>
                      {latest?.is_priority && <Badge tone="warning">Priority change</Badge>}
                    </div>
                    <a href={p.url} target="_blank" rel="noreferrer" className="mt-0.5 flex w-fit items-center gap-1 text-[13px] text-fg-muted hover:text-fg hover:underline">
                      {hostname(p.url)} <ExternalLink className="size-3" />
                    </a>
                  </div>
                  <div className="flex items-center gap-4">
                    <HealthDot
                      healthy={!bad}
                      pending={!p.last_checked_at}
                      label={bad ? `${p.consecutive_failures} failed checks` : p.last_checked_at ? `Checked ${timeAgo(p.last_checked_at)}` : 'Waiting for first check'}
                    />
                    <ConfirmButton
                      action={removePortal.bind(null, p.id)}
                      title={`Stop watching ${p.label}?`}
                      description="Its change history is deleted too."
                      confirmLabel="Remove"
                      success={`Removed ${p.label}.`}
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${p.label}`}
                      className="opacity-60 group-hover:opacity-100 hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </ConfirmButton>
                  </div>
                </div>
                <div className="border-t border-border px-5 py-4">
                  {latest ? (
                    <div className="flex flex-col gap-3">
                      <p className="text-[13px] text-fg-muted">
                        Changed <span className="text-fg">{timeAgo(latest.changed_at)}</span>
                        <span className="text-fg-faint"> · {new Date(latest.changed_at).toLocaleString()}</span>
                      </p>
                      <DiffView change={latest} />
                      {older.length > 0 && (
                        <details className="group/details">
                          <summary className="cursor-pointer list-none text-[13px] text-fg-muted select-none hover:text-fg">
                            <span className="group-open/details:hidden">Show {older.length} earlier change{older.length === 1 ? '' : 's'}</span>
                            <span className="hidden group-open/details:inline">Hide earlier changes</span>
                          </summary>
                          <div className="mt-3 flex flex-col gap-4 border-l border-border pl-4">
                            {older.map((c) => (
                              <div key={c.id} className="flex flex-col gap-2">
                                <p className="text-xs text-fg-faint">{new Date(c.changed_at).toLocaleString()}{c.is_priority ? ' · priority' : ''}</p>
                                <DiffView change={c} />
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  ) : (
                    <p className="text-[13px] text-fg-muted">
                      {p.last_hash ? 'No changes since watching started.' : 'Baseline not captured yet. It is recorded on the next check.'}
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
