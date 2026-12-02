import * as cheerio from 'cheerio';
import type { FetchedPosting, Fetcher, SourceConfig } from '@/lib/types';
import { fetchText, normalizeJobUrl } from './common';

const JOB_WORDS = /job|career|position|opening|requisition|apply/i;
const SKIP_CONTAINERS = 'nav, footer, header';

export async function fetchGeneric(src: SourceConfig, fetcher: Fetcher): Promise<FetchedPosting[]> {
  const html = await fetchText(fetcher, src.feedUrl);
  const $ = cheerio.load(html);
  const seen = new Set<string>();
  const out: FetchedPosting[] = [];

  $('a[href]').each((_, el) => {
    const $a = $(el);
    const href = ($a.attr('href') ?? '').trim();
    if (!href || href.startsWith('#') || /^(mailto|javascript|tel):/i.test(href)) return;
    if ($a.closest(SKIP_CONTAINERS).length > 0) return;

    const title = $a.text().replace(/\s+/g, ' ').trim();
    if (title.length < 4 || title.length > 150) return;
    if (!JOB_WORDS.test(href) && !JOB_WORDS.test(title)) return;

    let absolute: string;
    try {
      absolute = new URL(href, src.feedUrl).toString();
    } catch {
      return;
    }
    const externalId = normalizeJobUrl(absolute);
    if (seen.has(externalId)) return;
    seen.add(externalId);
    out.push({ externalId, title, url: absolute });
  });
  return out;
}
