import type { SourceConfig } from '@/lib/types';

export function detectSource(careersUrl: string): SourceConfig {
  const u = new URL(careersUrl);
  const host = u.hostname.toLowerCase();
  const segments = u.pathname.split('/').filter(Boolean);

  if (host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io') {
    const board = segments[0];
    return { type: 'greenhouse', boardId: board, feedUrl: `https://boards-api.greenhouse.io/v1/boards/${board}/jobs` };
  }
  if (host === 'jobs.lever.co') {
    const company = segments[0];
    return { type: 'lever', boardId: company, feedUrl: `https://api.lever.co/v0/postings/${company}?mode=json` };
  }
  if (host === 'jobs.ashbyhq.com') {
    const board = segments[0];
    return { type: 'ashby', boardId: board, feedUrl: `https://api.ashbyhq.com/posting-api/job-board/${board}` };
  }
  if (host === 'jobs.smartrecruiters.com') {
    const company = segments[0];
    return { type: 'smartrecruiters', boardId: company, feedUrl: `https://api.smartrecruiters.com/v1/companies/${company}/postings` };
  }
  if (host.endsWith('.myworkdayjobs.com')) {
    const tenant = host.split('.')[0];
    const locale = /^[a-z]{2}-[A-Z]{2}$/;
    const site = segments.filter((s) => !locale.test(s)).pop() ?? '';
    return { type: 'workday', boardId: tenant, feedUrl: `${u.origin}/wday/cxs/${tenant}/${site}/jobs` };
  }
  return { type: 'generic', feedUrl: careersUrl };
}
