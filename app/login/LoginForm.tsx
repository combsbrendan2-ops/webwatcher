'use client';

import { useActionState } from 'react';
import { ArrowRight } from 'lucide-react';
import Button from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { login } from './actions';

export default function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="flex flex-col gap-3 rounded-xl border border-border bg-bg p-6 shadow-md">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="password" className="text-[13px] font-medium">Password</label>
      <Input id="password" name="password" type="password" autoComplete="current-password" autoFocus required aria-invalid={!!state?.error} />
      {state?.error && <p role="alert" className="text-[13px] text-danger">{state.error}</p>}
      <Button type="submit" variant="primary" loading={pending} className="mt-1 w-full">
        Continue {!pending && <ArrowRight className="size-4" />}
      </Button>
    </form>
  );
}
