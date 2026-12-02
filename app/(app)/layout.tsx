import Link from 'next/link';
import { getServerSupabase } from '@/lib/supabase/server';

const NAV = [
  { href: '/applications', label: 'Applications' },
  { href: '/companies', label: 'Companies' },
  { href: '/portals', label: 'Portals' },
  { href: '/settings', label: 'Settings' },
];

const UNHEALTHY_AT = 3;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await getServerSupabase();
  const [{ count: badCompanies }, { count: badPortals }] = await Promise.all([
    supabase.from('companies').select('id', { count: 'exact', head: true }).gte('consecutive_failures', UNHEALTHY_AT),
    supabase.from('portals').select('id', { count: 'exact', head: true }).gte('consecutive_failures', UNHEALTHY_AT),
  ]);
  const unhealthy = (badCompanies ?? 0) + (badPortals ?? 0);

  return (
    <div className="min-h-screen">
      <nav className="flex items-center gap-4 border-b px-4 py-3 text-sm">
        <span className="font-semibold">Job Tracker</span>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="hover:underline">
            {n.label}
            {n.href === '/companies' && unhealthy > 0 && (
              <span className="ml-1 rounded-full bg-red-600 px-1.5 text-xs text-white" title="Sources flagged unhealthy">{unhealthy}</span>
            )}
          </Link>
        ))}
      </nav>
      <main className="p-4">{children}</main>
    </div>
  );
}
