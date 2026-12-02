'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';
import Papa from 'papaparse';
import { APPLICATION_STATUSES, type ApplicationRow, type ApplicationStatus } from '@/lib/types';
import { parseApplicationsCsv, toApplicationsCsv } from '@/lib/csv';
import {
  createApplication,
  deleteApplication,
  importApplications,
  updateApplication,
} from './actions';

type Row = ApplicationRow & { id: string };
const TEXT_FIELDS = ['company', 'role', 'category', 'location', 'link', 'contact', 'next_step', 'notes'] as const;
const FIELD_LABELS: Record<string, string> = {
  company: 'Company', role: 'Role', category: 'Category', location: 'Location', link: 'Link',
  status: 'Status', applied_on: 'Applied', deadline: 'Deadline', contact: 'Contact', next_step: 'Next step', notes: 'Notes',
};

function EditableCell({
  value, type = 'text', onSave, options,
}: {
  value: string;
  type?: 'text' | 'date' | 'select';
  onSave: (v: string) => void;
  options?: readonly string[];
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  // Enter/blur can both fire for one edit (the input unmounts); save at most once per edit.
  const doneRef = useRef(false);
  const start = () => { doneRef.current = false; setDraft(value); setEditing(true); };
  const finish = (next: string) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setEditing(false);
    if (next !== value) onSave(next);
  };
  if (!editing) {
    return (
      <button type="button" className="w-full min-w-24 text-left" onClick={start}>
        {value || <span className="text-gray-400">—</span>}
      </button>
    );
  }
  if (type === 'select') {
    return (
      <select autoFocus className="w-full border px-1" value={draft}
        onChange={(e) => finish(e.target.value)}
        onBlur={() => finish(draft)}>
        {options!.map((o) => <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>)}
      </select>
    );
  }
  return (
    <input
      autoFocus
      type={type}
      className="w-full border px-1"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => finish(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(draft);
        if (e.key === 'Escape') { doneRef.current = true; setDraft(value); setEditing(false); }
      }}
    />
  );
}

export default function Grid({ initialRows }: { initialRows: Row[] }) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ApplicationStatus>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [importState, setImportState] = useState<null | {
    headers: string[]; data: Record<string, string>[]; mapping: Record<string, string>; errors: string[];
  }>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => Array.from(new Set(rows.map((r) => r.category).filter(Boolean))).sort(), [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) =>
      (!statusFilter || r.status === statusFilter) &&
      (!categoryFilter || r.category === categoryFilter) &&
      (!q || Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q))));
  }, [rows, search, statusFilter, categoryFilter]);

  const patchRow = (id: string, patch: Partial<Row>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    updateApplication(id, patch).catch((e) => setError(String(e.message ?? e)));
  };

  const helper = createColumnHelper<Row>();
  const columns = useMemo(() => [
    ...TEXT_FIELDS.map((f) => helper.accessor(f, {
      header: FIELD_LABELS[f],
      cell: (c) => <EditableCell value={String(c.getValue() ?? '')} onSave={(v) => patchRow(c.row.original.id, { [f]: v } as Partial<Row>)} />,
    })),
    helper.accessor('status', {
      header: 'Status',
      cell: (c) => <EditableCell type="select" options={APPLICATION_STATUSES} value={c.getValue()}
        onSave={(v) => patchRow(c.row.original.id, { status: v as ApplicationStatus })} />,
    }),
    helper.accessor('applied_on', {
      header: 'Applied',
      cell: (c) => <EditableCell type="date" value={c.getValue() ?? ''} onSave={(v) => patchRow(c.row.original.id, { applied_on: v || null })} />,
    }),
    helper.accessor('deadline', {
      header: 'Deadline',
      cell: (c) => <EditableCell type="date" value={c.getValue() ?? ''} onSave={(v) => patchRow(c.row.original.id, { deadline: v || null })} />,
    }),
    helper.display({
      id: 'delete',
      header: '',
      cell: (c) => (
        <button type="button" className="text-red-600" onClick={() => {
          if (!confirm('Delete this row?')) return;
          const id = c.row.original.id;
          setRows((prev) => prev.filter((r) => r.id !== id));
          deleteApplication(id).catch((e) => setError(String(e.message ?? e)));
        }}>Delete</button>
      ),
    }),
  ], []); // eslint-disable-line react-hooks/exhaustive-deps

  const table = useReactTable({
    data: visible,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (r) => r.id,
  });

  const addRow = () => startTransition(async () => {
    try {
      const row = await createApplication();
      setRows((prev) => [...prev, row as Row]);
    } catch (e) { setError(String((e as Error).message)); }
  });

  const exportCsv = () => {
    const blob = new Blob([toApplicationsCsv(visible)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'applications.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onFile = (file: File) => {
    file.text().then((text) => {
      const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
      const headers = parsed.meta.fields ?? [];
      const mapping: Record<string, string> = {};
      for (const h of headers) {
        const norm = h.toLowerCase().replace(/[^a-z]/g, '');
        const match = Object.keys(FIELD_LABELS).find((f) => f.replace(/_/g, '') === norm || FIELD_LABELS[f].toLowerCase().replace(/[^a-z]/g, '') === norm);
        mapping[h] = match ?? '';
      }
      setImportState({ headers, data: parsed.data, mapping, errors: [] });
    });
  };

  const confirmImport = async () => {
    if (!importState) return;
    const fieldMap = Object.fromEntries(Object.entries(importState.mapping).filter(([, f]) => f)) as Record<string, keyof ApplicationRow>;
    const { rows: parsed, errors } = parseApplicationsCsv(Papa.unparse(importState.data), fieldMap);
    try {
      await importApplications(parsed);
      setImportState(null);
      window.location.reload();
    } catch (e) {
      setImportState({ ...importState, errors: [...errors, String((e as Error).message)] });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} className="border px-2 py-1" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as ApplicationStatus | '')} className="border px-2 py-1">
          <option value="">All statuses</option>
          {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
        </select>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="border px-2 py-1">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button type="button" onClick={addRow} className="border px-2 py-1">+ Row</button>
        <button type="button" onClick={() => fileRef.current?.click()} className="border px-2 py-1">Import CSV</button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        <button type="button" onClick={exportCsv} className="border px-2 py-1">Export CSV</button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {importState && (
        <div className="border bg-gray-50 p-3 text-sm">
          <h2 className="mb-2 font-semibold">Map columns</h2>
          {importState.headers.map((h) => (
            <label key={h} className="mb-1 flex items-center gap-2">
              <span className="w-40">{h}</span>
              <select value={importState.mapping[h]} onChange={(e) => setImportState({ ...importState, mapping: { ...importState.mapping, [h]: e.target.value } })} className="border px-2 py-1">
                <option value="">(ignore)</option>
                {Object.keys(FIELD_LABELS).map((f) => <option key={f} value={f}>{FIELD_LABELS[f]}</option>)}
              </select>
            </label>
          ))}
          <p className="mt-2 font-semibold">Preview ({importState.data.length} rows)</p>
          <ul className="list-disc pl-5">
            {importState.data.slice(0, 5).map((r, i) => <li key={i}>{Object.values(r).slice(0, 3).join(' · ')}</li>)}
          </ul>
          {importState.errors.map((e, i) => <p key={i} className="text-red-600">{e}</p>)}
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={confirmImport} className="border bg-black px-2 py-1 text-white">Insert rows</button>
            <button type="button" onClick={() => setImportState(null)} className="border px-2 py-1">Cancel</button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="min-w-full border text-sm">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} className="cursor-pointer border px-2 py-1 text-left" onClick={h.column.getToggleSortingHandler()}>
                    {flexRender(h.column.columnDef.header, h.getContext())}
                    {({ asc: ' ↑', desc: ' ↓' } as Record<string, string>)[h.column.getIsSorted() as string] ?? ''}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr key={r.id} className="odd:bg-white even:bg-gray-50">
                {r.getVisibleCells().map((c) => (
                  <td key={c.id} className="border px-2 py-1 align-top">{flexRender(c.column.columnDef.cell, c.getContext())}</td>
                ))}
              </tr>
            ))}
            {visible.length === 0 && (
              <tr><td className="px-2 py-3 text-gray-500" colSpan={columns.length}>No applications yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
