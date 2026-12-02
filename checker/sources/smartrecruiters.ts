import type { FetchedPosting, Fetcher, SourceConfig } from '@/lib/types';
import { fetchJson, SourceError } from './common';

interface Body {
  content: { id: string; name: string; location?: { city?: string; region?: string; country?: string; fullLocation?: string } }[];
}

export async function fetchSmartRecruiters(src: SourceConfig, fetcher: Fetcher): Promise<FetchedPosting[]> {
  const body = await fetchJson<Body>(fetcher, src.feedUrl);
  if (!Array.isArray(body?.content)) throw new SourceError('SmartRecruiters body missing content[]');
  const company = /\/companies\/([^/]+)\//.exec(src.feedUrl)?.[1] ?? src.boardId ?? '';
  return body.content.map((j) => {
    const loc = j.location;
    const location = loc?.fullLocation ?? ([loc?.city, loc?.region].filter(Boolean).join(', ') || undefined);
    return {
      externalId: String(j.id),
      title: j.name,
      location,
      url: `https://jobs.smartrecruiters.com/${company}/${j.id}`,
    };
  });
}
