'use client';

import { MessageSquareText, Search, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useApi, useNow } from '@/lib/client';
import { CATEGORY_SHORT, PRIORITIES, STATUSES } from '@/lib/domain';
import type { AdminTicketRow } from '@/lib/types';
import { BookCover } from './BookCover';
import { ErrorNote, Loading, PriorityPill, categoryName, timeAgo } from './ui';

type View = 'queue' | 'mine' | 'all';
type Stats = { queue: { unresolved: number; mine: number } };

const SLA_HOURS = 48;
const VIEWS: { id: View; label: string }[] = [
  { id: 'queue', label: 'Queue' },
  { id: 'mine', label: 'Mine' },
  { id: 'all', label: 'All' },
];
const NO_FILTERS = { category: '', priority: '', status: '', assigned: '', from: '', to: '' };

/**
 * The left half of the support desk. It lives in the admin layout, so its view, search and
 * filters survive moving from ticket to ticket. J and K move through the list.
 */
export function QueuePane() {
  const router = useRouter();
  const pathname = usePathname();
  const activeId = Number(pathname.match(/^\/admin\/tickets\/(\d+)/)?.[1]);
  const [view, setView] = useState<View>('queue');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const now = useNow();

  const params = {
    ...filters,
    q,
    status: filters.status || (view === 'all' ? '' : 'unresolved'),
    assigned: view === 'mine' ? 'me' : filters.assigned,
  };
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  const { data, error, isLoading } = useApi<{ tickets: AdminTicketRow[] }>(`/api/tickets?${qs}`, { keepPreviousData: true });
  const { data: stats } = useApi<Stats>('/api/stats');
  const rows = useMemo(() => data?.tickets ?? [], [data]);
  const activeFilters = Object.values(filters).filter(Boolean).length;

  // J / K: next and previous ticket, unless the agent is typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest('input, textarea, select, [contenteditable]')) return;
      if ((e.key !== 'j' && e.key !== 'k') || rows.length === 0) return;
      const i = rows.findIndex((t) => t.id === activeId);
      const next = e.key === 'j' ? Math.min(i + 1, rows.length - 1) : Math.max(i - 1, 0);
      router.push(`/admin/tickets/${rows[i === -1 ? 0 : next].id}`);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rows, activeId, router]);

  const counts: Partial<Record<View, number>> = { queue: stats?.queue.unresolved, mine: stats?.queue.mine };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-none space-y-3 p-4">
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1" role="tablist">
            {VIEWS.map((v) => (
              <button key={v.id} role="tab" aria-selected={view === v.id}
                onClick={() => { setView(v.id); setFilters(NO_FILTERS); }}
                className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-[14px] font-medium ${view === v.id ? 'bg-sun text-ink' : 'text-muted hover:bg-white hover:text-ink'}`}>
                {v.label}
                {counts[v.id] ? <span className="num text-[12px] opacity-60">{counts[v.id]}</span> : null}
              </button>
            ))}
          </div>
          <button onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters} aria-label="Filters" title="Filters"
            className={`relative flex size-9 flex-none items-center justify-center rounded-[10px] ${showFilters || activeFilters ? 'bg-sun-pale' : 'hover:bg-white'}`}>
            <SlidersHorizontal className="size-4" strokeWidth={1.9} />
            {activeFilters > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-ink" />}
          </button>
        </div>

        <label className="relative block">
          <span className="sr-only">Search tickets</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" strokeWidth={1.9} />
          <input className="input !h-10 !bg-white pl-10 !text-[14px]" placeholder="Search subject, author or book" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>

        {showFilters && (
          <div className="grid grid-cols-2 gap-2 border-t border-edge pt-3">
            <FilterSelect label="Category" value={filters.category} onChange={(v) => setFilters({ ...filters, category: v })}
              options={[['', 'Any category'], ...Object.entries(CATEGORY_SHORT), ['unclassified', 'Not sorted yet']]} />
            <FilterSelect label="Priority" value={filters.priority} onChange={(v) => setFilters({ ...filters, priority: v })}
              options={[['', 'Any priority'], ...Object.entries(PRIORITIES)]} />
            {view === 'all' ? (
              <FilterSelect label="Status" value={filters.status} onChange={(v) => setFilters({ ...filters, status: v })}
                options={[['', 'Any status'], ['unresolved', 'Unresolved'], ...Object.entries(STATUSES)]} />
            ) : view === 'queue' ? (
              <FilterSelect label="Assignee" value={filters.assigned} onChange={(v) => setFilters({ ...filters, assigned: v })}
                options={[['', 'Anyone'], ['me', 'Me'], ['unassigned', 'Unassigned']]} />
            ) : <span />}
            <span />
            <label className="text-[12px] font-medium text-muted">From<input type="date" className="input mt-1 !h-10 !bg-white !text-[13px]" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></label>
            <label className="text-[12px] font-medium text-muted">To<input type="date" className="input mt-1 !h-10 !bg-white !text-[13px]" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></label>
            {activeFilters > 0 && (
              <button className="col-span-2 justify-self-start px-1 text-[13px] font-medium underline underline-offset-2" onClick={() => setFilters(NO_FILTERS)}>
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {isLoading ? (
          <Loading />
        ) : error ? (
          <div className="p-2"><ErrorNote>{error.message}</ErrorNote></div>
        ) : rows.length === 0 ? (
          <p className="px-3 py-12 text-center text-muted">{q || activeFilters ? 'No tickets match.' : view === 'mine' ? 'Nothing assigned to you.' : 'All caught up.'}</p>
        ) : (
          <ul className="space-y-1">
            {rows.map((t) => <Row key={t.id} t={t} active={t.id === activeId} now={now} />)}
          </ul>
        )}
      </div>
      <p className="hidden flex-none px-6 pb-4 text-[12px] text-faint lg:block">
        {rows.length} {rows.length === 1 ? 'ticket' : 'tickets'}, most urgent first. J and K to move.
      </p>
    </div>
  );
}

function Row({ t, active, now }: { t: AdminTicketRow; active: boolean; now: number }) {
  const unresolved = t.status === 'open' || t.status === 'in_progress';
  const waiting = unresolved && t.awaitingReply;
  const breached = waiting && (now - new Date(t.updatedAt).getTime()) / 3_600_000 > SLA_HOURS;
  return (
    <li>
      <Link href={`/admin/tickets/${t.id}`} aria-current={active ? 'page' : undefined}
        className={`flex gap-3 rounded-[10px] p-3 ${active ? 'bg-white shadow-[inset_3px_0_0_var(--color-sun-deep)]' : 'hover:bg-white/70'}`}>
        {t.bookId ? (
          <BookCover title={t.bookTitle ?? ''} coverUrl={t.bookCoverUrl} size="xs" />
        ) : (
          <span className="flex aspect-square w-[72px] flex-none items-center justify-center self-start rounded-[8px] bg-mist text-faint">
            <MessageSquareText className="size-4" strokeWidth={1.7} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-start gap-2">
            <span className={`line-clamp-2 text-[14px] leading-snug ${waiting ? 'font-semibold' : 'font-normal text-ink-soft'}`}>{t.subject}</span>
            <span className={`num ml-auto flex-none pt-0.5 text-[12px] ${breached ? 'font-semibold text-coral' : 'text-faint'}`}
              title={waiting ? 'Waiting on BookLeaf' : 'Last update'}>
              {timeAgo(t.updatedAt, now)}
            </span>
          </span>
          <span className="mt-1 block truncate text-[12px] text-muted">{t.authorName}, {t.bookTitle ?? 'General / Account level'}</span>
          <span className="mt-2 flex items-center gap-2">
            <PriorityPill priority={t.priority} />
            <span className="truncate text-[12px] text-muted">{categoryName(t.category, true)}</span>
            {t.status !== 'open' && t.status !== 'in_progress' && <span className="ml-auto text-[12px] text-faint">{STATUSES[t.status]}</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}

function FilterSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: [string, string][];
}) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select className="input !h-10 !bg-white !text-[13px]" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
