import type { FetchedPosting, Fetcher, SourceConfig } from '@/lib/types';
import { fetchJson, SourceError } from './common';

interface Body { jobs: { id: number | string; title: string; location?: { name?: string }; absolute_url: string }[] }

export async function fetchGreenhouse(src: SourceConfig, fetcher: Fetcher): Promise<FetchedPosting[]> {
  const body = await fetchJson<Body>(fetcher, src.feedUrl);
  if (!Array.isArray(body?.jobs)) throw new SourceError('Greenhouse body missing jobs[]');
  return body.jobs.map((j) => ({
    externalId: String(j.id),
    title: j.title,
    location: j.location?.name,
    url: j.absolute_url,
  }));
}
