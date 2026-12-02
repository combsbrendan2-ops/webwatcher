const WORD_CHAR = '\\p{L}\\p{N}';

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Returns the keyword phrases that occur in `text` as whole words, case-insensitively. */
export function matchKeywords(text: string, keywords: string[]): string[] {
  return keywords
    .map((k) => k.trim())
    .filter((k) => k.length > 0)
    .filter((k) => {
      const re = new RegExp(`(?<![${WORD_CHAR}])${escapeRegex(k)}(?![${WORD_CHAR}])`, 'iu');
      return re.test(text);
    });
}
