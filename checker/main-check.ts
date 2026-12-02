import { runCheck, type Notifier } from './run';
import { createServiceDb } from './db';
import type { Alert, Fetcher } from '@/lib/types';

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// Desktop Chrome UA and a 20s timeout per request.
const fetcher: Fetcher = (url, init) =>
  fetch(url, {
    ...init,
    headers: { 'user-agent': USER_AGENT, ...(init?.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(20_000),
  });

// Placeholder until checker/notify.ts (Task 7) provides the real email + push notifier.
const logNotifier: Notifier = {
  async sendAlerts(alerts: Alert[]) {
    for (const a of alerts) console.log(`[alert:not-sent] ${a.kind} ${a.title} ${a.url}`);
  },
};

async function main() {
  const summary = await runCheck({
    db: createServiceDb(),
    fetcher,
    notifier: logNotifier,
    now: () => new Date(),
  });
  console.log('check summary', JSON.stringify(summary));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
