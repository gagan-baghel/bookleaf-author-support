'use client';

import { Check, MessageSquareText, Paperclip } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent, type ReactNode } from 'react';
import { BookCover } from '@/components/BookCover';
import { ErrorNote, Illustration } from '@/components/ui';
import { ClientApiError, api, useApi } from '@/lib/client';
import type { Book } from '@/lib/types';

const MAX_ATTACHMENT_MB = 10;

export default function NewTicketPage() {
  return (
    <Suspense>
      <NewTicketForm />
    </Suspense>
  );
}

function NewTicketForm() {
  const router = useRouter();
  const preselected = useSearchParams().get('book') ?? '';
  const { data } = useApi<{ books: Book[] }>('/api/books', { refreshInterval: 0 });

  const [bookId, setBookId] = useState(preselected);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      const { ticket } = await api<{ ticket: { id: number } }>('/api/tickets', {
        method: 'POST',
        // Attachments are UI-only for now: we record the file name, the file itself isn't uploaded.
        body: { bookId: bookId || null, subject, description, attachmentName: attachment?.name ?? null },
      });
      router.push(`/author/tickets/${ticket.id}`);
    } catch (err) {
      if (err instanceof ClientApiError && err.details) {
        setFieldErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      }
      setError(err instanceof Error ? err.message : 'Your question could not be sent');
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <form onSubmit={submit} className="card space-y-7 p-6 sm:p-8">
        <div>
          <Link href="/author/tickets" className="text-[14px] text-muted hover:text-ink">Support</Link>
          <h1 className="mt-2 text-[28px] font-bold leading-[1.15] tracking-[-0.02em]">Ask the BookLeaf team</h1>
          <p className="mt-2 text-muted">Most questions get a reply within a working day. Payment and ISBN problems are picked up first.</p>
        </div>

        <fieldset>
          <legend className="label">What is it about?</legend>
          <div className="mt-1 flex flex-wrap gap-4">
            {data?.books.map((b) => (
              <Choice key={b.id} selected={bookId === b.id} onSelect={() => setBookId(b.id)} label={b.title}
                sub={b.publicationDate ? 'Live' : 'In production'}>
                <BookCover title={b.title} coverUrl={b.coverUrl} size="md" />
              </Choice>
            ))}
            <Choice selected={bookId === ''} onSelect={() => setBookId('')} label="General / Account level" sub="Not about one book">
              <span className="flex aspect-square w-24 items-center justify-center rounded-[7px] bg-mist text-muted">
                <MessageSquareText className="size-7" strokeWidth={1.4} />
              </span>
            </Choice>
          </div>
        </fieldset>

        <div>
          <label className="label" htmlFor="subject">Subject</label>
          <input id="subject" className="input" maxLength={150} required minLength={5} value={subject}
            placeholder="For example: last quarter's royalty hasn't arrived" onChange={(e) => setSubject(e.target.value)} />
          {fieldErrors.subject && <p className="mt-1.5 px-2 text-[13px] text-coral">{fieldErrors.subject}</p>}
        </div>

        <div>
          <label className="label" htmlFor="description">Details</label>
          <textarea id="description" className="input min-h-44" maxLength={5000} required minLength={20} value={description}
            aria-describedby="description-hint"
            placeholder="What happened, and when? Dates, amounts and store links help us check faster."
            onChange={(e) => setDescription(e.target.value)} />
          <p id="description-hint" className="mt-1.5 flex justify-between px-2 text-[13px] text-muted">
            <span className="text-coral">{fieldErrors.description}</span>
            <span className="num">{description.length} / 5,000</span>
          </p>
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-dashed border-mist-dark px-4 py-3 text-[14px] text-muted transition-colors hover:bg-sun-wash">
          <Paperclip className="size-4 text-ink" strokeWidth={1.8} />
          <span className="flex-1 truncate">{attachment ? attachment.name : 'Attach a photo, screenshot or PDF'}</span>
          <span className="text-faint" id="attachment-hint">up to {MAX_ATTACHMENT_MB} MB</span>
          <input type="file" accept="image/*,.pdf" className="sr-only" aria-describedby="attachment-hint"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              if (f && f.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
                setError(`That file is over ${MAX_ATTACHMENT_MB} MB. Attach a smaller one.`);
                e.target.value = '';
                return;
              }
              setAttachment(f);
            }} />
        </label>

        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap gap-3">
          <button className="btn-sun" disabled={busy}>{busy ? 'Sending…' : 'Send question'}</button>
          <Link href="/author/tickets" className="btn-grey">Cancel</Link>
        </div>
      </form>

      <aside className="hidden flex-col items-center pt-6 text-center lg:flex">
        <Illustration name="waiting-reply" className="w-48" sizes="192px" />
        <h2 className="mt-4 text-[18px] font-semibold">What happens next</h2>
        <ol className="mt-4 space-y-3 text-left text-[14px] text-muted">
          <li><span className="font-semibold text-ink">1.</span> Your question reaches the right person on the team.</li>
          <li><span className="font-semibold text-ink">2.</span> Urgent problems like missing payments jump the queue.</li>
          <li><span className="font-semibold text-ink">3.</span> The reply appears in Support, no refresh needed.</li>
        </ol>
      </aside>
    </div>
  );
}

function Choice({ selected, onSelect, label, sub, children }: {
  selected: boolean; onSelect: () => void; label: string; sub: string; children: ReactNode;
}) {
  return (
    <label className="group w-24 cursor-pointer">
      <input type="radio" name="about" checked={selected} onChange={onSelect} className="peer sr-only" />
      <span className={`relative block rounded-[10px] p-1 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-ink ${selected ? 'bg-sun' : 'group-hover:bg-sun-pale'}`}>
        {children}
        {selected && (
          <span className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-ink text-white">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="mt-2 block text-[13px] font-semibold leading-snug">{label}</span>
      <span className="block text-[12px] text-muted">{sub}</span>
    </label>
  );
}
