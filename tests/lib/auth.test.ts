import { describe, it, expect } from 'vitest';
import { isAllowedEmail } from '@/lib/auth';

describe('isAllowedEmail', () => {
  it('matches case-insensitively', () => {
    expect(isAllowedEmail('Owner@Example.com', 'owner@example.com')).toBe(true);
    expect(isAllowedEmail('owner@example.com', 'OWNER@example.COM')).toBe(true);
  });

  it('ignores surrounding whitespace', () => {
    expect(isAllowedEmail('  owner@example.com ', 'owner@example.com')).toBe(true);
    expect(isAllowedEmail('owner@example.com', ' owner@example.com\n')).toBe(true);
  });

  it('returns false for undefined email', () => {
    expect(isAllowedEmail(undefined, 'owner@example.com')).toBe(false);
  });

  it('returns false for a different email', () => {
    expect(isAllowedEmail('other@example.com', 'owner@example.com')).toBe(false);
  });

  it('returns false when no allowed email is configured', () => {
    expect(isAllowedEmail('owner@example.com', '')).toBe(false);
    expect(isAllowedEmail('owner@example.com', '   ')).toBe(false);
  });
});
