# Write-up: Author Support & Communication Portal

**What I prioritised**

I started from the problem: a support team that falls behind and answers inconsistently at volume. That led to three priorities, in this order.

1. **A ticket flow that never breaks.** An author's ticket is saved before any AI runs. Classification happens after the response is sent. Every AI step has a fallback: keyword triage, policy templates, or the admin writing manually. The model makes the team faster but is never a dependency. The whole app runs, and the test suite passes, with no API key at all.
2. **Replies that are correct, not just fluent.** The most damaging AI reply to an author is a wrong date or amount. So the code works out the facts first: next payout deadline, threshold rollover, whether a payment is overdue, production stage. The model's job is to phrase those facts in BookLeaf's tone, using only the policy slice for the ticket's category. Drafts are always reviewed and sent by a person.
3. **A queue built for triage.** It sorts unresolved, then by priority, then oldest first. It flags tickets waiting more than 48 hours, highlights critical ones, and shows the book's royalty position next to the conversation. These are the things that cut handling time per ticket.

**Trade-offs I made**

- **Polling over WebSockets.** A 5-second refresh while the page is visible feels live, is easy to reason about and runs anywhere serverless. SSE with Postgres `LISTEN/NOTIFY` is the upgrade, behind the same API.
- **Plain SQL over an ORM.** The schema enforces the important rules itself. A composite foreign key stops a ticket being filed against another author's book. Check constraints keep internal notes away from authors and keep the role/author link consistent. Each triage value records whether a model, the rules or a human set it.
- **A small model with tight prompts over a big model with the whole knowledge base.** About 1,500 tokens per ticket lifecycle, cached drafts that only regenerate when the author writes again, and every call logged with tokens and latency.
- **Scope cuts.** Attachments are recorded by name only, there are no email notifications, and the queue caps at 200 tickets. All three are listed in the README with the next step for each.

**How I'd evolve it into production**

- **Notifications and channels:** email the author when BookLeaf replies, and let authors reply by email into the same ticket. Most authors will never log in to check.
- **Background processing:** move triage and draft generation onto a queue with retries and a dead-letter list, and pre-generate drafts for high-priority tickets so they're ready when an admin opens them.
- **A feedback loop for AI quality:** record whether each draft was sent as-is, edited or discarded, and every category or priority override. That creates a labelled dataset to evaluate prompt changes before rollout and to track classification accuracy over time.
- **Deeper data:** connect real payout records and bank-detail status, so drafts can say "your payout of ₹3,570 was sent on…" instead of promising to check.
- **Operations:** SLA targets per priority, auto-escalation when they're breached, an audit log of admin actions, login rate limiting, and dashboards for volume by category. The last one is how the team spots systemic issues, like a print partner's quality slipping, before the tickets pile up.
