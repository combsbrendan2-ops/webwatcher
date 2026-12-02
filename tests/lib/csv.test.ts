import { describe, it, expect } from 'vitest';
import { parseApplicationsCsv, toApplicationsCsv } from '@/lib/csv';
import type { ApplicationRow } from '@/lib/types';

const identity = {
  company: 'company', role: 'role', category: 'category', location: 'location', link: 'link',
  status: 'status', applied_on: 'applied_on', deadline: 'deadline', contact: 'contact',
  next_step: 'next_step', notes: 'notes',
} as const;

const base: ApplicationRow = {
  company: 'Acme', role: 'Summer Analyst', category: 'Quant', location: 'NYC',
  link: 'https://example.com/jobs/1', status: 'applied', applied_on: '2026-12-02',
  deadline: '2027-01-15', contact: 'recruiter@example.com',
  next_step: '', notes: '',
};

describe('applications CSV', () => {
  it('round-trips rows through toApplicationsCsv and parseApplicationsCsv', () => {
    const rows: ApplicationRow[] = [base, { ...base, company: 'Beta', status: 'offer', applied_on: null }];
    const { rows: parsed, errors } = parseApplicationsCsv(toApplicationsCsv(rows), identity);
    expect(errors).toEqual([]);
    expect(parsed).toEqual(rows);
  });

  it('keeps quoted commas and newlines inside Notes', () => {
    const row = { ...base, notes: 'Asked about "rates", options,\nand a second line' };
    const { rows, errors } = parseApplicationsCsv(toApplicationsCsv([row]), identity);
    expect(errors).toEqual([]);
    expect(rows[0].notes).toBe(row.notes);
  });

  it.each([
    ['Applied ', 'applied'],
    ['  INTERVIEW', 'interview'],
    ['OA', 'online_assessment'],
    ['Superday', 'final_round'],
    ['Not Started', 'not_started'],
  ])('maps status %j to %s', (raw, expected) => {
    const csv = `company,status\nAcme,${JSON.stringify(raw)}`;
    const { rows, errors } = parseApplicationsCsv(csv, { company: 'company', status: 'status' });
    expect(errors).toEqual([]);
    expect(rows[0].status).toBe(expected);
  });

  it('keeps a row with an unknown status as not_started and names the row in an error', () => {
    const csv = 'company,status\nAcme,applied\nBeta,Maybe someday';
    const { rows, errors } = parseApplicationsCsv(csv, { company: 'company', status: 'status' });
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ company: 'Beta', status: 'not_started' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('Row 3');
    expect(errors[0]).toContain('Maybe someday');
  });

  it.each(['12/02/2026', '2026-12-02'])('parses date %s', (raw) => {
    const csv = `company,applied_on\nAcme,${raw}`;
    const { rows } = parseApplicationsCsv(csv, { company: 'company', applied_on: 'applied_on' });
    expect(rows[0].applied_on).toBe('2026-12-02');
  });

  it.each(['01/15/2027', '2027-01-15'])('parses deadline %s', (raw) => {
    const csv = `company,deadline\nAcme,${raw}`;
    const { rows } = parseApplicationsCsv(csv, { company: 'company', deadline: 'deadline' });
    expect(rows[0].deadline).toBe('2027-01-15');
  });

  it('round-trips deadline and contact', () => {
    const row = { ...base, deadline: null, contact: 'Jane, HR' };
    const { rows, errors } = parseApplicationsCsv(toApplicationsCsv([row]), identity);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ deadline: null, contact: 'Jane, HR' });
  });
});
