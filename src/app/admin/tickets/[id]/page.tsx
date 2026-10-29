'use client';

import { RefreshCw, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useState, type ReactNode } from 'react';
import useSWR from 'swr';
import { BookCover } from '@/components/BookCover';
import { Conversation } from '@/components/Conversation';
import { Avatar, ErrorNote, Loading, Ring, fmtDateTime } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import type { Session } from '@/lib/auth';
import { CATEGORY_SHORT, MIN_PAYOUT_INR, PRIORITIES, STATUSES, fmtDate, inr, productionStage, type Status } from '@/lib/domain';
import type { AdminTicketDetail, DraftResponse } from '@/lib/types';

type Ticket = AdminTicketDetail;
type Draft = DraftResponse['draft'];

export default function AdminTicketPage() {
  const { id } = useParams<{ id: string }>();
  const url = `/api/tickets/${id}`;
  const { data, error, isLoading, mutate } = useApi<{ ticket: Ticket }>(url);
  const { data: me } = useApi<{ user: Session }>('/api/auth/me', { refreshInterval: 0 });
  const [actionError, setActionError] = useState<string | null>(null);

  const patch = useCallback(
    async (body: Record<string, unknown>) => {
      setActionError(null);
      try {
        mutate(await api<{ ticket: Ticket }>(url, { method: 'PATCH', body }), { revalidate: false });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'The change was not saved');
      }
    },
    [url, mutate],
  );

  if (isLoading) return <Loading />;
  if (error) return <div className="p-8"><ErrorNote>{error.status === 404 ? 'There is no ticket with that number.' : error.message}</ErrorNote></div>;
  const t = data!.ticket;

  return (
    <div className="p-6 sm:p-9">
      <Link href="/admin" className="text-[14px] text-muted hover:text-ink lg:hidden">Back to the list</Link>

      <header>
        <p className="num text-[13px] text-faint">Ticket {t.id}, opened {fmtDateTime(t.createdAt)}</p>
        <h1 className="mt-1 max-w-[30ch] text-[26px] font-bold leading-[1.2] tracking-[-0.02em]">{t.subject}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[14px] text-muted">
          <Avatar name={t.author.name} size="sm" />
          <span className="font-medium text-ink">{t.author.name}</span>
          about <span className="font-medium text-ink">{t.book ? t.book.title : 'their account'}</span>
        </p>
      </header>

      {/* Every field the team changes, in one row of pills. */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <PillSelect label="Status" value={t.status} onChange={(v) => patch({ status: v })} options={Object.entries(STATUSES)} />
        <PillSelect label="Priority" value={t.priority ?? ''} onChange={(v) => patch({ priority: v })}
          options={[...(t.priority ? [] : [['', 'Priority not set'] as [string, string]]), ...Object.entries(PRIORITIES)]}
          tone={t.priority === 'critical' ? 'bg-coral text-white' : t.priority === 'high' ? 'bg-coral-pale text-coral' : undefined} />
        <PillSelect label="Category" value={t.category ?? ''} onChange={(v) => patch({ category: v })}
          options={[...(t.category ? [] : [['', 'Not sorted yet'] as [string, string]]), ...Object.entries(CATEGORY_SHORT)]} />
        <span className="ml-auto flex items-center gap-2 text-[14px]">
          {t.assigneeName ? (
            <span className="flex items-center gap-2"><Avatar name={t.assigneeName} size="sm" />{t.assigneeName}</span>
          ) : (
            <span className="text-muted">Unassigned</span>
          )}
          {me && t.assignedTo !== me.user.userId ? (
            <button className="btn-sun btn-sm" onClick={() => patch({ assignedTo: me.user.userId })}>Take it</button>
          ) : (
            t.assignedTo && <button className="btn-grey btn-sm" onClick={() => patch({ assignedTo: null })}>Unassign</button>
          )}
        </span>
      </div>
      <TriageNote ticket={t} onRetriaged={(next) => mutate(next, { revalidate: false })} />
      {actionError && <div className="mt-3"><ErrorNote>{actionError}</ErrorNote></div>}

      <div className="mt-8 grid gap-10 min-[1400px]:grid-cols-[minmax(0,1fr)_240px]">
        <div className="min-w-0 space-y-8">
          <Conversation viewer="admin" authorName={t.author.name} description={t.description}
            attachmentName={t.attachmentName} createdAt={t.createdAt} messages={t.messages} />
          <Composer ticket={t} onSent={(next) => mutate(next, { revalidate: false })} />
        </div>
        <BookContext ticket={t} />
      </div>
    </div>
  );
}

/** A select styled as a pill. The arrow sits inside the select, so clicking anywhere on the pill opens it. */
function PillSelect({ label, value, onChange, options, tone }: {
  label: string; value: string; onChange: (v: string) => void; options: [string, string][]; tone?: string;
}) {
  return (
    <label className={`relative flex items-center rounded-[10px] ${tone ?? 'bg-mist'}`}>
      <span className="sr-only">{label}</span>
      <select className="h-9 cursor-pointer appearance-none rounded-[10px] bg-transparent pl-3.5 pr-9 text-[14px] font-medium outline-none"
        value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 size-3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </label>
  );
}

/** One plain sentence on who set the priority and category: the AI, the keyword fallback, or the team. */
function TriageNote({ ticket: t, onRetriaged }: { ticket: Ticket; onRetriaged: (d: { ticket: Ticket }) => void }) {
  const sources = [t.categorySource, t.prioritySource];
  let label: string | null = null;
  if (sources.every((x) => x === 'admin')) label = 'Priority and category set by the team.';
  else if (sources.includes('ai')) label = sources.includes('admin') ? 'Sorted by AI, then adjusted by the team.' : 'Priority and category suggested by AI. Change them above if they are wrong.';
  else if (sources.includes('rules')) label = 'Sorted by keyword rules because the AI was unavailable.';
  if (!label) return null;
  return (
    <div className="mt-3 flex items-start gap-2 px-1 text-[13px] text-muted">
      <Sparkles className="mt-0.5 size-3.5 flex-none text-sun-deep" strokeWidth={2} aria-hidden="true" />
      <p>
        <span className="font-medium text-ink">{label}</span>
        {t.categorySource === 'ai' && t.triageReason && <> {t.triageReason}</>}
        {(!t.category || sources.includes('rules')) && <> <Retriage ticketId={t.id} onDone={onRetriaged} /></>}
      </p>
    </div>
  );
}

function Retriage({ ticketId, onDone }: { ticketId: number; onDone: (d: { ticket: Ticket }) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button className="font-semibold text-ink underline underline-offset-2 disabled:opacity-40" disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          onDone(await api<{ ticket: Ticket }>(`/api/tickets/${ticketId}/triage`, { method: 'POST', body: {} }));
        } finally {
          setBusy(false);
        }
      }}>
      {busy ? 'Sorting…' : 'Sort again with AI'}
    </button>
  );
}

function Composer({ ticket: t, onSent }: { ticket: Ticket; onSent: (data: { ticket: Ticket }) => void }) {
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [edited, setEdited] = useState<string | null>(null); // null = showing the draft untouched
  const [note, setNote] = useState('');
  const [nextStatus, setNextStatus] = useState<Status>('in_progress');
  const [manual, setManual] = useState<{ key: string; draft: Draft } | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publicMessages = t.messages.filter((m) => !m.isInternal);
  const last = publicMessages.at(-1);
  const replyDue = (t.status === 'open' || t.status === 'in_progress') && (!last || last.senderRole === 'author');
  // Changes only when the author writes again, which is exactly when a draft goes stale.
  const draftKey = `${t.id}:${publicMessages.filter((m) => m.senderRole === 'author').at(-1)?.id ?? 0}`;

  // Only spend a model call when a reply is actually due; otherwise the agent can ask for one.
  const auto = useSWR(
    replyDue ? ['draft', draftKey] : null,
    () => api<DraftResponse>(`/api/tickets/${t.id}/draft`, { method: 'POST', body: { regenerate: false } }),
    { revalidateOnFocus: false, revalidateIfStale: false, shouldRetryOnError: false },
  );
  const draft = (manual?.key === draftKey ? manual.draft : null) ?? auto.data?.draft ?? null;
  const reply = edited ?? draft?.text ?? '';
  const draftState = auto.isLoading || regenerating ? 'loading' : auto.error || regenError ? 'error' : 'idle';

  async function regenerate() {
    if (edited !== null && !confirm('Replace your edits with a new draft?')) return;
    setRegenerating(true);
    setRegenError(false);
    try {
      const res = await api<DraftResponse>(`/api/tickets/${t.id}/draft`, { method: 'POST', body: { regenerate: Boolean(draft) } });
      setManual({ key: draftKey, draft: res.draft });
      setEdited(null);
    } catch {
      setRegenError(true);
    } finally {
      setRegenerating(false);
    }
  }

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const body = mode === 'note' ? { body: note, internal: true } : { body: reply, status: nextStatus };
      onSent(await api<{ ticket: Ticket }>(`/api/tickets/${t.id}/messages`, { method: 'POST', body }));
      if (mode === 'note') setNote('');
      else {
        setEdited(null);
        setManual(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The message was not sent');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Reply" className="border-t border-edge pt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1">
          {(['reply', 'note'] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
              className={`h-9 rounded-[10px] px-3.5 text-[14px] font-medium ${mode === m ? 'bg-sun text-ink' : 'text-muted hover:bg-mist hover:text-ink'}`}>
              {m === 'reply' ? `Reply to ${t.author.name.split(' ')[0]}` : 'Internal note'}
            </button>
          ))}
        </div>
        {mode === 'reply' && (
          <button className="btn-grey btn-sm ml-auto" disabled={draftState === 'loading'} onClick={regenerate}>
            <RefreshCw className="size-3.5" strokeWidth={2} />
            {draft ? 'New draft' : 'Draft a reply'}
          </button>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {mode === 'reply' ? (
          <>
            <DraftNote draft={draft} state={draftState} dirty={edited !== null} />
            <textarea className="input min-h-72" value={reply} aria-label="Reply to the author"
              placeholder={draftState === 'loading' ? 'Drafting a reply…' : 'Write your reply'}
              onChange={(e) => setEdited(e.target.value)} />
            <div className="flex flex-wrap items-center justify-end gap-3">
              <label className="flex items-center gap-2 text-[13px] text-muted">
                Then mark as
                <select className="input !h-9 !w-auto !text-[14px]" value={nextStatus} onChange={(e) => setNextStatus(e.target.value as Status)}>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </label>
              <button className="btn-sun" disabled={busy || !reply.trim()} onClick={send}>{busy ? 'Sending…' : 'Send reply'}</button>
            </div>
          </>
        ) : (
          <>
            <textarea className="input min-h-32 !border-dashed !border-sun-deep !bg-sun-wash" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Internal note"
              placeholder="Only the team sees this. For example: finance says the Q3 batch went out late, expected Friday." />
            <div className="flex justify-end">
              <button className="btn-sun" disabled={busy || !note.trim()} onClick={send}>{busy ? 'Saving…' : 'Add note'}</button>
            </div>
          </>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </section>
  );
}

function DraftNote({ draft, state, dirty }: { draft: Draft | null; state: 'idle' | 'loading' | 'error'; dirty: boolean }) {
  let content: ReactNode = null;
  if (state === 'loading') content = <>Drafting from BookLeaf policy and this book&apos;s records…</>;
  else if (state === 'error') content = <>The draft could not be loaded. Write the reply yourself, or ask for a new draft.</>;
  else if (draft?.source === 'template') content = <>The drafting model is unavailable, so this is BookLeaf&apos;s policy template. Make it personal before sending.</>;
  else if (draft) content = <>AI draft{dirty ? ', edited by you' : ''}, written from policy and this book&apos;s records. Check the figures before sending.</>;
  if (!content) return null;
  return (
    <p className={`flex items-center gap-2.5 rounded-[10px] px-3.5 py-2.5 text-[13px] ${state === 'error' ? 'bg-coral-pale text-coral' : 'bg-sun-pale'}`}>
      <Sparkles className={`size-4 flex-none ${state === 'loading' ? 'animate-pulse' : ''}`} strokeWidth={1.9} />
      <span>{content}</span>
    </p>
  );
}

function BookContext({ ticket: t }: { ticket: Ticket }) {
  const b = t.book;
  if (!b) {
    return (
      <aside className="h-fit text-[14px]">
        <p className="font-semibold">{t.author.name}</p>
        <p className="text-muted">{t.author.email}</p>
        <p className="mt-3 text-muted">General / Account level, not about one book.</p>
      </aside>
    );
  }
  const live = Boolean(b.publicationDate);
  const paidShare = b.totalRoyaltyEarned > 0 ? b.royaltyPaid / b.totalRoyaltyEarned : 0;
  return (
    <aside className="h-fit text-[14px]">
      <BookCover title={b.title} author={t.author.name} coverUrl={b.coverUrl} size="lg" />
      <div className="pt-5">
        <p className="text-[16px] font-semibold leading-snug">{b.title}</p>
        <p className="text-muted">{live ? `Live since ${fmtDate(b.publicationDate)}` : `In production, ${productionStage(b.status).toLowerCase()}`}</p>
        {live && (
          <>
            <div className="mt-4 flex items-center gap-4">
              <Ring value={paidShare} size={56} label={`${Math.round(paidShare * 100)}% of royalty paid`}>{Math.round(paidShare * 100)}%</Ring>
              <div>
                <p className="num text-[18px] font-semibold">{inr(b.royaltyPending)}</p>
                <p className="text-[12px] text-muted">pending of {inr(b.totalRoyaltyEarned)}</p>
              </div>
            </div>
            <dl className="mt-4 space-y-1.5">
              {[
                ['Copies sold', b.totalCopiesSold.toLocaleString('en-IN')],
                ['Last payout', b.lastRoyaltyPayoutDate ? fmtDate(b.lastRoyaltyPayoutDate) : 'Never'],
                ['MRP', inr(b.mrp)],
                ['Printed', b.printPartner === 'In-House' ? 'In-house, Delhi' : (b.printPartner ?? '—')],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-muted">{k}</dt>
                  <dd className="num text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[12px] text-muted">ISBN {b.isbn}. On {b.availableOn.join(', ')}.</p>
            {b.royaltyPending > 0 && b.royaltyPending < MIN_PAYOUT_INR && (
              <p className="mt-2 text-[12px] font-medium">Pending is under the {inr(MIN_PAYOUT_INR)} payout minimum.</p>
            )}
          </>
        )}
        <div className="mt-4 border-t border-edge pt-4">
          <p className="text-[12px] text-muted">Author</p>
          <p className="font-medium">{t.author.name}</p>
          <p className="text-muted">{t.author.email}</p>
        </div>
      </div>
    </aside>
  );
}
