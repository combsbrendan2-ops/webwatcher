import { getServerSupabase } from '@/lib/supabase/server';
import AddCompanyForm from './AddCompanyForm';
import AddToApplications from './AddToApplications';
import { removeCompany } from './actions';

export const dynamic = 'force-dynamic';

const UNHEALTHY_AT = 3;

export default async function CompaniesPage() {
  const supabase = await getServerSupabase();
  const [{ data: companies }, { data: postings }] = await Promise.all([
    supabase.from('companies').select('id, name, careers_url, source, last_checked_at, consecutive_failures').order('name'),
    supabase
      .from('postings')
      .select('id, title, location, url, is_priority, first_seen_at, companies(name)')
      .order('is_priority', { ascending: false })
      .order('first_seen_at', { ascending: false })
      .limit(100),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h1 className="text-lg font-semibold">Watchlist</h1>
        <AddCompanyForm />
        <table className="min-w-full border text-sm">
          <thead>
            <tr className="bg-gray-50 text-left">
              <th className="border px-2 py-1">Company</th>
              <th className="border px-2 py-1">Source</th>
              <th className="border px-2 py-1">Last checked</th>
              <th className="border px-2 py-1">Health</th>
              <th className="border px-2 py-1"></th>
            </tr>
          </thead>
          <tbody>
            {(companies ?? []).map((c) => {
              const bad = c.consecutive_failures >= UNHEALTHY_AT;
              return (
                <tr key={c.id}>
                  <td className="border px-2 py-1">{c.name}</td>
                  <td className="border px-2 py-1">{(c.source as { type: string }).type}</td>
                  <td className="border px-2 py-1">{c.last_checked_at ? new Date(c.last_checked_at).toLocaleString() : '—'}</td>
                  <td className="border px-2 py-1">
                    <span className={bad ? 'text-red-600' : 'text-green-700'}>● {bad ? `${c.consecutive_failures} failures` : 'ok'}</span>
                  </td>
                  <td className="border px-2 py-1">
                    <form action={async () => { 'use server'; await removeCompany(c.id); }}>
                      <button type="submit" className="text-red-600">Remove</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">New postings</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {(postings ?? []).map((p) => {
            const company = (Array.isArray(p.companies) ? p.companies[0] : p.companies) as { name: string } | null;
            return (
              <li key={p.id} className={`flex flex-wrap items-center gap-2 border px-2 py-1 ${p.is_priority ? 'border-amber-500 bg-amber-50' : ''}`}>
                {p.is_priority && <span className="font-semibold text-amber-700">PRIORITY</span>}
                <span className="text-gray-600">{company?.name}</span>
                <a href={p.url} target="_blank" rel="noreferrer" className="underline">{p.title}</a>
                {p.location && <span className="text-gray-500">· {p.location}</span>}
                <span className="text-gray-400">{new Date(p.first_seen_at).toLocaleString()}</span>
                <AddToApplications company={company?.name ?? ''} title={p.title} url={p.url} />
              </li>
            );
          })}
          {(postings ?? []).length === 0 && <li className="text-gray-500">No postings yet.</li>}
        </ul>
      </section>
    </div>
  );
}
