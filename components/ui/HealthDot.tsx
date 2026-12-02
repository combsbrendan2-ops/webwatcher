import { cn } from '@/lib/cn';

/** Health indicator. Always paired with text, so state is never color alone. */
export default function HealthDot({ healthy, pending, label }: { healthy: boolean; pending?: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] whitespace-nowrap text-fg-muted">
      <span className="relative flex size-2">
        {healthy && !pending && <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-40 [animation-duration:2.5s]" />}
        <span className={cn('relative inline-flex size-2 rounded-full', pending ? 'bg-fg-faint' : healthy ? 'bg-success' : 'bg-danger')} />
      </span>
      {label}
    </span>
  );
}
