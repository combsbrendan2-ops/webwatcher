import { describe, it, expect } from 'vitest';
import { createNotifier } from '@/checker/notify';
import type { Alert } from '@/lib/types';

const alert = (title: string, url = 'https://example.com/job'): Alert => ({ kind: 'posting', title, body: 'NYC', url });

function setup(opts: { emailError?: boolean } = {}) {
  const emails: { subject: string; html: string }[] = [];
  const notifier = createNotifier({
    sendEmail: async (subject, html) => {
      if (opts.emailError) throw new Error('smtp down');
      emails.push({ subject, html });
    },
  });
  return { notifier, emails };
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

  it('escapes HTML in titles and links', async () => {
    const { notifier, emails } = setup();
    await notifier.sendAlerts([alert('<b>x</b>', 'https://x/?a=1&b=2')]);
    expect(emails[0].html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(emails[0].html).toContain('a=1&amp;b=2');
  });

  it('sends nothing for empty alerts', async () => {
    const { notifier, emails } = setup();
    await notifier.sendAlerts([]);
    expect(emails).toEqual([]);
  });

  it('surfaces an email failure so the run is marked failed', async () => {
    const { notifier } = setup({ emailError: true });
    await expect(notifier.sendAlerts([alert('A')])).rejects.toThrow('smtp down');
  });
});
