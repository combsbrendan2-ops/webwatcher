import { NextResponse, type NextRequest } from 'next/server';
import { isValidSession, SESSION_COOKIE } from '@/lib/session';

export async function middleware(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();
  if (await isValidSession(request.cookies.get(SESSION_COOKIE)?.value, password)) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const login = new URL('/login', request.url);
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== '/') login.searchParams.set('next', next);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except the login page, Next internals and public static files the
  // PWA needs before signing in (service worker, manifest, icons).
  matcher: ['/((?!login|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/).*)'],
};
