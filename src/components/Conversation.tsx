import type { ReactNode } from 'react';
import type { Message } from '@/lib/types';
import { LogoTile } from './Brand';
import { Avatar, fmtDateTime } from './ui';

/**
 * The original query, then every reply, as a chat: the viewer's own side on the right, the other
 * side on the left. Internal notes only ever arrive for admins and sit on the team's side.
 */
export function Conversation({
  authorName,
  description,
  attachmentName,
  createdAt,
  messages,
  viewer,
}: {
  authorName: string;
  description: string;
  attachmentName: string | null;
  createdAt: string;
  messages: Message[];
  viewer: 'author' | 'admin';
}) {
  return (
    <ol className="space-y-5">
      <Bubble who={viewer === 'author' ? 'You' : authorName} avatar={<Avatar name={authorName} />} when={createdAt}
        tone="author" mine={viewer === 'author'}>
        {description}
        {attachmentName && <p className="mt-3 text-[13px] text-muted">Attached: {attachmentName}</p>}
      </Bubble>
      {messages.map((m) => {
        const fromAuthor = m.senderRole === 'author';
        return (
          <Bubble
            key={m.id}
            who={fromAuthor ? (viewer === 'author' ? 'You' : m.senderName) : m.senderName}
            role={fromAuthor ? undefined : m.isInternal ? 'Internal note' : 'BookLeaf team'}
            avatar={fromAuthor ? <Avatar name={m.senderName} /> : <LogoTile className="size-9 !rounded-full" />}
            when={m.createdAt}
            tone={m.isInternal ? 'internal' : fromAuthor ? 'author' : 'team'}
            mine={fromAuthor === (viewer === 'author')}
          >
            {m.body}
          </Bubble>
        );
      })}
    </ol>
  );
}

const TONE = {
  author: 'bg-mist',
  team: 'bg-sun-pale',
  internal: 'border border-dashed border-sun-deep bg-white',
};

function Bubble({ who, role, avatar, when, tone, mine, children }: {
  who: string; role?: string; avatar: ReactNode; when: string; tone: keyof typeof TONE; mine: boolean; children: ReactNode;
}) {
  return (
    <li className={`flex gap-3 ${mine ? 'flex-row-reverse' : ''}`}>
      {avatar}
      <div className={`flex min-w-0 max-w-[82%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
        <p className={`flex flex-wrap items-baseline gap-x-2 px-1 text-[13px] ${mine ? 'flex-row-reverse' : ''}`}>
          <span className="font-semibold">{who}</span>
          {role && <span className="text-muted">{role}</span>}
          <time className="text-faint">{fmtDateTime(when)}</time>
        </p>
        <div className={`mt-1.5 max-w-[68ch] whitespace-pre-wrap rounded-[12px] px-4 py-3 text-[15px] leading-relaxed ${mine ? 'rounded-tr-[3px]' : 'rounded-tl-[3px]'} ${TONE[tone]}`}>
          {children}
        </div>
      </div>
    </li>
  );
}
