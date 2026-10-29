import type { Category } from '../domain';

/**
 * BookLeaf knowledge base, split into sections so a draft prompt only carries the policy
 * that matters for the ticket's category (~150 tokens instead of the whole KB, ~1,000+).
 */
const SECTIONS = {
  company: `Company: BookLeaf Publishing is a self-publishing company operating in India and the US. Packages: Standard Free (no upfront cost) and Bestseller Breakthrough (premium, paid, with marketing and distribution add-ons). BookLeaf handles cover design, typesetting, ISBN assignment, printing, distribution and royalty management. In-house printing facility and warehouse in Delhi; print partners Repro India and Epitome Books.`,

  royalty: `Royalty policy: 80/20 split — authors receive 80% of the net profit per book, BookLeaf 20%. Net profit = MRP minus printing cost, platform commission (Amazon/Flipkart) and shipping charges. Royalties are calculated quarterly and paid within 45 days of the quarter ending. Minimum payout threshold is ₹1,000; below that, royalties roll over to the next quarter. Payouts go by bank transfer to the account linked in the author's dashboard. Authors can see a detailed royalty breakdown (sales per platform) in their dashboard.`,

  isbn: `ISBN policy: every book gets a unique ISBN assigned by BookLeaf, registered under BookLeaf's publisher imprint. Authors wanting their own imprint must obtain the ISBN independently. Any reported ISBN error (duplicate, wrong book linked, mismatch between listing and physical copy) is high priority and is escalated to the production team, with a 48-hour resolution timeline.`,

  printing: `Printing & quality: most orders are printed in-house; overflow or special formats go to Repro India or Epitome Books. Standard print turnaround is 5–7 business days from order confirmation. For quality issues (misprints, binding defects, colour inconsistency, blurry images, misaligned pages) BookLeaf arranges a free reprint after verification; the author may need to share photos of the defective copy. Reprints take 5–7 business days.`,

  distribution: `Distribution: books are listed on Amazon India, Flipkart, Amazon US, Amazon UK and the BookLeaf Store. New listings go live within 7–10 business days after publication completes. A book showing "Currently Unavailable" usually means a stock sync issue; BookLeaf can trigger a re-sync, which takes 24–48 hours.`,

  production: `Production stages: Manuscript Received → Editing (if opted) → Cover Design → Typesetting → Proofreading → ISBN Assignment → Printing → Distribution Setup → Published & Live. Authors get an email at each stage. Delays usually happen at Cover Design (waiting for author approval) and Proofreading (revision rounds).`,

  metadata: `Metadata updates: book description and other metadata can be updated after a book is live, through the dashboard or by emailing the BookLeaf team. Changes reflect on platforms within 3–5 business days.`,
} as const;

/** Which policy sections a draft needs, per category. */
const SECTIONS_BY_CATEGORY: Record<Category, (keyof typeof SECTIONS)[]> = {
  royalty_payments: ['royalty'],
  isbn_metadata: ['isbn', 'metadata'],
  printing_quality: ['printing'],
  distribution_availability: ['distribution'],
  book_status_production: ['production'],
  general_inquiry: ['company', 'metadata'],
};

/** How BookLeaf expects each kind of query to be handled (from the support playbook). */
const PLAYBOOK: Record<Category, string> = {
  royalty_payments: `Acknowledge the frustration. Explain the quarterly cycle and 45-day payout window and give the specific next payout date. Ask them to confirm their bank details are linked in the dashboard. If the facts show a payment is genuinely overdue, own it and escalate with a 48-hour resolution timeline. If they question the amount, explain the net-profit calculation without being defensive and offer a line-by-line royalty breakdown.`,
  isbn_metadata: `Treat as high priority and acknowledge it is a serious data issue. Confirm it is being escalated to the production team immediately, with a 48-hour resolution timeline.`,
  printing_quality: `Apologise sincerely. Ask for photos of the defective copies. Confirm BookLeaf will arrange a free reprint once verified, delivered within 5–7 business days.`,
  distribution_availability: `Explain this is typically a stock sync issue. Confirm a re-sync is being triggered with the distribution team and set the expectation: 24–48 hours to go live again.`,
  book_status_production: `Use the book's actual production stage. If it is delayed, be honest about the likely reason (e.g. waiting on proof approval) and frame it collaboratively — never blame the author. Give a specific updated timeline or a date by which they will hear back.`,
  general_inquiry: `Answer directly and specifically. If the request needs the team to act, say who will do it and by when.`,
};

export const TONE_GUIDELINES = `- Empathetic and professional. Authors are partners, not customers to be managed.
- Acknowledge the author's concern before moving to the solution.
- Be specific: use the actual numbers, dates and statuses from the facts provided, not vague reassurances.
- If BookLeaf is at fault (late royalties, ISBN error), own it directly. No corporate deflection.
- If something needs escalation or investigation, give a clear timeline (e.g. "within 48 hours"), never open-ended promises.
- Always end with a clear next step for the author and/or the BookLeaf team.`;

export function knowledgeFor(category: Category): { policy: string; playbook: string } {
  return {
    policy: SECTIONS_BY_CATEGORY[category].map((k) => SECTIONS[k]).join('\n\n'),
    playbook: PLAYBOOK[category],
  };
}
