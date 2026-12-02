import { runCheck } from './run';
import { createServiceDb, createPushSubStore } from './db';
import { createEnvNotifier } from './notify';
import { emailConfig } from './email';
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

function requireEnv(names: string[]) {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
}

async function main() {
  requireEnv(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT']);
  const email = emailConfig();
  if (email.kind === 'none') console.warn(`${email.reason} Alerts go to push only.`);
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
