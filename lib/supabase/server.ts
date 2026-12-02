import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Server-side database client.
 *
 * Row-level security only admits the allow-listed account, and the app has no Supabase
 * login, so pages use the service role / secret key when it is set. That key never reaches the
 * browser: this module is server-only. Access to the app itself is gated by middleware
 * (APP_PASSWORD). Without a service key it falls back to the anon key and the user's
 * Supabase session cookie, if any.
 */
export async function getServerSupabase() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  // The Vercel Supabase integration sets SUPABASE_SECRET_KEY (newer) or SUPABASE_SERVICE_ROLE_KEY (older).
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url) throw new Error('Database is not configured: set SUPABASE_URL (see .env.example).');

  if (serviceKey) {
    return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  const cookieStore = await cookies();
  if (!anonKey) throw new Error('Database is not configured: set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY (see .env.example).');
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component; nothing refreshes the session here.
        }
      },
    },
  });
}
