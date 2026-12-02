'use client';

import { useState } from 'react';
import { Mail, Send } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CardFooter } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { sendTestEmail } from './actions';

export default function EmailTest() {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <>
      <div className="flex items-start gap-4 p-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-bg-subtle text-fg-muted">
          <Mail className="size-4.5" />
        </div>
        <p className="text-[13px] text-fg-muted">
          Alerts and the daily digest are sent to <span className="font-medium text-fg">ALLOWED_EMAIL</span> from the mailbox in
          {' '}<span className="font-medium text-fg">SMTP_USER</span>. Send a test to check the app password works.
        </p>
      </div>
      <CardFooter hint="Check spam if nothing arrives within a minute.">
        <Button size="sm" loading={busy} onClick={async () => {
          setBusy(true);
          try {
            const r = await sendTestEmail();
            if (r.ok) toast(`Test email sent to ${r.to}.`);
            else toast(`Email failed: ${r.error}`, 'error');
          } catch (e) {
            toast((e as Error).message, 'error');
          } finally {
            setBusy(false);
          }
        }}>{!busy && <Send className="size-3.5" />} Send test email</Button>
      </CardFooter>
    </>
  );
}
