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

export function isPriorityPortalChange(newText: string, keywords: string[]): boolean {
  return matchKeywords(newText, [...PRIORITY_WORDS, ...keywords]).length > 0;
}
