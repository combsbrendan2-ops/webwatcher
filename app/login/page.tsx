import type { Metadata } from 'next';
import LoginForm from './LoginForm';
import Logo from '@/components/shell/Logo';
import { safeNext } from '@/lib/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg-subtle px-4">
      <div className="w-full max-w-sm animate-slide-up">
        <div className="mb-8 flex flex-col items-center gap-4 text-center">
          <Logo className="size-10" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Sign in to Job Tracker</h1>
            <p className="mt-1 text-sm text-fg-muted">Enter the app password to continue.</p>
          </div>
        </div>
        <LoginForm next={safeNext(next)} />
      </div>
    </div>
  );
}
