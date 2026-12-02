import Papa from 'papaparse';
import { APPLICATION_STATUSES, type ApplicationRow, type ApplicationStatus } from './types';

const STATUS_ALIASES: Record<string, ApplicationStatus> = {
  'not started': 'not_started',
  'applied': 'applied',
  'oa': 'online_assessment',
  'online assessment': 'online_assessment',
  'interview': 'interview',
  'superday': 'final_round',
  'final round': 'final_round',
  'final': 'final_round',
  'offer': 'offer',
  'rejected': 'rejected',
  'withdrawn': 'withdrawn',
};

const FIELDS: (keyof ApplicationRow)[] = [
  'company', 'role', 'category', 'location', 'link', 'status', 'applied_on', 'deadline', 'contact', 'next_step', 'notes',
];
const DATE_FIELDS: (keyof ApplicationRow)[] = ['applied_on', 'deadline'];

export function normalizeStatus(raw: string): ApplicationStatus | null {
  const key = raw.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!key) return null;
  if ((APPLICATION_STATUSES as readonly string[]).includes(key.replace(/ /g, '_'))) {
    return key.replace(/ /g, '_') as ApplicationStatus;
  }
  return STATUS_ALIASES[key] ?? null;
}

export function normalizeDate(raw: string): string | null {
  const s = raw.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return s;
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (us) {
    const [, m, d, y] = us;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return null;
}

export function parseApplicationsCsv(
  text: string,
  mapping: Record<string, keyof ApplicationRow>,
): { rows: ApplicationRow[]; errors: string[] } {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  const errors: string[] = parsed.errors.map((e) => `Row ${(e.row ?? 0) + 2}: ${e.message}`);
  const rows: ApplicationRow[] = parsed.data.map((record, i) => {
    const row: ApplicationRow = {
      company: '', role: '', category: '', location: '', link: '',
      status: 'not_started', applied_on: null, deadline: null, contact: '', next_step: '', notes: '',
    };
    for (const [header, field] of Object.entries(mapping)) {
      const value = record[header] ?? '';
      if (field === 'status') {
        const status = normalizeStatus(value);
        if (status) row.status = status;
        else if (value.trim()) errors.push(`Row ${i + 2}: unknown status "${value.trim()}", set to not_started`);
      } else if (DATE_FIELDS.includes(field)) {
        const date = normalizeDate(value);
        if (date) (row as unknown as Record<string, string | null>)[field] = date;
        else if (value.trim()) errors.push(`Row ${i + 2}: unparseable ${field} "${value.trim()}", left empty`);
      } else if (FIELDS.includes(field)) {
        (row as unknown as Record<string, string>)[field] = value;
      }
    }
    return row;
  });
  return { rows, errors };
}

export function toApplicationsCsv(rows: ApplicationRow[]): string {
  return Papa.unparse({
    fields: FIELDS as string[],
    data: rows.map((r) => FIELDS.map((f) => (DATE_FIELDS.includes(f) ? (r[f] as string | null) ?? '' : r[f] ?? ''))),
  });
}
