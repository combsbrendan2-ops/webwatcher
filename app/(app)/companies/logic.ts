import { detectSource, fetchPostings, SourceError } from '@/checker/sources';
import type { Fetcher, SourceConfig, SourceType } from '@/lib/types';

export type AddCompanyResult = { ok: true; source: SourceType; count: number } | { ok: false; error: string };

export interface AddCompanyDeps {
  fetcher: Fetcher;
  saveCompany: (row: { name: string; careers_url: string; source: SourceConfig }) => Promise<void>;
}

/** Validates the careers URL by fetching it once, then saves the company. Nothing is saved on failure. */
export async function addCompanyWith(deps: AddCompanyDeps, name: string, careersUrl: string): Promise<AddCompanyResult> {
  const trimmedName = name.trim();
  if (!trimmedName) return { ok: false, error: 'Company name is required.' };

  let source: SourceConfig;
  try {
    source = detectSource(careersUrl.trim());
  } catch {
    return { ok: false, error: 'That is not a valid URL.' };
  }

  let count: number;
  try {
    count = (await fetchPostings(source, deps.fetcher)).length;
  } catch (e) {
    const reason = e instanceof SourceError && e.status
      ? `HTTP ${e.status}`
      : (e as Error).message;
    return { ok: false, error: `Could not read the careers page (${reason}).` };
  }

  await deps.saveCompany({ name: trimmedName, careers_url: careersUrl.trim(), source });
  return { ok: true, source: source.type, count };
}
