'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Native modal <dialog>: focus trapping, Escape and top-layer stacking come from the browser. */
export default function Dialog({ open, onClose, title, description, children, footer, className }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={cn(
        'm-auto w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-xl border border-border bg-bg p-0 text-fg shadow-lg',
        'open:animate-slide-up backdrop:bg-black/40',
        className,
      )}
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
              {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 rounded-md p-1.5 text-fg-muted hover:bg-bg-hover hover:text-fg">
              <X className="size-4" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 pb-6">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-border bg-bg-subtle px-6 py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
