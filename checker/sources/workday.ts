import type { FetchedPosting, Fetcher, SourceConfig } from '@/lib/types';
import { fetchText, SourceError } from './common';

interface Page { total: number; jobPostings: { title: string; externalPath: string; locationsText?: string }[] }

const PAGE_SIZE = 20;

export async function fetchWorkday(src: SourceConfig, fetcher: Fetcher): Promise<FetchedPosting[]> {
  const origin = new URL(src.feedUrl).origin;
  const site = new URL(src.feedUrl).pathname.split('/').filter(Boolean).pop();
  const out: FetchedPosting[] = [];
  let offset = 0;
  let total = Infinity;
  while (offset < total) {
    const text = await fetchText(fetcher, src.feedUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ appliedFacets: {}, limit: PAGE_SIZE, offset, searchText: '' }),
    });
    let page: Page;
    try {
      page = JSON.parse(text) as Page;
    } catch {
      throw new SourceError('Workday body is not JSON');
    }
    if (!Array.isArray(page?.jobPostings)) throw new SourceError('Workday body missing jobPostings[]');
    total = page.total;
    for (const j of page.jobPostings) {
      out.push({
        externalId: j.externalPath,
        title: j.title,
        location: j.locationsText,
        url: `${origin}/${site}${j.externalPath}`,
      });
    }
    if (page.jobPostings.length === 0) break;
    offset += PAGE_SIZE;
  }
  return out;
}
