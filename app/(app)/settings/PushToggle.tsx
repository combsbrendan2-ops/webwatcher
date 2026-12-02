'use client';

import { useEffect, useState } from 'react';
import { BellRing, BellOff, Send } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CardFooter } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { sendTestNotification } from './actions';

type PushState = 'loading' | 'unsupported' | 'denied' | 'off' | 'on';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export default function PushToggle() {
  const [state, setState] = useState<PushState>('loading');
  const [busy, setBusy] = useState<'enable' | 'test' | null>(null);
  const toast = useToast();

  useEffect(() => {
    (async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setState('unsupported');
      if (Notification.permission === 'denied') return setState('denied');
      const reg = await navigator.serviceWorker.getRegistration('/sw.js').catch(() => undefined);
      const sub = await reg?.pushManager.getSubscription().catch(() => null);
      setState(sub ? 'on' : 'off');
    })();
  }, []);

  async function enable() {
    setBusy('enable');
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error('NEXT_PUBLIC_VAPID_PUBLIC_KEY is not set.');
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'off');
        toast('Notification permission was not granted.', 'error');
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key) as unknown as BufferSource,
      });
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error('Could not save the subscription.');
      setState('on');
      toast('Notifications enabled on this device.');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function test() {
    setBusy('test');
    try {
      const result = await sendTestNotification();
      if (!result.ok) return toast(result.error, 'error');
      if (result.emailError) toast(`Email failed: ${result.emailError}`, 'error');
      else toast('Test email sent.');
      if (result.pushError) toast(`Push failed: ${result.pushError}`, 'error');
      else if (result.subs > 0) toast(`Test push sent to ${result.subs} device${result.subs === 1 ? '' : 's'}.`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  }

  const status = {
    loading: { tone: 'neutral' as const, label: 'Checking…', text: '' },
    unsupported: { tone: 'neutral' as const, label: 'Not supported', text: 'This browser can’t receive push. On a Mac, open the app in Safari and choose File → Add to Dock, then enable it from the Dock app.' },
    denied: { tone: 'danger' as const, label: 'Blocked', text: 'Notifications are blocked for this site. Allow them in your browser or system settings, then reload.' },
    off: { tone: 'neutral' as const, label: 'Off', text: 'Get an instant system notification when a priority posting or portal change is found.' },
    on: { tone: 'success' as const, label: 'On', text: 'This device receives priority alerts. Email alerts are always on.' },
  }[state];

  return (
    <>
      <div className="flex items-start gap-4 p-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-bg-subtle text-fg-muted">
          {state === 'on' ? <BellRing className="size-4.5" /> : <BellOff className="size-4.5" />}
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Push on this device</span>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <p className="text-[13px] text-fg-muted">{status.text}</p>
        </div>
      </div>
      <CardFooter hint="The test also sends an email to the owner address.">
        <Button size="sm" onClick={test} loading={busy === 'test'}>{busy !== 'test' && <Send className="size-3.5" />} Send test</Button>
        {(state === 'off' || state === 'on') && (
          <Button size="sm" variant={state === 'on' ? 'secondary' : 'primary'} onClick={enable} loading={busy === 'enable'}>
            {state === 'on' ? 'Re-register' : 'Enable push'}
          </Button>
        )}
      </CardFooter>
    </>
  );
}
