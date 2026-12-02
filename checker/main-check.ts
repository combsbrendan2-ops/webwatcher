import { runCheck } from './run';
import { createServiceDb, createPushSubStore } from './db';
import { createEnvNotifier } from './notify';
import type { Fetcher } from '@/lib/types';

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// Desktop Chrome UA and a 20s timeout per request.
const fetcher: Fetcher = (url, init) =>
  fetch(url, {
    ...init,
    headers: { 'user-agent': USER_AGENT, ...(init?.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(20_000),
  });

async function main() {
  const push = createPushSubStore();
  const summary = await runCheck({
    db: createServiceDb(),
    fetcher,
    notifier: createEnvNotifier(push.listSubs, push.deleteSub),
    now: () => new Date(),
  });
  console.log('check summary', JSON.stringify(summary));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
