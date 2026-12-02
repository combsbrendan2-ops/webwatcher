import Link from 'next/link';
import { buttonClass } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <div className="flex items-center gap-4">
        <span className="text-2xl font-semibold">404</span>
        <span className="h-10 w-px bg-border" />
        <span className="text-sm text-fg-muted">This page could not be found.</span>
      </div>
      <Link href="/" className={buttonClass('secondary', 'md')}>Back to overview</Link>
    </div>
  );
}
