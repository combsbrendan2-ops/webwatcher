import { STATUS_LABELS, STATUS_ORDER, statusColor } from '@/lib/status';
import type { ApplicationStatus } from '@/lib/types';
import { StatusDot } from '@/components/ui/StatusBadge';
import Link from 'next/link';

/**
 * Thin segmented bar (one whole split into status parts) plus a legend that doubles as
 * the table view: every part's name, count and share are listed as text.
 */
export default function PipelineBar({ counts }: { counts: Record<ApplicationStatus, number> }) {
  const total = STATUS_ORDER.reduce((n, s) => n + counts[s], 0);
  const parts = STATUS_ORDER.filter((s) => counts[s] > 0);
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <div className="flex flex-col gap-5">
      <div
        role="img"
        aria-label={`Applications by status: ${parts.map((s) => `${STATUS_LABELS[s]} ${counts[s]}`).join(', ') || 'none'}`}
        className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-bg-muted"
      >
        {parts.map((s) => (
          <div
            key={s}
            title={`${STATUS_LABELS[s]}: ${counts[s]} (${pct(counts[s])}%)`}
            className="h-full first:rounded-l-full last:rounded-r-full transition-opacity hover:opacity-80"
            style={{ width: `${(counts[s] / total) * 100}%`, background: statusColor(s) }}
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-4">
        {STATUS_ORDER.map((s) => (
          <li key={s}>
            <Link
              href={`/applications?status=${s}`}
              className="-mx-2 flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-bg-hover"
            >
              <StatusDot status={s} />
              <span className="truncate text-fg-muted">{STATUS_LABELS[s]}</span>
              <span className="ml-auto font-mono text-fg tabular-nums">{counts[s]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
