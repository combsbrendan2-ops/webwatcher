'use client';

import { useState } from 'react';
import { createApplication } from '../applications/actions';

export default function AddToApplications({ company, title, url }: { company: string; title: string; url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={done}
      className="border px-2 py-0.5 text-xs disabled:opacity-50"
      onClick={async () => {
        await createApplication({ company, role: title, link: url, status: 'not_started' });
        setDone(true);
      }}
    >
      {done ? 'Added' : 'Add to applications'}
    </button>
  );
}
