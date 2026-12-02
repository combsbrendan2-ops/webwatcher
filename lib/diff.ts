/**
 * Splits two strings into shared prefix, the differing middles, and shared suffix,
 * snapped to word boundaries, so a UI can highlight just what changed.
 */
export function splitDiff(before: string, after: string): { prefix: string; removed: string; added: string; suffix: string } {
  let start = 0;
  const max = Math.min(before.length, after.length);
  while (start < max && before[start] === after[start]) start++;
  const word = (c: string | undefined) => c !== undefined && /\S/.test(c);
  // Don't split a word: back the prefix up to the start of the word it ends inside.
  while (start > 0 && word(before[start - 1]) && (word(before[start]) || word(after[start]))) start--;

  let end = 0;
  while (end < max - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  while (end > 0 && word(before[before.length - end]) && (word(before[before.length - end - 1]) || word(after[after.length - end - 1]))) end--;

  return {
    prefix: before.slice(0, start),
    removed: before.slice(start, before.length - end),
    added: after.slice(start, after.length - end),
    suffix: before.slice(before.length - end),
  };
}
