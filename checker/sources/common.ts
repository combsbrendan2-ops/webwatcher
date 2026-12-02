import type { Fetcher } from '@/lib/types';

export class SourceError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'SourceError';
    this.status = status;
  }
}

/** Stable identity for a job URL: drops query and hash, lowercases host, strips trailing slash. */
export function normalizeJobUrl(url: string): string {
  const u = new URL(url);
  const path = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, '') : u.pathname;
  return `${u.protocol}//${u.host.toLowerCase()}${path}`;
}

export async function fetchText(fetcher: Fetcher, url: string, init?: RequestInit): Promise<string> {
  const res = await fetcher(url, init);
  if (!res.ok) throw new SourceError(`HTTP ${res.status} from ${new URL(url).host}`, res.status);
  return res.text();
}

export async function fetchJson<T>(fetcher: Fetcher, url: string, init?: RequestInit): Promise<T> {
  const text = await fetchText(fetcher, url, init);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SourceError(`Expected JSON from ${new URL(url).host}, got unparseable body`);
  }
}
