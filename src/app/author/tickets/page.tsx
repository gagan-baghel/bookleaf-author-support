'use client';

import { MessageSquareText } from 'lucide-react';
import Link from 'next/link';
import { BookCover } from '@/components/BookCover';
import { ErrorNote, Illustration, Loading, StatusPill, fmtDateTime } from '@/components/ui';
import { useApi } from '@/lib/client';
import type { AuthorTicketRow } from '@/lib/types';

export default function MyTicketsPage() {
  const { data, error, isLoading } = useApi<{ tickets: AuthorTicketRow[] }>('/api/tickets');
  const tickets = data?.tickets ?? [];
  const open = tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;

  return (
    <div>
      <section className="flex flex-col-reverse items-center gap-4 pb-8 pt-2 sm:flex-row">
        <div className="flex-1">
          <h1 className="text-[30px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[36px]">Support</h1>
          <p className="mt-3 max-w-[48ch] text-muted">
            {isLoading ? ' ' : open > 0
              ? `You have ${open} open ${open === 1 ? 'question' : 'questions'}. Replies appear here the moment the team sends them.`
              : 'Ask about royalties, ISBNs, print quality or where your book is. Replies appear here the moment they are sent.'}
          </p>
          <Link href="/author/tickets/new" className="btn-sun mt-6">Ask a question</Link>
        </div>
        <Illustration name="ask-question" priority className="w-36 sm:w-44" sizes="176px" />
      </section>

      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorNote>Your tickets couldn&apos;t be loaded: {error.message}</ErrorNote>
      ) : tickets.length === 0 ? (
        <p className="px-2 py-6 text-muted">No questions yet. When you ask one, it shows up here.</p>
      ) : (
        <ul className="card divide-y divide-edge overflow-hidden">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link href={`/author/tickets/${t.id}`} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-sun-wash sm:px-5">
                {t.bookId ? (
                  <BookCover title={t.bookTitle ?? ''} coverUrl={t.bookCoverUrl} size="sm" />
                ) : (
                  <span className="flex aspect-square w-[72px] flex-none items-center justify-center rounded-[8px] bg-mist text-faint">
                    <MessageSquareText className="size-5" strokeWidth={1.6} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold">{t.subject}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-muted">{t.bookTitle ?? 'General / Account level'}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusPill status={t.status} />
                    {t.hasTeamReply && t.status !== 'closed' && <span className="text-[12px] font-medium">BookLeaf replied</span>}
                  </span>
                </span>
                <span className="num hidden text-right text-[12px] text-faint sm:block">{fmtDateTime(t.updatedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
