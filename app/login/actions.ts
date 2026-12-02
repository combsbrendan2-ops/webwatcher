'use server';

import { redirect } from 'next/navigation';
import { getServerSupabase } from '@/lib/supabase/server';
import { isAllowedEmail } from '@/lib/auth';

export async function sendMagicLink(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '');
  if (isAllowedEmail(email, process.env.ALLOWED_EMAIL ?? '')) {
    const supabase = await getServerSupabase();
    await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${process.env.APP_URL}/auth/callback` },
    });
  }
  // Same redirect for allowed and non-allowed emails, so the form reveals nothing.
  redirect('/login?sent=1');
}
