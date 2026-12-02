'use client';

import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import Button from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { createApplication } from '../applications/actions';

export default function AddToApplications({ company, title, url, location, tracked }: {
  company: string; title: string; url: string; location?: string | null; tracked?: boolean;
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>(tracked ? 'done' : 'idle');
  const toast = useToast();
  if (state === 'done') {
    return <span className="inline-flex h-7 items-center gap-1 px-2 text-xs text-success"><Check className="size-3.5" /> Tracking</span>;
  }
  return (
    <Button
      size="sm"
      className="h-7 px-2.5 text-xs"
      loading={state === 'busy'}
      onClick={async () => {
        setState('busy');
        try {
          await createApplication({ company, role: title, link: url, location: location ?? '', status: 'not_started' });
          setState('done');
          toast(`Added ${title} to applications.`);
        } catch (e) {
          setState('idle');
          toast(`Couldn't add: ${(e as Error).message}`, 'error');
        }
      }}
    >
      {state !== 'busy' && <Plus className="size-3.5" />} Track
    </Button>
  );
}
