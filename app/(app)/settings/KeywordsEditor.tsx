'use client';

import { useState, useTransition } from 'react';
import { X } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CardFooter } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { setKeywords } from './actions';

export default function KeywordsEditor({ initial }: { initial: string[] }) {
  const [terms, setTerms] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState('');
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const dirty = terms.join('\n') !== saved.join('\n') || draft.trim() !== '';

  const add = (raw: string) => {
    const next = raw.split(/[,\n]/).map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (next.length) setTerms((prev) => Array.from(new Set([...prev, ...next])));
    setDraft('');
  };

  const save = () => startTransition(async () => {
    const all = Array.from(new Set([...terms, ...draft.split(/[,\n]/).map((t) => t.trim().toLowerCase()).filter(Boolean)]));
    try {
      await setKeywords(all);
      setTerms(all);
      setSaved(all);
      setDraft('');
      toast('Keywords saved.');
    } catch (e) {
      toast(`Couldn't save keywords: ${(e as Error).message}`, 'error');
    }
  });

  return (
    <>
      <div className="p-5">
        <div
          className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-md border border-border bg-bg p-1.5 shadow-sm transition focus-within:border-fg-muted focus-within:ring-[3px] focus-within:ring-ring hover:border-border-strong"
          onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}
        >
          {terms.map((t) => (
            <span key={t} className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-bg-muted pr-1 pl-2.5 text-[13px]">
              {t}
              <button type="button" aria-label={`Remove ${t}`} onClick={() => setTerms((prev) => prev.filter((x) => x !== t))}
                className="rounded p-0.5 text-fg-faint hover:bg-bg-hover hover:text-fg">
                <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            value={draft}
            aria-label="Add keyword"
            placeholder={terms.length ? 'Add another…' : 'e.g. software engineer intern, new grad, quant'}
            onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setDraft(e.target.value))}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text');
              if (/[,\n]/.test(text)) { e.preventDefault(); add(draft + text); }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); add(draft); }
              if (e.key === 'Backspace' && !draft && terms.length) setTerms((prev) => prev.slice(0, -1));
            }}
            onBlur={() => draft.trim() && add(draft)}
            className="h-7 min-w-40 flex-1 bg-transparent px-1.5 text-sm outline-none placeholder:text-fg-faint"
          />
        </div>
      </div>
      <CardFooter hint="Press Enter or comma to add. Matched against job titles as whole words, ignoring case.">
        {dirty && <Button size="sm" variant="ghost" onClick={() => { setTerms(saved); setDraft(''); }}>Discard</Button>}
        <Button size="sm" variant="primary" disabled={!dirty} loading={pending} onClick={save}>Save</Button>
      </CardFooter>
    </>
  );
}
