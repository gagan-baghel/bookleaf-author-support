'use client';

import { Bars, BigFigure, Illustration } from '@/components/ui';
import { useApi } from '@/lib/client';
import { CATEGORY_KEYS, CATEGORY_SHORT } from '@/lib/domain';
import type { AdminTicketRow } from '@/lib/types';

type Stats = {
  queue: { unresolved: number; critical: number; unassigned: number; waitingOver48h: number; mine: number };
  ai24h: { calls: number; failures: number; inputTokens: number; outputTokens: number; avgLatencyMs: number };
  model: string | null;
};

// The right half of the support desk when no ticket is open: where the queue stands right now.
export default function SupportOverview() {
  const { data } = useApi<Stats>('/api/stats');
  const { data: me } = useApi<{ user: { name: string } }>('/api/auth/me', { refreshInterval: 0 });
  const { data: open } = useApi<{ tickets: AdminTicketRow[] }>('/api/tickets?status=unresolved');
  const q = data?.queue;

  const byCategory = CATEGORY_KEYS.map((c) => ({
    label: CATEGORY_SHORT[c],
    value: open?.tickets.filter((t) => t.category === c).length ?? 0,
  })).map((d) => ({ ...d, display: String(d.value) }));

  return (
    <div className="mx-auto max-w-[880px] space-y-8 p-6 sm:p-9">
      <section className="flex flex-col-reverse items-center gap-6 sm:flex-row">
        <div className="flex-1">
          <p className="text-muted">Hi {me?.user.name.split(' ')[0] ?? 'there'},</p>
          <h1 className="mt-1 text-[30px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[34px]">
            {!q ? ' ' : q.unresolved === 0 ? 'Every author has an answer' : `${q.unresolved} open ${q.unresolved === 1 ? 'question needs' : 'questions need'} you`}
          </h1>
          <p className="mt-3 max-w-[48ch] text-muted">
            Pick a ticket from the list, or press J to start with the most urgent. The list keeps its place while you work.
          </p>
        </div>
        <Illustration name="all-caught-up" priority className="w-40 sm:w-48" sizes="192px" />
      </section>

      {q && (
        <div className="grid grid-cols-2 gap-y-6 border-y border-edge py-6 md:grid-cols-4">
          <Tile label="Open" value={q.unresolved} />
          <Tile label="Critical" value={q.critical} alert />
          <Tile label="Unassigned" value={q.unassigned} />
          <Tile label="Waiting over 48h" value={q.waitingOver48h} alert />
        </div>
      )}

      <div className="grid gap-8 md:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="text-[17px] font-semibold">Open tickets by category</h2>
          <div className="mt-5"><Bars data={byCategory} height={120} /></div>
        </section>

        {data && (
          <section>
            <div className="h-full rounded-[14px] bg-sun p-6">
              <h2 className="text-[17px] font-semibold">AI assist today</h2>
              {data.model ? (
                <>
                  <BigFigure value={data.ai24h.calls.toLocaleString('en-IN')} unit="calls" className="mt-4 text-[44px] leading-none" />
                  <p className="mt-4 text-[14px]">
                    {(data.ai24h.inputTokens + data.ai24h.outputTokens).toLocaleString('en-IN')} tokens, {data.ai24h.avgLatencyMs} ms on average
                    {data.ai24h.failures > 0 && <>, <span className="font-semibold">{data.ai24h.failures} failed</span></>}.
                  </p>
                  <p className="mt-1 text-[13px]">Model: {data.model}</p>
                </>
              ) : (
                <p className="mt-3 text-[14px] leading-relaxed">
                  No model key is set, so tickets are sorted by keyword rules and replies start from BookLeaf&apos;s policy
                  templates. Add LLM_API_KEY to switch drafting on.
                </p>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function Tile({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className="px-1">
      <p className="text-[13px] text-muted">{label}</p>
      <BigFigure value={String(value)} className={`mt-1 text-[40px] leading-none ${alert && value > 0 ? 'text-coral' : ''}`} />
    </div>
  );
}
