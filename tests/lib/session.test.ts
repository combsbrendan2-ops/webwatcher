import { describe, it, expect } from 'vitest';
import { isValidSession, safeEqual, safeNext, sessionToken } from '@/lib/session';

describe('session gate', () => {
  it('is open when no password is configured', async () => {
    expect(await isValidSession(undefined, undefined)).toBe(true);
  });
  it('accepts only the token for the current password', async () => {
    const token = await sessionToken('hunter2');
    expect(await isValidSession(token, 'hunter2')).toBe(true);
    expect(await isValidSession(token, 'changed')).toBe(false);
    expect(await isValidSession(undefined, 'hunter2')).toBe(false);
    expect(await isValidSession('x', 'hunter2')).toBe(false);
  });
  it('compares strings', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'ab')).toBe(false);
  });
  it('only allows relative redirects', () => {
    expect(safeNext('/applications?x=1')).toBe('/applications?x=1');
    expect(safeNext('//evil.com')).toBe('/');
    expect(safeNext('/\\evil.com')).toBe('/');
    expect(safeNext('https://evil.com')).toBe('/');
    expect(safeNext(null)).toBe('/');
  });
});
