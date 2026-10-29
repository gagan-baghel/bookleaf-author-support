import Image from 'next/image';
import type { ReactNode } from 'react';
import { CATEGORIES, CATEGORY_SHORT, PRIORITIES, STATUSES, type Category, type Priority, type Status } from '@/lib/domain';

const pill = 'inline-flex h-6 flex-none items-center whitespace-nowrap rounded-md px-2 text-[12px] font-medium';

const STATUS_STYLE: Record<Status, string> = {
  open: 'bg-sun-pale text-ink',
  in_progress: 'bg-sun text-ink',
  resolved: 'bg-ink text-white',
  closed: 'bg-mist text-muted',
};

export function StatusPill({ status }: { status: Status }) {
  return <span className={`${pill} ${STATUS_STYLE[status]}`}>{STATUSES[status]}</span>;
}

const PRIORITY_STYLE: Record<Priority, string> = {
  critical: 'bg-coral text-white',
  high: 'bg-coral-pale text-coral',
  medium: 'bg-mist text-ink',
  low: 'bg-mist text-muted',
};

export function PriorityPill({ priority }: { priority: Priority | null }) {
  if (!priority) return <span className={`${pill} bg-mist text-faint`}>Sorting</span>;
  return <span className={`${pill} ${PRIORITY_STYLE[priority]}`}>{PRIORITIES[priority]}</span>;
}

export function categoryName(category: Category | null, short = false) {
  if (!category) return 'Not sorted yet';
  return short ? CATEGORY_SHORT[category] : CATEGORIES[category];
}

/** A progress ring, as in the reference's reading progress: sunflower on a soft grey track. */
export function Ring({ value, size = 64, stroke = 6, children, label }: {
  value: number; size?: number; stroke?: number; children?: ReactNode; label: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <span className="relative inline-flex flex-none items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-mist-dark" />
        {v > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - v)} className="stroke-sun" />
        )}
      </svg>
      <span className="relative text-center text-[12px] font-semibold leading-none">{children}</span>
    </span>
  );
}

/** Rounded sunflower bars, like the reference's weekly reading chart. */
export function Bars({ data, height = 150 }: { data: { label: string; value: number; display: string }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end justify-around gap-3" style={{ height: height + 44 }} role="img"
      aria-label={data.map((d) => `${d.label}: ${d.display}`).join(', ')}>
      {data.map((d) => (
        <div key={d.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
          <span className="num text-[12px] font-medium text-muted">{d.display}</span>
          <span className="w-4 rounded-t-[3px] bg-sun" style={{ height: Math.max(6, (d.value / max) * height) }} />
          <span className="w-full truncate text-center text-[11px] text-muted" title={d.label}>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

const ILLUSTRATIONS = {
  'login-hero': 'A writer reading their freshly printed book on a stack of books',
  'author-welcome': 'An author hugging their newly printed book',
  royalties: 'A person watering a plant that grows coins',
  'in-production': 'A person stacking freshly printed books',
  'all-caught-up': 'A support team member relaxing beside a closed laptop',
  'ask-question': 'A person sending a paper plane made from a page',
  'waiting-reply': 'A person running with an envelope',
} as const;

/** Line-art illustrations; `mix-blend-multiply` lets their white ground disappear into cream cards. */
export function Illustration({ name, className = '', priority = false, sizes = '320px' }: {
  name: keyof typeof ILLUSTRATIONS; className?: string; priority?: boolean; sizes?: string;
}) {
  return (
    <Image src={`/illustrations/${name}.png`} alt={ILLUSTRATIONS[name]}
      width={name === 'login-hero' ? 1200 : 1024} height={name === 'login-hero' ? 800 : 1024}
      sizes={sizes} priority={priority} className={`h-auto mix-blend-multiply ${className}`} />
  );
}

// People get a stable pale tint, so the same person is recognisable everywhere.
const TINTS = ['bg-sun-pale', 'bg-[#e6efe9]', 'bg-[#e7ebf5]', 'bg-[#f6e6e9]', 'bg-[#e5f1f2]', 'bg-[#efe9df]'];

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const dims = { sm: 'size-6 text-[10px]', md: 'size-9 text-[12px]', lg: 'size-11 text-[14px]' }[size];
  return (
    <span aria-hidden="true" className={`inline-flex flex-none items-center justify-center rounded-full font-semibold text-ink ${TINTS[hash % TINTS.length]} ${dims}`}>
      {initials}
    </span>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p className="rounded-[10px] bg-coral-pale px-3.5 py-2.5 text-[14px] text-coral">{children}</p>;
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <p className="py-20 text-center text-muted">{label}</p>;
}

/** Big light figure with a small grey unit, like the reference's "0 mins 24 secs". */
export function BigFigure({ value, unit, className = '' }: { value: string; unit?: string; className?: string }) {
  return (
    <span className={`num inline-flex items-baseline gap-1.5 font-light tracking-[-0.03em] ${className}`}>
      {value}
      {unit && <span className="text-[0.38em] font-normal tracking-normal text-faint">{unit}</span>}
    </span>
  );
}

export function timeAgo(date: string | Date, now = Date.now()): string {
  const s = Math.max(0, (now - new Date(date).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export const fmtDateTime = (d: string | Date) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
