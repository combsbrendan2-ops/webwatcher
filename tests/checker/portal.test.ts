import { describe, it, expect } from 'vitest';
import { extractMainText, hashText, diffSnippet, isPriorityPortalChange } from '@/checker/portal';

describe('extractMainText', () => {
  it('drops script, style, nav, header and footer and collapses whitespace', () => {
    const html = `<html><head><style>p{}</style><script>var x=1</script></head>
      <body><nav>Menu</nav><header>Logo</header><main>  Applications   are\n open </main><footer>© 2026</footer></body></html>`;
    expect(extractMainText(html)).toBe('Applications are open');
  });

  it('produces equal hashes when only script nonces, CSRF inputs and footer timestamps differ', () => {
    const a = `<body><script nonce="aaa">x()</script><form><input type="hidden" name="csrf" value="111"><p>Now accepting</p></form><footer>Updated 10:01</footer></body>`;
    const b = `<body><script nonce="bbb">x()</script><form><input type="hidden" name="csrf" value="999"><p>Now accepting</p></form><footer>Updated 11:45</footer></body>`;
    expect(hashText(extractMainText(a))).toBe(hashText(extractMainText(b)));
  });
});

describe('hashText', () => {
  it('returns a sha256 hex digest', () => {
    expect(hashText('abc')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashText('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('diffSnippet', () => {
  it('returns windows around the first difference, capped at max', () => {
    const before = 'a'.repeat(400) + 'CLOSED' + 'b'.repeat(400);
    const after = 'a'.repeat(400) + 'OPEN' + 'b'.repeat(400);
    const snip = diffSnippet(before, after);
    expect(snip.before.length).toBeLessThanOrEqual(300);
    expect(snip.after.length).toBeLessThanOrEqual(300);
    expect(snip.before).toContain('CLOSED');
    expect(snip.after).toContain('OPEN');
  });
});

describe('isPriorityPortalChange', () => {
  it('treats "now accepting" as priority', () => {
    expect(isPriorityPortalChange('Applications are now accepting', [])).toBe(true);
  });

  it('treats "open" as priority', () => {
    expect(isPriorityPortalChange('Applications open soon', [])).toBe(true);
  });

  it('ignores text with no priority word', () => {
    expect(isPriorityPortalChange('Check back later', [])).toBe(false);
  });

  it('treats a user keyword as priority', () => {
    expect(isPriorityPortalChange('Quant roles posted', ['quant'])).toBe(true);
  });

  it('with the previous text, only newly present terms count', () => {
    const before = 'Apply here when roles open. Applications closed for 2027.';
    expect(isPriorityPortalChange('Apply here when roles open. Applications closed for 2028.', [], before)).toBe(false);
    expect(isPriorityPortalChange('Apply here when roles open. Now accepting applications for 2027.', [], before)).toBe(true);
    expect(isPriorityPortalChange('Apply here when roles open. Quant roles posted.', ['quant'], before)).toBe(true);
  });
});
