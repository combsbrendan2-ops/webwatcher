export default function EmptyState({ icon, title, description, action }: {
  icon: React.ReactNode; title: string; description?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <div className="flex size-11 items-center justify-center rounded-full border border-border bg-bg-subtle text-fg-muted shadow-sm">{icon}</div>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-sm font-medium text-fg">{title}</p>
        {description && <p className="text-[13px] leading-relaxed text-fg-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
