import { describe, it, expect } from 'vitest';
import { matchKeywords } from '@/checker/keywords';

describe('matchKeywords', () => {
  it('returns the matched phrases', () => {
    expect(matchKeywords('2027 Summer Analyst – NYC', ['summer analyst', 'quant'])).toEqual(['summer analyst']);
  });

  it('is case-insensitive', () => {
    expect(matchKeywords('QUANT TRADER', ['quant'])).toEqual(['quant']);
  });

  it('matches whole words only', () => {
    expect(matchKeywords('International Relations Officer', ['intern'])).toEqual([]);
    expect(matchKeywords('Summer Intern', ['intern'])).toEqual(['intern']);
  });

  it('returns nothing for an empty keyword list', () => {
    expect(matchKeywords('Quant Trader Intern', [])).toEqual([]);
  });
});
