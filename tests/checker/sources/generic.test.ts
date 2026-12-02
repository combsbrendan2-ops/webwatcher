import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fetchPostings } from '@/checker/sources';
import { normalizeJobUrl } from '@/checker/sources/common';
import type { Fetcher, SourceConfig } from '@/lib/types';

const fixture = (name: string) => readFileSync(path.join(__dirname, '../../fixtures/sources', name), 'utf8');
const pageFetcher = (name: string): Fetcher => async () => new Response(fixture(name), { status: 200, headers: { 'content-type': 'text/html' } });
const src: SourceConfig = { type: 'generic', feedUrl: 'https://careers.example.com/open-positions' };

describe('generic source', () => {
  it('extracts job-like anchors, skipping nav, footer, mailto and hash links', async () => {
    const jobs = await fetchPostings(src, pageFetcher('generic-a.html'));
    expect(jobs.map((j) => j.title)).toEqual(['Senior Analyst – New York', 'Data Engineer role']);
    expect(jobs.every((j) => j.url.startsWith('https://'))).toBe(true);
  });

  it('Review Focus 1: rotating query strings and fragments do not change externalId', async () => {
    const a = await fetchPostings(src, pageFetcher('generic-a.html'));
    const b = await fetchPostings(src, pageFetcher('generic-b.html'));
    expect(a.map((j) => j.externalId)).toEqual(b.map((j) => j.externalId));
    expect(a[0].externalId).toBe('https://careers.example.com/careers/senior-analyst');
  });

  it('normalizeJobUrl drops query, hash, lowercases host and strips trailing slash', () => {
    expect(normalizeJobUrl('HTTPS://Careers.Example.com/Jobs/1/?utm=a#x')).toBe('https://careers.example.com/Jobs/1');
    expect(normalizeJobUrl('https://careers.example.com/')).toBe('https://careers.example.com/');
  });

  it('dedupes repeated links', async () => {
    const html = '<a href="/careers/x">Engineer role</a><a href="/careers/x?y=1">Engineer role</a>';
    const jobs = await fetchPostings(src, async () => new Response(html, { status: 200 }));
    expect(jobs).toHaveLength(1);
  });
});
