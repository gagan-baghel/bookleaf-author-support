'use client';

import Image, { type ImageLoader } from 'next/image';
import { LeafMark } from './Brand';

// Unsplash resizes on its own CDN, so we ask it for the exact width instead of re-encoding the image.
const unsplash: ImageLoader = ({ src, width, quality }) => `${src}?w=${width}&q=${quality ?? 72}&auto=format&fit=crop`;

const SIZES = {
  xs: { w: 'w-[72px]', px: 72, r: 'rounded-[8px]', text: false },
  sm: { w: 'w-[72px]', px: 72, r: 'rounded-[8px]', text: false },
  md: { w: 'w-24', px: 96, r: 'rounded-[7px]', text: true },
  lg: { w: 'w-36', px: 144, r: 'rounded-[10px]', text: true },
  xl: { w: 'w-44', px: 176, r: 'rounded-[12px]', text: true },
} as const;

/**
 * A square book image with a soft lifted shadow and the title set over the photo.
 * Books without a cover photo get a sunflower typographic one.
 */
export function BookCover({
  title,
  author,
  coverUrl,
  size = 'md',
  priority = false,
  className = '',
}: {
  title: string;
  author?: string;
  coverUrl: string | null | undefined;
  size?: keyof typeof SIZES;
  priority?: boolean;
  className?: string;
}) {
  const s = SIZES[size];
  const big = size === 'lg' || size === 'xl';
  return (
    <div
      className={`relative aspect-square shrink-0 self-start overflow-hidden bg-sun ${s.w} ${s.r} ${big ? 'shadow-[0_14px_28px_-14px_rgba(60,40,0,.5)]' : 'shadow-[0_3px_8px_-4px_rgba(60,40,0,.4)]'} ${className}`}
      role="img"
      aria-label={`Cover of ${title}`}
    >
      {coverUrl && (
        <Image loader={unsplash} src={coverUrl} alt="" fill sizes={`${s.px}px`} priority={priority} className="object-cover" />
      )}
      {s.text && (
        <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent ${big ? 'px-3.5 pb-3.5 pt-10' : 'px-2 pb-2 pt-6'}`}>
          <p className={`font-semibold uppercase leading-[1.05] tracking-[0.04em] ${coverUrl ? 'text-white' : 'text-ink'} ${big ? 'text-[16px]' : 'text-[9px]'}`}>{title}</p>
          {author && big && <p className={`mt-1.5 text-[11px] ${coverUrl ? 'text-white/80' : 'text-ink/70'}`}>{author}</p>}
        </div>
      )}
      {big && <LeafMark className="absolute right-3.5 top-3.5 size-4 text-white/90" />}
    </div>
  );
}
