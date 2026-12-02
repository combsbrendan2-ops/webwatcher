import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Server-side database client.
 *
 * Row-level security only admits the allow-listed account, and the app has no Supabase
 * login, so pages use the service role key when it is set. That key never reaches the
 * browser: this module is server-only. Access to the app itself is gated by middleware
 * (APP_PASSWORD). Without a service key it falls back to the anon key and the user's
 * Supabase session cookie, if any.
 */
export async function getServerSupabase() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error('Database is not configured: set NEXT_PUBLIC_SUPABASE_URL (see .env.example).');

  if (serviceKey) {
    return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  const cookieStore = await cookies();
  return createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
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
