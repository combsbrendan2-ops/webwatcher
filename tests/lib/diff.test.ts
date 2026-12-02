import { describe, it, expect } from 'vitest';
import { splitDiff } from '@/lib/diff';

describe('splitDiff', () => {
  it('isolates the changed words', () => {
    expect(splitDiff('Applications are closed for 2027.', 'Applications are open for 2027.')).toEqual({
      prefix: 'Applications are ', removed: 'closed', added: 'open', suffix: ' for 2027.',
    });
  });
  it('handles pure insertion and identical text', () => {
    expect(splitDiff('a c', 'a b c')).toEqual({ prefix: 'a ', removed: '', added: 'b ', suffix: 'c' });
    const same = splitDiff('same', 'same');
    expect(same.removed + same.added).toBe('');
    expect(same.prefix + same.suffix).toBe('same');
  });
});
