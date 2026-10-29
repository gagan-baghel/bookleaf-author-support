'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Wordmark } from '@/components/Brand';
import { Avatar, ErrorNote, Illustration } from '@/components/ui';
import { api } from '@/lib/client';
import type { Session } from '@/lib/auth';

// Demo accounts from the seed data, so reviewers can try each side in one click.
const DEMO = [
  { name: 'Neha Verma', note: 'Support team', email: 'admin@bookleaf.com', password: 'admin123' },
  { name: 'Priya Sharma', note: 'Two live books', email: 'priya.sharma@email.com', password: 'author123' },
  { name: 'Ananya Reddy', note: 'Royalties unpaid', email: 'ananya.reddy@email.com', password: 'author123' },
  { name: 'Kavita Deshmukh', note: 'Book in production', email: 'kavita.deshmukh@email.com', password: 'author123' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function login(e?: FormEvent, creds = { email, password }) {
    e?.preventDefault();
    setBusy(creds.email);
    setError(null);
    try {
      const { user } = await api<{ user: Session }>('/api/auth/login', { method: 'POST', body: creds });
      router.replace(user.role === 'admin' ? '/admin' : '/author');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto grid min-h-screen w-full max-w-[1200px] items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
      <section>
        <Wordmark scope="Author support" />
        <Illustration name="login-hero" priority sizes="(min-width: 1024px) 600px, 90vw" className="mt-6 w-full max-w-[600px]" />
        <h1 className="mt-4 max-w-[14ch] text-[40px] font-bold leading-[1.1] tracking-[-0.02em] sm:text-[52px]">
          Let&apos;s get your book questions answered
        </h1>
        <p className="mt-4 max-w-[44ch] text-[17px] text-muted">
          Royalties, ISBNs, print quality and where your book is in production. Ask the team that publishes it.
        </p>
      </section>

      <section className="card p-7 sm:p-9">
        <h2 className="text-[26px] font-semibold tracking-[-0.01em]">Sign in</h2>
        <p className="mt-1 text-[14px] text-muted">Authors and the BookLeaf team use the same sign in.</p>

        <form onSubmit={login} className="mt-7 space-y-4">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" className="input" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <ErrorNote>{error}</ErrorNote>}
          <button className="btn-sun w-full" disabled={busy !== null}>{busy === email && email ? 'Signing in…' : 'Sign in'}</button>
        </form>

        <p className="mt-9 text-[13px] font-medium text-muted">Or jump in with a demo account</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {DEMO.map((d) => (
            <li key={d.email}>
              <button type="button" disabled={busy !== null}
                onClick={() => { setEmail(d.email); setPassword(d.password); login(undefined, d); }}
                className="flex w-full items-center gap-3 rounded-[10px] bg-mist p-2 pr-3 text-left transition-colors hover:bg-sun-pale disabled:opacity-60">
                <Avatar name={d.name} />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold leading-tight">{d.name}</span>
                  <span className="block truncate text-[12px] text-muted">{busy === d.email ? 'Signing in…' : d.note}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
