import { describe, it, expect } from 'vitest';
import { createNotifier, type PushSub } from '@/checker/notify';
import type { Alert } from '@/lib/types';

const alert = (title: string, url = 'https://example.com/job'): Alert => ({ kind: 'posting', title, body: 'NYC', url });
const sub = (endpoint: string): PushSub => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } });

function setup(opts: { subs?: PushSub[]; pushError?: (s: PushSub) => unknown; emailError?: boolean } = {}) {
  const emails: { subject: string; html: string }[] = [];
  const pushes: { endpoint: string; payload: string }[] = [];
  const deleted: string[] = [];
  const notifier = createNotifier({
    sendEmail: async (subject, html) => {
      if (opts.emailError) throw new Error('resend down');
      emails.push({ subject, html });
    },
    sendPush: async (s, payload) => {
      const err = opts.pushError?.(s);
      if (err) throw err;
      pushes.push({ endpoint: s.endpoint, payload });
    },
    listSubs: async () => opts.subs ?? [],
    deleteSub: async (endpoint) => { deleted.push(endpoint); },
  });
  return { notifier, emails, pushes, deleted };
}

describe('createNotifier', () => {
  it('sends one email with a plural subject for 2 alerts', async () => {
    const { notifier, emails } = setup();
    await notifier.sendAlerts([alert('A'), alert('B')]);
    expect(emails).toHaveLength(1);
    expect(emails[0].subject).toBe('🔔 2 priority alerts');
  });

  it('uses the alert title as subject for one alert', async () => {
    const { notifier, emails } = setup();
    await notifier.sendAlerts([alert('Quant Trader Intern')]);
    expect(emails[0].subject).toBe('🔔 Quant Trader Intern');
  });

  it('sends one push per subscription per alert with a JSON payload', async () => {
    const { notifier, pushes } = setup({ subs: [sub('e1'), sub('e2')] });
    await notifier.sendAlerts([alert('A', 'https://x/a')]);
    expect(pushes).toHaveLength(2);
    expect(JSON.parse(pushes[0].payload)).toEqual({ title: 'A', body: 'NYC', url: 'https://x/a' });
  });

  it('sends nothing for empty alerts', async () => {
    const { notifier, emails, pushes } = setup({ subs: [sub('e1')] });
    await notifier.sendAlerts([]);
    expect(emails).toEqual([]);
    expect(pushes).toEqual([]);
  });

  it('Review Focus 4: an expired subscription (410) is deleted and email is still sent', async () => {
    const expired = sub('gone');
    const { notifier, emails, deleted } = setup({
      subs: [expired],
      pushError: () => Object.assign(new Error('gone'), { statusCode: 410 }),
    });
    await notifier.sendAlerts([alert('A')]);
    expect(deleted).toEqual(['gone']);
    expect(emails).toHaveLength(1);
  });

  it('a 404 subscription is also deleted', async () => {
    const { notifier, deleted } = setup({
      subs: [sub('missing')],
      pushError: () => Object.assign(new Error('nf'), { statusCode: 404 }),
    });
    await notifier.sendAlerts([alert('A')]);
    expect(deleted).toEqual(['missing']);
  });

  it('Review Focus 4: a 500 on one push does not stop other pushes or the email', async () => {
    const { notifier, emails, pushes, deleted } = setup({
      subs: [sub('bad'), sub('good')],
      pushError: (s) => (s.endpoint === 'bad' ? Object.assign(new Error('boom'), { statusCode: 500 }) : undefined),
    });
    await notifier.sendAlerts([alert('A')]);
    expect(pushes.map((p) => p.endpoint)).toEqual(['good']);
    expect(deleted).toEqual([]);
    expect(emails).toHaveLength(1);
  });

  it('an email failure does not stop pushes', async () => {
    const { notifier, pushes } = setup({ subs: [sub('e1')], emailError: true });
    await notifier.sendAlerts([alert('A')]);
    expect(pushes).toHaveLength(1);
  });
});
