'use client';

import { useState } from 'react';
import { sendTestNotification } from './actions';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export default function PushToggle() {
  const [status, setStatus] = useState('');

  async function enable() {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setStatus('Push is not supported in this browser. In Safari, use File → Add to Dock first.');
        return;
      }
      const reg = await navigator.serviceWorker.register('/sw.js');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setStatus('Notification permission was not granted.');
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) as unknown as BufferSource,
      });
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });
      setStatus(res.ok ? 'Notifications enabled on this device.' : 'Could not save the subscription.');
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    }
  }

  async function test() {
    const result = await sendTestNotification();
    setStatus(result.ok ? `Test sent to ${result.subs} device(s) and email.` : `Error: ${result.error}`);
  }

  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex gap-2">
        <button type="button" onClick={enable} className="border px-2 py-1">Enable push on this device</button>
        <button type="button" onClick={test} className="border px-2 py-1">Send test notification</button>
      </div>
      {status && <p>{status}</p>}
    </div>
  );
}
