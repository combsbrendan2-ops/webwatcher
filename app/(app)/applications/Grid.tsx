'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';
import Papa from 'papaparse';
import {
  ArrowDown, ArrowUp, ChevronsUpDown, Download, ExternalLink, FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload, X,
} from 'lucide-react';
import { APPLICATION_STATUSES, type ApplicationRow, type ApplicationStatus } from '@/lib/types';
import { parseApplicationsCsv, toApplicationsCsv } from '@/lib/csv';
import { STATUS_LABELS, STATUS_ORDER, CLOSED_STATUSES } from '@/lib/status';
import { daysUntil, formatDate, hostname, relativeDay } from '@/lib/format';
import { cn } from '@/lib/cn';
import Button from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import Dialog from '@/components/ui/Dialog';
import EmptyState from '@/components/ui/EmptyState';
import Kbd from '@/components/ui/Kbd';
import StatusBadge, { StatusDot } from '@/components/ui/StatusBadge';
import { useToast } from '@/components/ui/Toast';
import { createApplication, deleteApplication, importApplications, updateApplication } from './actions';

type Row = ApplicationRow & { id: string };
type TextField = 'company' | 'role' | 'category' | 'location' | 'contact' | 'next_step' | 'notes';

const FIELD_LABELS: Record<string, string> = {
  company: 'Company', role: 'Role', category: 'Category', location: 'Location', link: 'Link',
  status: 'Status', applied_on: 'Applied', deadline: 'Deadline', contact: 'Contact', next_step: 'Next step', notes: 'Notes',
};
const COLUMN_WIDTH: Record<string, string> = {
  company: 'min-w-44', role: 'min-w-52', status: 'min-w-44', category: 'min-w-32', location: 'min-w-36', link: 'min-w-40',
  applied_on: 'min-w-32', deadline: 'min-w-36', contact: 'min-w-40', next_step: 'min-w-48', notes: 'min-w-64', actions: 'w-12',
};

/* ------------------------------------------------------------------------------------------------
 * Cells
 * ---------------------------------------------------------------------------------------------- */

const cellButton = 'flex min-h-8 w-full items-center rounded-md px-2 text-left text-sm transition-colors hover:bg-bg-hover focus-visible:bg-bg-hover';
const cellInput = 'h-8 w-full rounded-md border border-accent bg-bg px-2 text-sm text-fg outline-none ring-[3px] ring-ring';

function TextCell({ value, onSave, autoEdit, placeholder, strong }: {
  value: string; onSave: (v: string) => void; autoEdit?: boolean; placeholder?: string; strong?: boolean;
}) {
  const [editing, setEditing] = useState(!!autoEdit);
  const [draft, setDraft] = useState(value);
  // Enter and blur can both fire for one edit (the input unmounts); save at most once.
  const doneRef = useRef(false);
  const start = () => { doneRef.current = false; setDraft(value); setEditing(true); };
  const finish = (next: string) => {
    if (doneRef.current) return;
    doneRef.current = true;
    setEditing(false);
    if (next.trim() !== value) onSave(next.trim());
  };
  if (!editing) {
    return (
      <button type="button" className={cn(cellButton, strong && 'font-medium')} onClick={start} title={value || undefined}>
        {value ? <span className="truncate">{value}</span> : <span className="text-fg-faint">{placeholder ?? '—'}</span>}
      </button>
    );
  }
  return (
    <input
      autoFocus
      className={cellInput}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => finish(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(draft);
        if (e.key === 'Escape') { doneRef.current = true; setEditing(false); }
      }}
    />
  );
}

function DateCell({ value, onSave, isDeadline, closed }: { value: string | null; onSave: (v: string | null) => void; isDeadline?: boolean; closed?: boolean }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <input
        autoFocus
        type="date"
        className={cellInput}
        defaultValue={value ?? ''}
        onBlur={(e) => { setEditing(false); if ((e.target.value || null) !== value) onSave(e.target.value || null); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') setEditing(false);
        }}
      />
    );
  }
  const d = value ? daysUntil(value) : null;
  const urgent = isDeadline && !closed && d !== null && d <= 3;
  return (
    <button type="button" className={cellButton} onClick={() => setEditing(true)}>
      {value ? (
        <span className="flex flex-col leading-tight">
          <span className="tabular-nums">{formatDate(value)}</span>
          {isDeadline && !closed && d !== null && d >= -30 && d <= 30 && (
            <span className={cn('text-[11px]', urgent ? (d! < 0 ? 'text-danger' : 'text-warning') : 'text-fg-faint')}>{relativeDay(value)}</span>
          )}
        </span>
      ) : <span className="text-fg-faint">—</span>}
    </button>
  );
}

function StatusCell({ value, onSave }: { value: ApplicationStatus; onSave: (v: ApplicationStatus) => void }) {
  // A transparent native select over the badge: one click opens the OS picker, keyboard works.
  return (
    <div className="relative flex min-h-8 items-center px-1">
      <StatusBadge status={value} />
      <select
        aria-label="Status"
        value={value}
        onChange={(e) => onSave(e.target.value as ApplicationStatus)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
      </select>
    </div>
  );
}

function LinkCell({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  if (editing || !value) {
    return editing
      ? <TextCell value={value} onSave={(v) => { setEditing(false); onSave(v); }} autoEdit placeholder="https://" />
      : <TextCell value="" onSave={onSave} placeholder="Add link" />;
  }
  return (
    <div className="group/link flex min-h-8 items-center gap-1 px-2">
      <a href={value} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1 text-sm text-fg hover:underline">
        <span className="truncate">{hostname(value)}</span>
        <ExternalLink className="size-3 shrink-0 text-fg-faint" aria-hidden />
      </a>
      <button type="button" aria-label="Edit link" onClick={() => setEditing(true)}
        className="ml-auto rounded p-1 text-fg-faint opacity-0 group-hover/link:opacity-100 hover:bg-bg-hover hover:text-fg focus-visible:opacity-100">
        <Pencil className="size-3" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------
 * Grid
 * ---------------------------------------------------------------------------------------------- */

interface Handlers {
  patchRow: (id: string, patch: Partial<Row>) => void;
  askDelete: (row: Row) => void;
  newRowId: string | null;
}

export default function Grid({ initialRows, initialStatus = '', autoCreate = false }: {
  initialRows: Row[]; initialStatus?: ApplicationStatus | ''; autoCreate?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>(initialStatus);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [creating, startCreate] = useTransition();
  const [newRowId, setNewRowId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importState, setImportState] = useState<null | {
    fileName: string; headers: string[]; data: Record<string, string>[]; mapping: Record<string, string>; errors: string[];
  }>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => Array.from(new Set(rows.map((r) => r.category).filter(Boolean))).sort(), [rows]);
  const statusCounts = useMemo(() => {
    const c = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<ApplicationStatus, number>;
    for (const r of rows) c[r.status]++;
    return c;
  }, [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) =>
      (!statusFilter || r.status === statusFilter) &&
      (!categoryFilter || r.category === categoryFilter) &&
      (!q || Object.entries(r).some(([k, v]) => k !== 'id' && String(v ?? '').toLowerCase().includes(q))));
  }, [rows, search, statusFilter, categoryFilter]);

  const patchRow = useCallback((id: string, patch: Partial<Row>) => {
    let previous: Row | undefined;
    setRows((prev) => prev.map((r) => {
      if (r.id !== id) return r;
      previous = r;
      return { ...r, ...patch };
    }));
    updateApplication(id, patch)
      .then((saved) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...saved } as Row : r))))
      .catch((e: Error) => {
        if (previous) setRows((prev) => prev.map((r) => (r.id === id ? previous! : r)));
        toast(`Couldn't save: ${e.message}`, 'error');
      });
  }, [toast]);

  const handlers = useRef<Handlers>({ patchRow, askDelete: setPendingDelete, newRowId });
  handlers.current = { patchRow, askDelete: setPendingDelete, newRowId };

  const columns = useMemo(() => {
    const h = createColumnHelper<Row>();
    const text = (f: TextField, opts: { strong?: boolean } = {}) => h.accessor(f, {
      header: FIELD_LABELS[f],
      cell: (c) => (
        <TextCell
          value={String(c.getValue() ?? '')}
          strong={opts.strong}
          autoEdit={f === 'company' && handlers.current.newRowId === c.row.original.id}
          onSave={(v) => handlers.current.patchRow(c.row.original.id, { [f]: v } as Partial<Row>)}
        />
      ),
    });
    return [
      text('company', { strong: true }),
      text('role'),
      h.accessor('status', {
        header: 'Status',
        sortingFn: (a, b) => STATUS_ORDER.indexOf(a.original.status) - STATUS_ORDER.indexOf(b.original.status),
        cell: (c) => <StatusCell value={c.getValue()} onSave={(v) => handlers.current.patchRow(c.row.original.id, { status: v })} />,
      }),
      h.accessor('deadline', {
        header: 'Deadline',
        sortUndefined: 'last',
        cell: (c) => (
          <DateCell isDeadline closed={CLOSED_STATUSES.includes(c.row.original.status)} value={c.getValue()}
            onSave={(v) => handlers.current.patchRow(c.row.original.id, { deadline: v })} />
        ),
      }),
      h.accessor('applied_on', {
        header: 'Applied',
        sortUndefined: 'last',
        cell: (c) => <DateCell value={c.getValue()} onSave={(v) => handlers.current.patchRow(c.row.original.id, { applied_on: v })} />,
      }),
      text('category'),
      text('location'),
      h.accessor('link', {
        header: 'Link',
        cell: (c) => <LinkCell value={c.getValue()} onSave={(v) => handlers.current.patchRow(c.row.original.id, { link: v })} />,
      }),
      text('contact'),
      text('next_step'),
      text('notes'),
      h.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: (c) => (
          <button type="button" aria-label={`Delete ${c.row.original.company || 'row'}`} onClick={() => handlers.current.askDelete(c.row.original)}
            className="flex size-8 items-center justify-center rounded-md text-fg-faint opacity-0 transition group-hover/row:opacity-100 hover:bg-danger-soft hover:text-danger focus-visible:opacity-100">
            <Trash2 className="size-3.5" />
          </button>
        ),
      }),
    ];
  }, []);

  const table = useReactTable({
    data: visible,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (r) => r.id,
    autoResetAll: false,
  });

  const addRow = useCallback(() => startCreate(async () => {
    try {
      const row = await createApplication(statusFilter ? { status: statusFilter } : {});
      setRows((prev) => [...prev, row]);
      setSorting([]);
      setSearch('');
      setNewRowId(row.id);
    } catch (e) {
      toast(`Couldn't add a row: ${(e as Error).message}`, 'error');
    }
  }), [statusFilter, toast]);

  // "?new=1" from the overview opens straight into a new row.
  const autoCreated = useRef(false);
  useEffect(() => {
    if (autoCreate && !autoCreated.current) {
      autoCreated.current = true;
      router.replace('/applications');
      addRow();
    }
  }, [autoCreate, addRow, router]);

  // Keyboard: "/" focuses search, "n" adds a row (when not typing somewhere).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable], dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'n') { e.preventDefault(); addRow(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addRow]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const row = pendingDelete;
    setDeleting(true);
    try {
      await deleteApplication(row.id);
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      setPendingDelete(null);
      toast(`Deleted ${row.company || 'application'}.`);
    } catch (e) {
      toast(`Couldn't delete: ${(e as Error).message}`, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const exportCsv = () => {
    const blob = new Blob([toApplicationsCsv(table.getRowModel().rows.map((r) => r.original))], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `applications-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast(`Exported ${visible.length} row${visible.length === 1 ? '' : 's'}.`);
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
      setImportState({ fileName: file.name, headers, data: parsed.data, mapping, errors: [] });
    });
    if (fileRef.current) fileRef.current.value = '';
  };

  const confirmImport = async () => {
    if (!importState) return;
    const fieldMap = Object.fromEntries(Object.entries(importState.mapping).filter(([, f]) => f)) as Record<string, keyof ApplicationRow>;
    const { rows: parsed, errors } = parseApplicationsCsv(Papa.unparse(importState.data), fieldMap);
    setImporting(true);
    try {
      const inserted = await importApplications(parsed);
      setRows((prev) => [...prev, ...inserted]);
      setImportState(null);
      toast(`Imported ${inserted.length} row${inserted.length === 1 ? '' : 's'}${errors.length ? ` with ${errors.length} warning${errors.length === 1 ? '' : 's'}` : ''}.`);
    } catch (e) {
      setImportState({ ...importState, errors: [...errors, String((e as Error).message)] });
    } finally {
      setImporting(false);
    }
  };

  const filtersActive = !!(search || statusFilter || categoryFilter);
  const clearFilters = () => { setSearch(''); setStatusFilter(''); setCategoryFilter(''); };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Applications</h1>
          <p className="mt-1.5 text-sm text-fg-muted">Click any cell to edit. Changes save automatically.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Import</Button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          <Button onClick={exportCsv} disabled={visible.length === 0}><Download className="size-4" /> Export</Button>
          <Button variant="primary" onClick={addRow} loading={creating}>
            {!creating && <Plus className="size-4" />} New <span className="ml-1 hidden rounded border border-bg/25 px-1 text-[10px] leading-4 opacity-70 sm:inline">N</span>
          </Button>
        </div>
      </div>

      {/* Status filter: segmented chips with counts. */}
      <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <FilterChip active={!statusFilter} onClick={() => setStatusFilter('')} label="All" count={rows.length} />
        {STATUS_ORDER.map((s) => (
          <FilterChip key={s} active={statusFilter === s} onClick={() => setStatusFilter(statusFilter === s ? '' : s)}
            label={STATUS_LABELS[s]} count={statusCounts[s]} dot={<StatusDot status={s} />} />
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1 sm:max-w-sm">
            <Input ref={searchRef} icon={<Search className="size-4" />} placeholder="Search applications…" value={search}
              onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (setSearch(''), e.currentTarget.blur())} aria-label="Search" />
            <span className="pointer-events-none absolute inset-y-0 right-2.5 hidden items-center sm:flex">{!search && <Kbd>/</Kbd>}</span>
          </div>
          {categories.length > 0 && (
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-auto! min-w-44" aria-label="Category">
              <option value="">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          )}
          {filtersActive && (
            <Button variant="ghost" size="sm" onClick={clearFilters}><X className="size-3.5" /> Clear filters</Button>
          )}
        </div>

        <div className="overflow-hidden rounded-lg border border-border bg-bg shadow-sm">
          {rows.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet className="size-5" />}
              title="No applications yet"
              description="Track every role in one sheet. Start with a blank row or bring in an existing spreadsheet."
              action={
                <div className="flex gap-2">
                  <Button onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Import CSV</Button>
                  <Button variant="primary" onClick={addRow} loading={creating}><Plus className="size-4" /> New application</Button>
                </div>
              }
            />
          ) : (
            <>
              <div className="max-h-[calc(100dvh-20rem)] min-h-64 overflow-auto">
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    {table.getHeaderGroups().map((hg) => (
                      <tr key={hg.id}>
                        {hg.headers.map((h, i) => {
                          const sorted = h.column.getIsSorted();
                          return (
                            <th key={h.id} scope="col"
                              aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                              className={cn(
                                'sticky top-0 z-10 h-10 border-b border-border bg-bg-subtle px-2 text-left text-xs font-medium whitespace-nowrap text-fg-muted',
                                COLUMN_WIDTH[h.column.id],
                                i === 0 && 'left-0 z-20 pl-3',
                              )}>
                              {h.column.getCanSort() ? (
                                <button type="button" onClick={h.column.getToggleSortingHandler()} className="group/sort -mx-1 flex items-center gap-1 rounded px-1 py-0.5 hover:text-fg">
                                  {flexRender(h.column.columnDef.header, h.getContext())}
                                  {sorted === 'asc' ? <ArrowUp className="size-3 text-fg" /> : sorted === 'desc' ? <ArrowDown className="size-3 text-fg" /> : <ChevronsUpDown className="size-3 opacity-0 group-hover/sort:opacity-60" />}
                                </button>
                              ) : flexRender(h.column.columnDef.header, h.getContext())}
                            </th>
                          );
                        })}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {table.getRowModel().rows.map((r) => (
                      <tr key={r.id} className={cn('group/row', r.id === newRowId && 'animate-fade-in')}>
                        {r.getVisibleCells().map((c, i) => (
                          <td key={c.id} className={cn(
                            'max-w-80 border-b border-border px-1 py-1 align-middle transition-colors group-last/row:border-b-0 group-hover/row:bg-bg-subtle',
                            i === 0 && 'sticky left-0 z-[5] bg-bg pl-2',
                          )}>
                            {flexRender(c.column.columnDef.cell, c.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {visible.length === 0 && (
                  <EmptyState icon={<Search className="size-5" />} title="No matching applications" description="Try a different search or clear the filters."
                    action={<Button size="sm" onClick={clearFilters}>Clear filters</Button>} />
                )}
              </div>
              <div className="flex items-center justify-between border-t border-border bg-bg-subtle px-4 py-2.5 text-xs text-fg-muted">
                <span>
                  {visible.length === rows.length ? `${rows.length} application${rows.length === 1 ? '' : 's'}` : `${visible.length} of ${rows.length} applications`}
                </span>
                <button type="button" onClick={addRow} className="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-bg-hover hover:text-fg">
                  <Plus className="size-3.5" /> Add row
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <Dialog
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title="Delete application?"
        description={<>This permanently removes <span className="font-medium text-fg">{[pendingDelete?.company, pendingDelete?.role].filter(Boolean).join(' — ') || 'this row'}</span>.</>}
        footer={<>
          <Button onClick={() => setPendingDelete(null)}>Cancel</Button>
          <Button variant="danger" loading={deleting} onClick={confirmDelete}>Delete</Button>
        </>}
      />

      <Dialog
        open={!!importState}
        onClose={() => setImportState(null)}
        title="Import CSV"
        className="max-w-2xl"
        description={importState && <>Match the columns in <span className="font-medium text-fg">{importState.fileName}</span> to fields. {importState.data.length} rows found.</>}
        footer={<>
          <Button onClick={() => setImportState(null)}>Cancel</Button>
          <Button variant="primary" loading={importing} onClick={confirmImport}
            disabled={!importState || importState.data.length === 0 || Object.values(importState.mapping).every((f) => !f)}>
            Import {importState?.data.length ?? 0} rows
          </Button>
        </>}
      >
        {importState && (
          <div className="flex flex-col gap-5">
            <div className="overflow-hidden rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-bg-subtle text-xs text-fg-muted">
                  <tr><th className="px-3 py-2 text-left font-medium">CSV column</th><th className="px-3 py-2 text-left font-medium">Sample</th><th className="px-3 py-2 text-left font-medium">Field</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {importState.headers.map((h) => (
                    <tr key={h}>
                      <td className="px-3 py-2 font-medium">{h}</td>
                      <td className="max-w-40 truncate px-3 py-2 text-fg-muted">{importState.data.find((r) => r[h])?.[h] ?? '—'}</td>
                      <td className="px-3 py-1.5">
                        <Select aria-label={`Field for ${h}`} className="h-8" value={importState.mapping[h]}
                          onChange={(e) => setImportState({ ...importState, mapping: { ...importState.mapping, [h]: e.target.value } })}>
                          <option value="">Ignore</option>
                          {Object.keys(FIELD_LABELS).map((f) => <option key={f} value={f}>{FIELD_LABELS[f]}</option>)}
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {importState.errors.length > 0 && (
              <ul className="flex flex-col gap-1 rounded-lg border border-danger/30 bg-danger-soft p-3 text-[13px] text-danger">
                {importState.errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}

function FilterChip({ active, onClick, label, count, dot }: { active: boolean; onClick: () => void; label: string; count: number; dot?: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex h-8 shrink-0 items-center gap-2 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors',
        active ? 'border-fg bg-fg text-bg' : 'border-border bg-bg text-fg-muted hover:border-border-strong hover:text-fg',
      )}
    >
      {dot}
      {label}
      <span className={cn('font-mono text-[11px] tabular-nums', active ? 'text-bg/70' : 'text-fg-faint')}>{count}</span>
    </button>
  );
}
