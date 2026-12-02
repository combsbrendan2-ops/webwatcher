'use client';

import { useEffect } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import Button from '@/components/ui/Button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const config = /not configured|Invalid API key|fetch failed|ENOTFOUND/i.test(error.message);
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <div className="flex size-11 items-center justify-center rounded-full border border-border bg-danger-soft text-danger">
          <AlertTriangle className="size-5" />
        </div>
        <div>
          <h1 className="text-lg font-semibold tracking-tight">{config ? 'Can’t reach the database' : 'Something went wrong'}</h1>
          <p className="mt-1.5 text-sm text-fg-muted">
            {config
              ? 'Check the Supabase environment variables (see .env.example and the README), then retry.'
              : 'The page failed to load. Retrying usually fixes a temporary problem.'}
          </p>
          {error.message && <p className="mt-3 rounded-md border border-border bg-bg-subtle px-3 py-2 font-mono text-xs break-words text-fg-muted">{error.message}</p>}
        </div>
        <Button onClick={reset}><RotateCw className="size-4" /> Try again</Button>
      </div>
    </div>
  );
}
