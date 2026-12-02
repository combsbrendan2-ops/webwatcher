'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import Button from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { normalizeUrl } from '@/lib/format';
import { addCompany } from './actions';

const SOURCE_NAMES: Record<string, string> = {
  greenhouse: 'Greenhouse', lever: 'Lever', ashby: 'Ashby', smartrecruiters: 'SmartRecruiters', workday: 'Workday', generic: 'careers page',
};

export default function AddCompanyForm() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const toast = useToast();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const res = await addCompany(String(data.get('name') ?? ''), normalizeUrl(String(data.get('url') ?? '')));
      if (res.ok) {
        toast(`Watching ${String(data.get('name')).trim()} via ${SOURCE_NAMES[res.source]} · ${res.count} open posting${res.count === 1 ? '' : 's'} recorded as baseline.`);
        formRef.current?.reset();
        router.refresh();
      } else {
        setError(res.error);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input name="name" placeholder="Company name" required aria-label="Company name" className="sm:max-w-56" disabled={busy} />
        <Input name="url" placeholder="Careers page URL, e.g. boards.greenhouse.io/acme" required aria-label="Careers URL" className="flex-1" disabled={busy} inputMode="url" />
        <Button type="submit" variant="primary" loading={busy}>{!busy && <Plus className="size-4" />}{busy ? 'Checking…' : 'Add company'}</Button>
      </div>
      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
    </form>
  );
}
