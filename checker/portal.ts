import { createHash } from 'node:crypto';
import * as cheerio from 'cheerio';
import { matchKeywords } from './keywords';

const PRIORITY_WORDS = ['apply', 'open', 'now accepting'];
const NOISE_SELECTORS = 'script, style, noscript, nav, header, footer';

export function extractMainText(html: string): string {
  const $ = cheerio.load(html);
  $(NOISE_SELECTORS).remove();
  return $('body').text().replace(/\s+/g, ' ').trim();
}

export function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export function diffSnippet(before: string, after: string, max = 300): { before: string; after: string } {
  let i = 0;
  const limit = Math.min(before.length, after.length);
  while (i < limit && before[i] === after[i]) i++;
  const start = Math.max(0, i - 50);
  return {
    before: before.slice(start, start + max),
    after: after.slice(start, start + max),
  };
}

/**
 * A change is priority when a priority word or keyword appears in the new text. When the
 * previous text is known, only terms that are newly present count: most careers pages
 * always say "apply" or "open" somewhere, and that alone shouldn't alert on every edit.
 */
export function isPriorityPortalChange(newText: string, keywords: string[], oldText?: string): boolean {
  const terms = [...PRIORITY_WORDS, ...keywords];
  const now = matchKeywords(newText, terms);
  if (oldText === undefined) return now.length > 0;
  const before = new Set(matchKeywords(oldText, terms).map((t) => t.toLowerCase()));
  return now.some((t) => !before.has(t.toLowerCase()));
}
