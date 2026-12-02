'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

export interface NavItem { href: string; label: string; badge?: number }

export default function NavTabs({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="scrollbar-none -mb-px flex overflow-x-auto">
      {items.map((n) => {
        const active = n.href === '/' ? pathname === '/' : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'group relative flex h-11 shrink-0 items-center px-1 text-sm transition-colors',
              active ? 'text-fg' : 'text-fg-muted hover:text-fg',
            )}
          >
            <span className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 group-hover:bg-bg-hover">
              {n.label}
              {!!n.badge && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white" title={`${n.badge} source(s) failing`}>
                  {n.badge}
                </span>
              )}
            </span>
            {active && <span className="absolute inset-x-1 bottom-0 h-0.5 rounded-full bg-fg" />}
          </Link>
        );
      })}
    </nav>
  );
}
