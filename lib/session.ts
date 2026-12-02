/**
 * Optional password gate. When APP_PASSWORD is set, the app requires a session cookie
 * holding an HMAC of the password; changing the password signs everyone out.
 * Uses Web Crypto so it runs in middleware (edge) and in Node.
 */
export const SESSION_COOKIE = 'jt_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

export async function sessionToken(password: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode('job-tracker-session-v1'));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time comparison of two strings. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isValidSession(cookie: string | undefined, password: string | undefined): Promise<boolean> {
  if (!password) return true; // gate disabled
  if (!cookie) return false;
  return safeEqual(cookie, await sessionToken(password));
}

/** Only same-site relative paths are allowed as post-login redirects. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/';
  return next;
}
