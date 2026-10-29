// Shared domain vocabulary. Imported by both server and client code, so keep it free of secrets.

export const CATEGORIES = {
  royalty_payments: 'Royalty & Payments',
  isbn_metadata: 'ISBN & Metadata Issues',
  printing_quality: 'Printing & Quality',
  distribution_availability: 'Distribution & Availability',
  book_status_production: 'Book Status & Production Updates',
  general_inquiry: 'General Inquiry',
} as const;
export type Category = keyof typeof CATEGORIES;
/** Short names for dense lists; the full name is used everywhere else. */
export const CATEGORY_SHORT: Record<Category, string> = {
  royalty_payments: 'Royalties',
  isbn_metadata: 'ISBN & metadata',
  printing_quality: 'Printing',
  distribution_availability: 'Distribution',
  book_status_production: 'Production',
  general_inquiry: 'General',
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]];

export const PRIORITIES = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' } as const;
export type Priority = keyof typeof PRIORITIES;
export const PRIORITY_KEYS = Object.keys(PRIORITIES) as [Priority, ...Priority[]];

export const STATUSES = { open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed' } as const;
export type Status = keyof typeof STATUSES;
export const STATUS_KEYS = Object.keys(STATUSES) as [Status, ...Status[]];

export type Role = 'author' | 'admin';
export type TriageSource = 'ai' | 'rules' | 'admin';

export const PRODUCTION_STAGES = [
  'Manuscript Received',
  'Editing',
  'Cover Design',
  'Typesetting',
  'Proofreading',
  'ISBN Assignment',
  'Printing',
  'Distribution Setup',
  'Published & Live',
] as const;

/** "In Production - Cover Design" -> "Cover Design"; "Published & Live" -> "Published & Live". */
export function productionStage(status: string): string {
  return status.replace(/^In Production\s*-\s*/i, '').trim();
}

export const MIN_PAYOUT_INR = 1000;

/**
 * Royalties are calculated per calendar quarter and paid within 45 days of the quarter ending.
 * Returns the next payout deadline on or after `today` (e.g. 14 Nov for the Jul-Sep quarter).
 */
export function nextPayoutDeadline(today = new Date()): { deadline: Date; quarterLabel: string } {
  const day = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  for (let y = today.getUTCFullYear() - 1; ; y++) {
    for (let q = 0; q < 4; q++) {
      const quarterEnd = Date.UTC(y, q * 3 + 3, 0); // day 0 of next month = last day of quarter
      const deadline = quarterEnd + 45 * 86_400_000;
      if (deadline >= day) {
        const months = ['Jan–Mar', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec'][q];
        return { deadline: new Date(deadline), quarterLabel: `${months} ${y}` };
      }
    }
  }
}

export const inr = (n: number | null | undefined) =>
  n == null ? '—' : `₹${n.toLocaleString('en-IN')}`;

export const fmtDate = (d: string | Date | null | undefined) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
