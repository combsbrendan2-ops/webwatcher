import { describe, it, expect } from 'vitest';
import { detectSource } from '@/checker/sources/detect';

describe('detectSource', () => {
  it.each([
    ['https://boards.greenhouse.io/acme', 'greenhouse', 'https://boards-api.greenhouse.io/v1/boards/acme/jobs'],
    ['https://job-boards.greenhouse.io/acme', 'greenhouse', 'https://boards-api.greenhouse.io/v1/boards/acme/jobs'],
    ['https://jobs.lever.co/acme', 'lever', 'https://api.lever.co/v0/postings/acme?mode=json'],
    ['https://jobs.ashbyhq.com/acme', 'ashby', 'https://api.ashbyhq.com/posting-api/job-board/acme'],
    ['https://jobs.smartrecruiters.com/Acme', 'smartrecruiters', 'https://api.smartrecruiters.com/v1/companies/Acme/postings'],
    ['https://acme.wd5.myworkdayjobs.com/en-US/External', 'workday', 'https://acme.wd5.myworkdayjobs.com/wday/cxs/acme/External/jobs'],
    ['https://careers.example.com/jobs', 'generic', 'https://careers.example.com/jobs'],
  ])('detects %s as %s', (url, type, feedUrl) => {
    const src = detectSource(url);
    expect(src.type).toBe(type);
    expect(src.feedUrl).toBe(feedUrl);
  });
});
