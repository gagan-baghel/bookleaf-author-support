'use client';

import Link from 'next/link';
import { BookCover } from '@/components/BookCover';
import { Bars, BigFigure, ErrorNote, Illustration, Loading, Ring } from '@/components/ui';
import { useApi, useNow } from '@/lib/client';
import { MIN_PAYOUT_INR, PRODUCTION_STAGES, fmtDate, inr, nextPayoutDeadline, productionStage } from '@/lib/domain';
import type { Book } from '@/lib/types';

type Me = { user: { name: string } };

export default function MyBooksPage() {
  // Book data changes rarely, so no polling here.
  const { data, error, isLoading } = useApi<{ books: Book[] }>('/api/books', { refreshInterval: 0 });
  const { data: me } = useApi<Me>('/api/auth/me', { refreshInterval: 0 });
  const now = useNow(3_600_000);

  if (isLoading) return <Loading />;
  if (error) return <ErrorNote>Your books couldn&apos;t be loaded: {error.message}</ErrorNote>;
  const books = data!.books;
  const firstName = me?.user.name.split(' ')[0];

  if (books.length === 0) {
    return (
      <div className="card flex flex-col items-center px-8 py-14 text-center">
        <Illustration name="in-production" className="w-56" />
        <h1 className="mt-4 text-[26px] font-semibold">No books on your account yet</h1>
        <p className="mt-2 text-muted">Once your manuscript is with us, its progress shows up here.</p>
      </div>
    );
  }

  const live = books.filter((b) => b.publicationDate);
  const totals = books.reduce(
    (t, b) => ({ earned: t.earned + b.totalRoyaltyEarned, paid: t.paid + b.royaltyPaid, pending: t.pending + b.royaltyPending }),
    { earned: 0, paid: 0, pending: 0 },
  );
  const { deadline, quarterLabel } = nextPayoutDeadline(new Date(now));
  const daysLeft = Math.max(0, Math.ceil((deadline.getTime() - now) / 86_400_000));

  let summary: string;
  if (live.length === 0) summary = 'Your royalties will show up here once your first book goes live.';
  else if (totals.pending === 0) summary = 'You are paid up to date. New sales are counted towards the next payout.';
  else if (totals.pending < MIN_PAYOUT_INR) summary = `${inr(totals.pending)} is pending. Payouts start at ${inr(MIN_PAYOUT_INR)}, so it carries over until it reaches that.`;
  else summary = `${inr(totals.pending)} is waiting to be paid in the next payout window.`;

  return (
    <div>
      <div className="grid items-center gap-6 pb-10 pt-2 lg:grid-cols-[1fr_auto_330px]">
        <section>
          <p className="text-[15px] text-muted">Hi {firstName ?? 'there'},</p>
          <h1 className="mt-1 max-w-[16ch] text-[30px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[36px]">
            Here&apos;s how your books are doing
          </h1>
          <p className="mt-3 max-w-[46ch] text-muted">{summary}</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link href="/author/tickets/new" className="btn-sun">Ask a question</Link>
            <Link href="/author/tickets" className="btn-grey !bg-white">My tickets</Link>
          </div>
        </section>
        <Illustration name="author-welcome" priority className="hidden w-48 lg:block" sizes="192px" />
        <PayoutCard pending={totals.pending} paid={totals.paid} earned={totals.earned}
          deadline={deadline} quarterLabel={quarterLabel} daysLeft={daysLeft} anyLive={live.length > 0} />
      </div>

      <h2 className="border-t border-edge pt-8 text-[20px] font-semibold tracking-[-0.01em]">
        Your books <span className="font-normal text-faint">{books.length}</span>
      </h2>
      <div className="divide-y divide-edge">
        {books.map((b, i) => <BookRow key={b.id} book={b} author={me?.user.name} first={i === 0} />)}
      </div>

      <section className="card mt-6 grid lg:grid-cols-[1.5fr_1fr]">
        {live.length > 0 && (
          <div className="p-7">
            <h2 className="text-[17px] font-semibold">Royalty earned by book</h2>
            <p className="text-[13px] text-muted">Since each book went live</p>
            <div className="mt-5">
              <Bars height={120} data={live.map((b) => ({ label: b.title, value: b.totalRoyaltyEarned, display: inr(b.totalRoyaltyEarned) }))} />
            </div>
          </div>
        )}
        <div className={`flex items-center gap-5 p-7 ${live.length > 0 ? 'border-t border-edge lg:border-l lg:border-t-0' : 'lg:col-span-2'}`}>
          <div className="flex-1">
            <h2 className="text-[17px] font-semibold">How royalties work</h2>
            <ul className="mt-3 space-y-2.5 text-[14px] text-muted">
              <li><span className="font-semibold text-ink">80%</span> of each book&apos;s net profit is yours.</li>
              <li>Calculated every quarter, paid within <span className="font-semibold text-ink">45 days</span> by bank transfer.</li>
              <li>Under <span className="font-semibold text-ink">{inr(MIN_PAYOUT_INR)}</span>? It carries over to the next quarter.</li>
            </ul>
          </div>
          <Illustration name="royalties" className="hidden w-24 sm:block" sizes="96px" />
        </div>
      </section>
    </div>
  );
}

function PayoutCard({ pending, paid, earned, deadline, quarterLabel, daysLeft, anyLive }: {
  pending: number; paid: number; earned: number; deadline: Date; quarterLabel: string; daysLeft: number; anyLive: boolean;
}) {
  return (
    <section className="flex flex-col rounded-[14px] bg-sun p-6">
      <p className="text-[13px] font-medium">Next payout window</p>
      <p className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">{fmtDate(deadline)}</p>
      <p className="text-[13px]">{daysLeft} days left, for {quarterLabel} sales</p>
      {anyLive ? (
        <div className="mt-6 border-t border-ink/10 pt-4">
          <p className="text-[13px] font-medium">Pending</p>
          <BigFigure value={inr(pending)} className="text-[40px] leading-none" />
          <p className="mt-2 text-[13px]">{inr(paid)} paid of {inr(earned)} earned</p>
        </div>
      ) : (
        <p className="mt-6 border-t border-ink/10 pt-4 text-[14px]">Payouts begin after your first book goes live.</p>
      )}
    </section>
  );
}

function BookRow({ book: b, author, first }: { book: Book; author?: string; first: boolean }) {
  const live = Boolean(b.publicationDate);
  return (
    <article className="grid gap-6 py-8 sm:grid-cols-[144px_minmax(0,1fr)] sm:gap-8">
      <BookCover title={b.title} author={author} coverUrl={b.coverUrl} size="lg" priority={first} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div>
            <h3 className="text-[20px] font-semibold leading-snug tracking-[-0.01em]">{b.title}</h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
              <span className={`rounded-md px-2 py-0.5 text-[12px] font-medium text-ink ${live ? 'bg-sun-pale' : 'bg-mist'}`}>{b.status}</span>
              <span>{b.genre}</span>
              <span>ISBN {b.isbn ?? 'to be assigned'}</span>
            </p>
          </div>
          <Link href={`/author/tickets/new?book=${b.id}`} className="btn-pale btn-sm">Ask about this book</Link>
        </div>
        {live ? <LiveStats book={b} /> : <ProductionStats stage={productionStage(b.status)} />}
      </div>
    </article>
  );
}

function LiveStats({ book: b }: { book: Book }) {
  const paidShare = b.totalRoyaltyEarned > 0 ? b.royaltyPaid / b.totalRoyaltyEarned : 0;
  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="flex items-center gap-3">
          <Ring value={paidShare} size={48} stroke={5} label={`${Math.round(paidShare * 100)}% of royalty paid`}>
            {Math.round(paidShare * 100)}%
          </Ring>
          <span className="text-[12px] leading-tight text-muted">of royalty<br />paid</span>
        </div>
        <Stat label="MRP" value={inr(b.mrp)} />
        <Stat label="Copies sold" value={b.totalCopiesSold.toLocaleString('en-IN')} />
        <Stat label="Royalty earned" value={inr(b.totalRoyaltyEarned)} />
        <Stat label="Royalty paid" value={inr(b.royaltyPaid)} />
        <Stat label="Royalty pending" value={inr(b.royaltyPending)} />
        <Stat label="Last payout" value={b.lastRoyaltyPayoutDate ? fmtDate(b.lastRoyaltyPayoutDate) : 'None yet'} />
      </div>
      <p className="mt-4 text-[13px] text-muted">Published {fmtDate(b.publicationDate)}. Available on {b.availableOn.join(', ')}.</p>
      {b.royaltyPending > 0 && b.royaltyPending < MIN_PAYOUT_INR && (
        <p className="mt-2 text-[13px] font-medium text-ink">
          <span className="mr-2 inline-block size-2 rounded-full bg-sun-deep align-middle" />
          Under the {inr(MIN_PAYOUT_INR)} minimum, so it carries over to next quarter.
        </p>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="num whitespace-nowrap text-[18px] font-semibold tracking-[-0.01em]">{value}</p>
      <p className="text-[12px] text-muted">{label}</p>
    </div>
  );
}

function ProductionStats({ stage }: { stage: string }) {
  const current = PRODUCTION_STAGES.findIndex((s) => s.toLowerCase() === stage.toLowerCase());
  const next = PRODUCTION_STAGES[current + 1];
  return (
    <>
      <div className="mt-5 flex items-center gap-4">
        <Ring value={(current + 1) / PRODUCTION_STAGES.length} size={52} label={`Stage ${current + 1} of ${PRODUCTION_STAGES.length}`}>
          {current + 1}/{PRODUCTION_STAGES.length}
        </Ring>
        <div>
          <p className="text-[12px] text-muted">In production</p>
          <p className="text-[16px] font-semibold">{stage}</p>
          {next && <p className="text-[12px] text-muted">Next: {next}</p>}
        </div>
      </div>
      <p className="mt-4 text-[13px] text-muted">We email you at every stage. Sales show here once it&apos;s live.</p>
    </>
  );
}
