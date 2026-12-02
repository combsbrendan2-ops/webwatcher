'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { safeEqual, safeNext, SESSION_COOKIE, SESSION_MAX_AGE, sessionToken } from '@/lib/session';

export async function login(_prev: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
  const password = process.env.APP_PASSWORD;
  const next = safeNext(String(formData.get('next') ?? ''));
  if (!password) redirect(next);

  const attempt = String(formData.get('password') ?? '');
  if (!safeEqual(await sessionToken(attempt), await sessionToken(password))) {
    await new Promise((r) => setTimeout(r, 400)); // slow down guessing
    return { error: 'Incorrect password.' };
  }
  (await cookies()).set(SESSION_COOKIE, await sessionToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  redirect(next);
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/login');
}
