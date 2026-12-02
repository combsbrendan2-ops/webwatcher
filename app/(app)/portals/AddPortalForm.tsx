'use client';

import { useState } from 'react';
import { addPortal } from './actions';

export default function AddPortalForm() {
  const [error, setError] = useState('');
  return (
    <form
      className="flex flex-wrap items-end gap-2 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const res = await addPortal(String(data.get('label') ?? ''), String(data.get('url') ?? ''));
        if (res.ok) { form.reset(); window.location.reload(); } else setError(res.error);
      }}
    >
      <input name="label" placeholder="Label" required className="border px-2 py-1" />
      <input name="url" type="url" placeholder="Portal URL" required className="w-96 border px-2 py-1" />
      <button type="submit" className="border px-2 py-1">Add portal</button>
      {error && <p className="w-full text-red-600">{error}</p>}
    </form>
  );
}
