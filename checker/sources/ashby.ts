import type { FetchedPosting, Fetcher, SourceConfig } from '@/lib/types';
import { fetchJson, SourceError } from './common';

interface Body { jobs: { id: string; title: string; location?: string; jobUrl: string }[] }

export async function fetchAshby(src: SourceConfig, fetcher: Fetcher): Promise<FetchedPosting[]> {
  const body = await fetchJson<Body>(fetcher, src.feedUrl);
  if (!Array.isArray(body?.jobs)) throw new SourceError('Ashby body missing jobs[]');
  return body.jobs.map((j) => ({ externalId: j.id, title: j.title, location: j.location, url: j.jobUrl }));
}
