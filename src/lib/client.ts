'use client';

import { useEffect, useState } from 'react';
import useSWR, { type SWRConfiguration } from 'swr';

/** Thrown for non-2xx API responses; carries the API's own message and field errors. */
export class ClientApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { field: string; message: string }[],
  ) {
    super(message);
  }
}

export async function api<T>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(url, {
    method: init?.method ?? 'GET',
    headers: init?.body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  // Session expired: a full reload to /login also clears all client-side state.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (res.status === 401 && typeof window !== 'undefined') window.location.href = '/login';
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ClientApiError(res.status, data?.error?.message ?? `Request failed (${res.status})`, data?.error?.details);
  return data as T;
}

/**
 * Near-real-time data: SWR re-fetches every few seconds while the tab is visible and
 * immediately on focus, so a reply from the other side shows up without a page refresh.
 */
export const LIVE_REFRESH_MS = 5000;

export function useApi<T>(url: string | null, config?: SWRConfiguration<T>) {
  return useSWR<T>(url, (u: string) => api<T>(u), { refreshInterval: LIVE_REFRESH_MS, ...config });
}

/** Current time that ticks every `everyMs`, so "waiting 49h" labels stay correct without impure renders. */
export function useNow(everyMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}
