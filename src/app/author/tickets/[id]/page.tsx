'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { BookCover } from '@/components/BookCover';
import { Conversation } from '@/components/Conversation';
import { ErrorNote, Illustration, Loading, StatusPill, fmtDateTime } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { productionStage } from '@/lib/domain';
import type { AuthorTicketDetail } from '@/lib/types';

const STATUS_NOTE = {
  open: 'Waiting for the team to pick this up.',
  in_progress: 'The team is working on this.',
  resolved: 'Resolved. Reply below if you still need help and it reopens.',
  closed: 'This ticket is closed.',
} as const;

export default function AuthorTicketPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, isLoading, mutate } = useApi<{ ticket: AuthorTicketDetail }>(`/api/tickets/${id}`);
  const { data: me } = useApi<{ user: { name: string } }>('/api/auth/me', { refreshInterval: 0 });
  const [reply, setReply] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (isLoading) return <Loading />;
  if (error) return <ErrorNote>{error.status === 404 ? 'There is no ticket with that number on your account.' : error.message}</ErrorNote>;
  const t = data!.ticket;

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSendError(null);
    try {
      const res = await api<{ ticket: AuthorTicketDetail }>(`/api/tickets/${id}/messages`, { method: 'POST', body: { body: reply } });
      setReply('');
      mutate(res, { revalidate: false });
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Your reply could not be sent');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_260px]">
      <section className="card min-w-0 p-6 sm:p-8">
        <Link href="/author/tickets" className="text-[14px] text-muted hover:text-ink">Support</Link>
        <h1 className="mt-2 text-[28px] font-bold leading-[1.2] tracking-[-0.02em] sm:text-[32px]">{t.subject}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-3 text-[14px] text-muted">
          <StatusPill status={t.status} />
          {STATUS_NOTE[t.status]}
        </p>

        <div className="mt-9">
          <Conversation viewer="author" authorName={me?.user.name ?? 'You'} description={t.description}
            attachmentName={t.attachmentName} createdAt={t.createdAt} messages={t.messages} />
        </div>

        {t.messages.length === 0 && (
          <div className="mt-8 flex items-center gap-4 rounded-[10px] bg-sun-wash p-4">
            <Illustration name="waiting-reply" className="w-20 flex-none" sizes="80px" />
            <p className="text-[14px]">The team&apos;s reply will appear right here. You don&apos;t need to refresh the page.</p>
          </div>
        )}

        {t.status === 'closed' ? (
          <p className="mt-10 text-muted">
            Need help with something new? <Link href="/author/tickets/new" className="font-semibold text-ink underline underline-offset-4">Ask a new question</Link>.
          </p>
        ) : (
          <form onSubmit={send} className="mt-10">
            <label className="label" htmlFor="reply">{t.status === 'resolved' ? 'Still need help?' : 'Add to this conversation'}</label>
            <textarea id="reply" className="input min-h-32" required maxLength={5000} value={reply} onChange={(e) => setReply(e.target.value)} />
            {sendError && <div className="mt-3"><ErrorNote>{sendError}</ErrorNote></div>}
            <div className="mt-4 flex justify-end">
              <button className="btn-sun" disabled={busy || !reply.trim()}>{busy ? 'Sending…' : 'Send reply'}</button>
            </div>
          </form>
        )}
      </section>

      <aside className="h-fit pt-2">
        {t.book ? (
          <div>
            <BookCover title={t.book.title} coverUrl={t.book.coverUrl} size="lg" />
          </div>
        ) : null}
        <div className="space-y-4 pt-5 text-[14px]">
          {t.book ? (
            <div>
              <p className="text-[17px] font-semibold">{t.book.title}</p>
              <p className="text-muted">{productionStage(t.book.status)}</p>
              <p className="text-muted">ISBN {t.book.isbn ?? 'to be assigned'}</p>
            </div>
          ) : (
            <p className="text-muted">General / Account level, not about one book.</p>
          )}
          <dl className="grid grid-cols-2 gap-3 border-t border-edge pt-4">
            <div><dt className="text-[12px] text-muted">Ticket</dt><dd className="num font-semibold">{t.id}</dd></div>
            <div><dt className="text-[12px] text-muted">Opened</dt><dd className="font-medium">{fmtDateTime(t.createdAt)}</dd></div>
          </dl>
        </div>
      </aside>
    </div>
  );
}
