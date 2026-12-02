import { forwardRef } from 'react';
import { cn } from '@/lib/cn';

export const fieldClass = cn(
  'h-9 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg shadow-sm',
  'placeholder:text-fg-faint transition-[border-color,box-shadow] duration-150',
  'hover:border-border-strong focus:border-fg-muted focus:outline-none focus:ring-[3px] focus:ring-ring',
  'disabled:opacity-50',
);

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { icon?: React.ReactNode }>(
  function Input({ className, icon, ...rest }, ref) {
    if (!icon) return <input ref={ref} className={cn(fieldClass, className)} {...rest} />;
    return (
      <div className={cn('relative', className)}>
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-fg-faint">{icon}</span>
        <input ref={ref} className={cn(fieldClass, 'pl-9')} {...rest} />
      </div>
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        fieldClass,
        'cursor-pointer appearance-none bg-[length:16px] bg-[right_8px_center] bg-no-repeat pr-8',
        "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238f8f8f' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m7 15 5 5 5-5'/%3E%3Cpath d='m7 9 5-5 5 5'/%3E%3C/svg%3E\")]",
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={cn(fieldClass, 'h-auto py-2 leading-relaxed', className)} {...rest} />;
});

export function Label({ children, hint, htmlFor }: { children: React.ReactNode; hint?: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="flex flex-col gap-0.5">
      <span className="text-[13px] font-medium text-fg">{children}</span>
      {hint && <span className="text-xs text-fg-muted">{hint}</span>}
    </label>
  );
}
