import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { getServerSupabase } from '@/lib/supabase/server';
import { timeAgo } from '@/lib/format';
import { UNHEALTHY_AT, CHECKER_STALE_MS } from '@/lib/health';
import NavTabs from '@/components/shell/NavTabs';
import ThemeToggle from '@/components/shell/ThemeToggle';
import Logo from '@/components/shell/Logo';
import HealthDot from '@/components/ui/HealthDot';
import { logout } from '../login/actions';

async function loadShellStatus() {
  try {
    const supabase = await getServerSupabase();
    const [companies, portals, lastCompany, lastPortal] = await Promise.all([
      supabase.from('companies').select('id', { count: 'exact', head: true }).gte('consecutive_failures', UNHEALTHY_AT),
      supabase.from('portals').select('id', { count: 'exact', head: true }).gte('consecutive_failures', UNHEALTHY_AT),
      supabase.from('companies').select('last_checked_at').not('last_checked_at', 'is', null).order('last_checked_at', { ascending: false }).limit(1),
      supabase.from('portals').select('last_checked_at').not('last_checked_at', 'is', null).order('last_checked_at', { ascending: false }).limit(1),
    ]);
    const last = [lastCompany.data?.[0]?.last_checked_at, lastPortal.data?.[0]?.last_checked_at].filter(Boolean).sort().pop() ?? null;
    return { badCompanies: companies.count ?? 0, badPortals: portals.count ?? 0, lastCheck: last as string | null };
  } catch {
    return { badCompanies: 0, badPortals: 0, lastCheck: null };
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { badCompanies, badPortals, lastCheck } = await loadShellStatus();
  const fresh = !!lastCheck && Date.now() - new Date(lastCheck).getTime() < CHECKER_STALE_MS;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-bg/80 backdrop-blur-md supports-[backdrop-filter]:bg-bg/70">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 rounded-md">
            <Logo />
            <span className="text-[15px] font-semibold tracking-tight">Job Tracker</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden sm:block" title={lastCheck ? `Last check: ${new Date(lastCheck).toLocaleString()}` : 'The checker has not run yet'}>
              <HealthDot healthy={fresh} pending={!lastCheck} label={lastCheck ? `Checked ${timeAgo(lastCheck)}` : 'Checker idle'} />
            </span>
            <ThemeToggle />
            {process.env.APP_PASSWORD && (
              <form action={logout}>
                <button type="submit" aria-label="Sign out" title="Sign out" className="flex size-7 items-center justify-center rounded-full text-fg-muted hover:bg-bg-hover hover:text-fg">
                  <LogOut className="size-3.5" />
                </button>
              </form>
            )}
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-2 sm:px-4">
          <NavTabs
            items={[
              { href: '/', label: 'Overview' },
              { href: '/applications', label: 'Applications' },
              { href: '/companies', label: 'Watchlist', badge: badCompanies },
              { href: '/portals', label: 'Portals', badge: badPortals },
              { href: '/settings', label: 'Settings' },
            ]}
          />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10">{children}</main>
    </div>
  );
}
