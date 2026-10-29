// Shapes of the JSON the API returns (dates arrive as ISO strings).
import type { Category, Priority, Status, TriageSource } from './domain';

export type Book = {
  id: string;
  authorId: string;
  title: string;
  isbn: string | null;
  genre: string | null;
  publicationDate: string | null;
  status: string;
  mrp: number | null;
  authorRoyaltyPerCopy: number | null;
  totalCopiesSold: number;
  totalRoyaltyEarned: number;
  royaltyPaid: number;
  royaltyPending: number;
  lastRoyaltyPayoutDate: string | null;
  printPartner: string | null;
  availableOn: string[];
  coverUrl: string | null;
};

export type Message = {
  id: number;
  body: string;
  senderRole: 'author' | 'admin';
  senderName: string;
  isInternal: boolean;
  createdAt: string;
};

export type AuthorTicketRow = {
  id: number;
  subject: string;
  status: Status;
  bookId: string | null;
  bookTitle: string | null;
  bookCoverUrl: string | null;
  createdAt: string;
  updatedAt: string;
  hasTeamReply: boolean;
};

export type AdminTicketRow = {
  id: number;
  subject: string;
  status: Status;
  category: Category | null;
  priority: Priority | null;
  categorySource: TriageSource | null;
  prioritySource: TriageSource | null;
  createdAt: string;
  updatedAt: string;
  bookId: string | null;
  bookTitle: string | null;
  bookCoverUrl: string | null;
  authorId: string;
  authorName: string;
  assignedTo: number | null;
  assigneeName: string | null;
  awaitingReply: boolean;
};

export type TicketDetail = {
  id: number;
  subject: string;
  description: string;
  attachmentName: string | null;
  status: Status;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
};

export type AdminTicketDetail = TicketDetail & {
  book: Book | null;
  author: { id: string; name: string; email: string };
  category: Category | null;
  priority: Priority | null;
  categorySource: TriageSource | null;
  prioritySource: TriageSource | null;
  triageReason: string | null;
  assignedTo: number | null;
  assigneeName: string | null;
};

export type AuthorTicketDetail = TicketDetail & {
  book: { id: string; title: string; isbn: string | null; status: string; coverUrl: string | null } | null;
};

export type DraftResponse = {
  draft: { text: string; source: 'ai' | 'template'; generatedAt: string; cached: boolean };
};
