'use client';

import { useState } from 'react';
import { addCompany } from './actions';

export default function AddCompanyForm() {
  const [message, setMessage] = useState<string>('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    const res = await addCompany(String(data.get('name') ?? ''), String(data.get('url') ?? ''));
    setBusy(false);
    if (res.ok) {
      setMessage(`Added (${res.source}, ${res.count} postings found now).`);
      form.reset();
      window.location.reload();
    } else {
      setMessage(res.error);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2 text-sm">
      <input name="name" placeholder="Company" required className="border px-2 py-1" />
      <input name="url" placeholder="Careers URL" type="url" required className="w-96 border px-2 py-1" />
      <button type="submit" disabled={busy} className="border px-2 py-1">{busy ? 'Checking…' : 'Add company'}</button>
      {message && <p className="w-full">{message}</p>}
    </form>
  );
}
