import { getServerSupabase } from '@/lib/supabase/server';
import { removePortal } from './actions';
import AddPortalForm from './AddPortalForm';

export const dynamic = 'force-dynamic';

export default async function PortalsPage() {
  const supabase = await getServerSupabase();
  const [{ data: portals }, { data: changes }] = await Promise.all([
    supabase.from('portals').select('id, label, url, changed_at, consecutive_failures, last_checked_at').order('label'),
    supabase.from('portal_changes').select('portal_id, before_snippet, after_snippet, is_priority, changed_at').order('changed_at', { ascending: false }).limit(200),
  ]);
  const latestByPortal = new Map<string, (typeof changes extends (infer T)[] | null ? T : never)>();
  for (const c of changes ?? []) if (!latestByPortal.has(c.portal_id)) latestByPortal.set(c.portal_id, c);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Closed portals</h1>
      <AddPortalForm />
      <ul className="flex flex-col gap-4 text-sm">
        {(portals ?? []).map((p) => {
          const change = latestByPortal.get(p.id);
          const bad = p.consecutive_failures >= 3;
          return (
            <li key={p.id} className="border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={bad ? 'text-red-600' : 'text-green-700'}>●</span>
                <a href={p.url} target="_blank" rel="noreferrer" className="font-semibold underline">{p.label}</a>
                <span className="text-gray-500">last change: {p.changed_at ? new Date(p.changed_at).toLocaleString() : 'none yet'}</span>
                {bad && <span className="text-red-600">{p.consecutive_failures} failures</span>}
                <form action={async () => { 'use server'; await removePortal(p.id); }}>
                  <button type="submit" className="text-red-600">Remove</button>
                </form>
              </div>
              {change && (
                <div className="mt-2 grid gap-2 md:grid-cols-2">
                  <p className="border bg-red-50 p-2">Before: {change.before_snippet}</p>
                  <p className="border bg-green-50 p-2">After: {change.after_snippet}</p>
                </div>
              )}
            </li>
          );
        })}
        {(portals ?? []).length === 0 && <li className="text-gray-500">No portals yet.</li>}
      </ul>
    </div>
  );
}
