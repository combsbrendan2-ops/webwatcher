import type { FetchedPosting, Fetcher, SourceConfig } from '@/lib/types';
import { fetchGreenhouse } from './greenhouse';
import { fetchLever } from './lever';
import { fetchAshby } from './ashby';
import { fetchSmartRecruiters } from './smartrecruiters';
import { fetchWorkday } from './workday';
import { fetchGeneric } from './generic';

export { SourceError, normalizeJobUrl } from './common';
export { detectSource } from './detect';

export function fetchPostings(src: SourceConfig, fetcher: Fetcher): Promise<FetchedPosting[]> {
  switch (src.type) {
    case 'greenhouse': return fetchGreenhouse(src, fetcher);
    case 'lever': return fetchLever(src, fetcher);
    case 'ashby': return fetchAshby(src, fetcher);
    case 'smartrecruiters': return fetchSmartRecruiters(src, fetcher);
    case 'workday': return fetchWorkday(src, fetcher);
    case 'generic': return fetchGeneric(src, fetcher);
  }
}
