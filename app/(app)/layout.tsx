import Link from 'next/link';

const NAV = [
  { href: '/applications', label: 'Applications' },
  { href: '/companies', label: 'Companies' },
  { href: '/portals', label: 'Portals' },
  { href: '/settings', label: 'Settings' },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <nav className="flex gap-4 border-b px-4 py-3 text-sm">
        <span className="font-semibold">Job Tracker</span>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="hover:underline">{n.label}</Link>
        ))}
      </nav>
      <main className="p-4">{children}</main>
    </div>
  );
}
