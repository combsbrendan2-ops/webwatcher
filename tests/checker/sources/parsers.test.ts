import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fetchPostings } from '@/checker/sources';
import { SourceError } from '@/checker/sources/common';
import type { Fetcher, SourceConfig } from '@/lib/types';

const fixture = (name: string) => readFileSync(path.join(__dirname, '../../fixtures/sources', name), 'utf8');
const stub = (body: string, status = 200): Fetcher => async () => new Response(body, { status });

describe('source parsers', () => {
  it('greenhouse', async () => {
    const src: SourceConfig = { type: 'greenhouse', feedUrl: 'https://boards-api.greenhouse.io/v1/boards/acme/jobs' };
    const jobs = await fetchPostings(src, stub(fixture('greenhouse.json')));
    expect(jobs).toEqual([
      { externalId: '1001', title: 'Quant Analyst', location: 'New York, NY', url: 'https://boards.greenhouse.io/acme/jobs/1001' },
      { externalId: '1002', title: 'Software Engineer', location: 'Remote', url: 'https://boards.greenhouse.io/acme/jobs/1002' },
    ]);
  });

  it('lever', async () => {
    const src: SourceConfig = { type: 'lever', feedUrl: 'https://api.lever.co/v0/postings/acme?mode=json' };
    const jobs = await fetchPostings(src, stub(fixture('lever.json')));
    expect(jobs.map((j) => [j.externalId, j.title, j.location, j.url])).toEqual([
      ['lv-1', 'Data Scientist', 'Chicago, IL', 'https://jobs.lever.co/acme/lv-1'],
      ['lv-2', 'Designer', 'Remote', 'https://jobs.lever.co/acme/lv-2'],
    ]);
  });

  it('ashby', async () => {
    const src: SourceConfig = { type: 'ashby', feedUrl: 'https://api.ashbyhq.com/posting-api/job-board/acme' };
    const jobs = await fetchPostings(src, stub(fixture('ashby.json')));
    expect(jobs.map((j) => [j.externalId, j.title, j.location, j.url])).toEqual([
      ['ab-1', 'Research Intern', 'Boston, MA', 'https://jobs.ashbyhq.com/acme/ab-1'],
      ['ab-2', 'Product Manager', 'Remote', 'https://jobs.ashbyhq.com/acme/ab-2'],
    ]);
  });

  it('smartrecruiters', async () => {
    const src: SourceConfig = { type: 'smartrecruiters', feedUrl: 'https://api.smartrecruiters.com/v1/companies/Acme/postings' };
    const jobs = await fetchPostings(src, stub(fixture('smartrecruiters.json')));
    expect(jobs.map((j) => [j.externalId, j.title, j.location])).toEqual([
      ['743999', 'Operations Associate', 'Austin, TX, United States'],
      ['744000', 'Analyst', 'Denver, CO, United States'],
    ]);
    expect(jobs[0].url).toMatch(/^https:\/\/jobs\.smartrecruiters\.com\/Acme\/743999/);
  });

  it('workday paginates by offset and returns every posting', async () => {
    const src: SourceConfig = { type: 'workday', feedUrl: 'https://acme.wd5.myworkdayjobs.com/wday/cxs/acme/External/jobs' };
    const calls: { method?: string; offset: number }[] = [];
    const fetcher: Fetcher = async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      calls.push({ method: init?.method, offset: body.offset });
      return new Response(fixture(body.offset === 0 ? 'workday-page-1.json' : 'workday-page-2.json'), { status: 200 });
    };
    const jobs = await fetchPostings(src, fetcher);
    expect(calls).toEqual([{ method: 'POST', offset: 0 }, { method: 'POST', offset: 20 }]);
    expect(jobs).toHaveLength(25);
    expect(jobs[0]).toMatchObject({ externalId: '/job/Remote/Role-0_R-0000', title: 'Role 0', location: 'Remote' });
    expect(jobs[0].url.startsWith('https://acme.wd5.myworkdayjobs.com/')).toBe(true);
    expect(jobs[0].url.endsWith('/job/Remote/Role-0_R-0000')).toBe(true);
  });

  it('throws SourceError with status on non-2xx', async () => {
    const src: SourceConfig = { type: 'greenhouse', feedUrl: 'https://boards-api.greenhouse.io/v1/boards/acme/jobs' };
    const err = await fetchPostings(src, stub('nope', 500)).catch((e) => e);
    expect(err).toBeInstanceOf(SourceError);
    expect(err.status).toBe(500);
  });

  it('throws SourceError when an HTML page is returned where JSON is expected', async () => {
    const src: SourceConfig = { type: 'lever', feedUrl: 'https://api.lever.co/v0/postings/acme?mode=json' };
    const err = await fetchPostings(src, stub('<!doctype html><html><body>Blocked</body></html>')).catch((e) => e);
    expect(err).toBeInstanceOf(SourceError);
  });
});
