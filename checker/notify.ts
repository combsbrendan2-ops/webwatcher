import type { Alert } from '@/lib/types';
import type { Notifier } from './run';
import { sendEmailToOwner } from './email';

export { sendEmailToOwner };

export interface NotifierDeps {
  sendEmail: (subject: string, html: string) => Promise<void>;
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

/** Sends all alerts from one run as a single email. Errors propagate so a failed run is visible. */
export function createNotifier(deps: NotifierDeps): Notifier {
  return {
    async sendAlerts(alerts: Alert[]) {
      if (alerts.length === 0) return;
      await deps.sendEmail(subjectFor(alerts), htmlFor(alerts));
    },
  };
}

/** Real sender: SMTP or Resend, chosen from the environment (see ./email). */
export function createEnvNotifier(): Notifier {
  return createNotifier({ sendEmail: (subject, html) => sendEmailToOwner(subject, html) });
}
