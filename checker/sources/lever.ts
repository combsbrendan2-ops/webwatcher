import type { FetchedPosting, Fetcher, SourceConfig } from '@/lib/types';
import { fetchJson, SourceError } from './common';

interface Item { id: string; text: string; categories?: { location?: string }; hostedUrl: string }

export async function fetchLever(src: SourceConfig, fetcher: Fetcher): Promise<FetchedPosting[]> {
  const body = await fetchJson<Item[]>(fetcher, src.feedUrl);
  if (!Array.isArray(body)) throw new SourceError('Lever body is not an array');
  return body.map((j) => ({
    externalId: j.id,
    title: j.text,
    location: j.categories?.location,
    url: j.hostedUrl,
  }));
}
