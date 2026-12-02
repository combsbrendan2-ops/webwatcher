import { setVapidDetails, sendNotification } from 'web-push';
import type { Alert } from '@/lib/types';
import type { Notifier } from './run';
import { sendEmailToOwner } from './email';

export { sendEmailToOwner };

export type PushSub = { endpoint: string; keys: { p256dh: string; auth: string } };

export interface NotifierDeps {
  sendEmail: (subject: string, html: string) => Promise<void>;
  sendPush: (sub: PushSub, payload: string) => Promise<void>;
  listSubs: () => Promise<PushSub[]>;
  deleteSub: (endpoint: string) => Promise<void>;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function subjectFor(alerts: Alert[]): string {
  return alerts.length === 1 ? `🔔 ${alerts[0].title}` : `🔔 ${alerts.length} priority alerts`;
}

function htmlFor(alerts: Alert[]): string {
  const items = alerts
    .map((a) => `<li><a href="${escapeHtml(a.url)}">${escapeHtml(a.title)}</a>${a.body ? ` — ${escapeHtml(a.body)}` : ''}</li>`)
    .join('');
  return `<ul>${items}</ul>`;
}

export function createNotifier(deps: NotifierDeps): Notifier {
  return {
    async sendAlerts(alerts: Alert[]) {
      if (alerts.length === 0) return;

      // Email and push are independent: a failure in one never blocks the other.
      try {
        await deps.sendEmail(subjectFor(alerts), htmlFor(alerts));
      } catch (e) {
        console.error('email alert failed', (e as Error).message);
      }

      const subs = await deps.listSubs();
      for (const alert of alerts) {
        const payload = JSON.stringify({ title: alert.title, body: alert.body, url: alert.url });
        for (const sub of subs) {
          try {
            await deps.sendPush(sub, payload);
          } catch (e) {
            const status = (e as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) {
              await deps.deleteSub(sub.endpoint);
            } else {
              console.error('push alert failed', status ?? (e as Error).message);
            }
          }
        }
      }
    },
  };
}

/** Real senders: SMTP or Resend for email (see ./email), web-push (VAPID) for push. Reads env at call time. */
export function createEnvNotifier(listSubs: () => Promise<PushSub[]>, deleteSub: (endpoint: string) => Promise<void>): Notifier {
  setVapidDetails(
    process.env.VAPID_SUBJECT!,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  return createNotifier({
    sendEmail: (subject, html) => sendEmailToOwner(subject, html),
    sendPush: async (sub, payload) => {
      await sendNotification(sub, payload);
    },
    listSubs,
    deleteSub,
  });
}
