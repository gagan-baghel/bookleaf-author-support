'use client';

import { LogOut, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { api, useApi } from '@/lib/client';
import { Wordmark } from './Brand';
import { QueuePane } from './QueuePane';
import { Avatar } from './ui';

function useLogout() {
  const router = useRouter();
  return async () => {
    await api('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  };
}

function Account({ user }: { user: string }) {
  const logout = useLogout();
  return (
    <div className="flex items-center gap-2">
      <span className="flex items-center gap-2.5">
        <Avatar name={user} />
        <span className="hidden whitespace-nowrap text-[14px] font-medium lg:inline">{user}</span>
      </span>
      <button onClick={logout} aria-label="Log out" title="Log out"
        className="flex size-9 items-center justify-center rounded-[10px] text-muted hover:bg-white hover:text-ink">
        <LogOut className="size-4" strokeWidth={1.8} />
      </button>
    </div>
  );
}

// ---------------- Author portal ----------------

export function AuthorShell({ user, children }: { user: string; children: ReactNode }) {
  const pathname = usePathname();
  const links = [
    { href: '/author', label: 'My books', active: pathname === '/author' },
    { href: '/author/tickets', label: 'Support', active: pathname.startsWith('/author/tickets') },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-5 pb-2 pt-6 sm:px-8">
        <Link href="/author"><Wordmark scope="Author portal" /></Link>
        <nav className="order-last flex w-full gap-1 sm:order-none sm:ml-6 sm:w-auto">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={l.active ? 'page' : undefined}
              className={`flex h-9 flex-1 items-center justify-center whitespace-nowrap rounded-[10px] px-4 text-[14px] font-medium sm:flex-none ${l.active ? 'bg-sun text-ink' : 'text-muted hover:bg-white hover:text-ink'}`}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <Link href="/author/tickets/new" className="btn-sun btn-sm hidden md:inline-flex">Ask a question</Link>
          <Account user={user} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-5 pb-20 pt-6 sm:px-8">{children}</main>
    </div>
  );
}

// ---------------- Support desk: the list beside the open ticket ----------------

type Stats = { model: string | null; ai24h: { calls: number; failures: number } };

export function AdminShell({ user, children }: { user: string; children: ReactNode }) {
  const pathname = usePathname();
  const ticketOpen = pathname.startsWith('/admin/tickets/');
  const { data } = useApi<Stats>('/api/stats');

  return (
    <div className="flex h-screen flex-col">
      <header className="flex flex-none items-center gap-4 px-5 py-4">
        <Link href="/admin"><Wordmark scope="Support desk" /></Link>
        {/* The right side is one group, so the account controls stay at the right edge at every width. */}
        <div className="ml-auto flex items-center gap-5">
          {data && (
            <span className="hidden items-center gap-2 text-[13px] text-muted md:flex">
              <Sparkles className="size-3.5 text-sun-deep" strokeWidth={2} />
              {data.model ? (
                <>Drafts by {data.model}, {data.ai24h.calls} today{data.ai24h.failures > 0 && <span className="text-coral">, {data.ai24h.failures} failed</span>}</>
              ) : 'Templates and keyword sorting (no model key)'}
            </span>
          )}
          <Account user={user} />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 gap-3 pb-3 pr-3">
        <div className={`w-full flex-none overflow-hidden lg:block lg:w-[380px] ${ticketOpen ? 'hidden' : 'block'}`}>
          <QueuePane />
        </div>
        <main className={`card ml-3 min-w-0 flex-1 overflow-y-auto lg:ml-0 ${ticketOpen ? 'block' : 'hidden lg:block'}`}>{children}</main>
      </div>
    </div>
  );
}
