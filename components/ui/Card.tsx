import { cn } from '@/lib/cn';

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-lg border border-border bg-bg shadow-sm', className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight text-fg">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-fg-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Vercel-style settings section: body on top, a muted footer with a hint and the action. */
export function CardFooter({ hint, children }: { hint?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 rounded-b-lg border-t border-border bg-bg-subtle px-5 py-3">
      <p className="min-w-0 flex-1 basis-64 text-[13px] text-fg-muted">{hint}</p>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}
