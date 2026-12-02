import { STATUS_LABELS, statusColor } from '@/lib/status';
import type { ApplicationStatus } from '@/lib/types';
import { cn } from '@/lib/cn';

/** Colored dot carries identity; the label stays in text ink. */
export function StatusDot({ status, className }: { status: ApplicationStatus; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2 shrink-0 rounded-full', className)} style={{ background: statusColor(status) }} />;
}

export default function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-border bg-bg px-2.5 text-xs font-medium whitespace-nowrap text-fg">
      <StatusDot status={status} />
      {STATUS_LABELS[status]}
    </span>
  );
}
