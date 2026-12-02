'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import Button from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { normalizeUrl } from '@/lib/format';
import { addPortal } from './actions';

export default function AddPortalForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const toast = useToast();

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setError('');
        try {
          const res = await addPortal(String(data.get('label') ?? ''), normalizeUrl(String(data.get('url') ?? '')));
          if (res.ok) {
            formRef.current?.reset();
            toast(`Watching ${String(data.get('label')).trim()}. Its first check sets the baseline.`);
            router.refresh();
          } else setError(res.error);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input name="label" placeholder="Label, e.g. Acme 2027 internships" required aria-label="Label" className="sm:max-w-64" disabled={busy} />
        <Input name="url" placeholder="Portal URL" required aria-label="Portal URL" className="flex-1" disabled={busy} inputMode="url" />
        <Button type="submit" variant="primary" loading={busy}>{!busy && <Plus className="size-4" />} Add portal</Button>
      </div>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
    </form>
  );
}
