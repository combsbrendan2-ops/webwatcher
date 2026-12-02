'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button, { type ButtonProps } from './Button';
import Dialog from './Dialog';
import { useToast } from './Toast';

/** Asks before running a destructive server action, then refreshes the page's data. */
export default function ConfirmButton({ action, title, description, confirmLabel = 'Delete', success, children, ...buttonProps }: {
  action: () => Promise<void>;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  success?: string;
} & Omit<ButtonProps, 'onClick' | 'action'>) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const toast = useToast();

  const run = () => startTransition(async () => {
    try {
      await action();
      setOpen(false);
      if (success) toast(success);
      router.refresh();
    } catch (e) {
      toast((e as Error).message || 'Something went wrong.', 'error');
    }
  });

  return (
    <>
      <Button {...buttonProps} onClick={() => setOpen(true)}>{children}</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        description={description}
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger" loading={pending} onClick={run}>{confirmLabel}</Button>
          </>
        }
      />
    </>
  );
}
