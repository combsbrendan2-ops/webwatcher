import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { addCompanyWith } from '@/app/(app)/companies/logic';
import type { Fetcher } from '@/lib/types';

const greenhouse = readFileSync(path.join(__dirname, '../fixtures/sources/greenhouse.json'), 'utf8');
const stub = (body: string, status = 200): Fetcher => async () => new Response(body, { status });

describe('addCompany', () => {
  it('a valid Greenhouse URL is saved and reports source and count', async () => {
    const saved: unknown[] = [];
    const res = await addCompanyWith(
      { fetcher: stub(greenhouse), saveCompany: async (row) => { saved.push(row); } },
      'Acme',
      'https://boards.greenhouse.io/acme',
    );
    expect(res).toEqual({ ok: true, source: 'greenhouse', count: 2 });
    expect(saved).toEqual([expect.objectContaining({ name: 'Acme', careers_url: 'https://boards.greenhouse.io/acme' })]);
  });

  it('a fetch error fails fast with the HTTP status and saves nothing', async () => {
    const saved: unknown[] = [];
    const res = await addCompanyWith(
      { fetcher: stub('missing', 404), saveCompany: async (row) => { saved.push(row); } },
      'Acme',
      'https://boards.greenhouse.io/acme',
    );
    expect(res.ok).toBe(false);
    expect(res.ok === false && res.error).toContain('404');
    expect(saved).toEqual([]);
  });

  it('non-URL input is rejected', async () => {
    const res = await addCompanyWith({ fetcher: stub(greenhouse), saveCompany: async () => {} }, 'Acme', 'not a url');
    expect(res.ok).toBe(false);
  });
});
